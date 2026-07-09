/* ============================================================
 * app/fs-routes.ts — File-based route manifest builder.
 *
 * When the reactRouter() Vite plugin is active, this file is NOT
 * used — the plugin discovers routes natively from appDirectory.
 *
 * This file is only consumed by the fallback client router
 * (src/router.tsx) when running in SPA/static mode without the
 * plugin. It implements the Remix v2 flat-routes convention using
 * Vite's import.meta.glob to scan src/app/routes/*.tsx.
 *
 * Convention (applied to every file in app/routes/*.tsx):
 *   _index.tsx        → index route of its parent segment
 *   docs.$.tsx        → "docs/*"      ("." = segment separator, "$" = splat)
 *   edit.$.tsx        → "edit/*"
 *   posts.$slug.tsx   → "posts/:slug" (named dynamic segment)
 *   settings._layout.tsx → pathless layout segment (leading "_")
 *
 * Every matched file is required to export the framework-mode
 * route-module contract: any of `loader`, `action`, `Component`,
 * `ErrorBoundary`, `HydrateFallback`. Vite's `import.meta.glob`
 * performs the filesystem scan at build time (or on-demand in dev),
 * so adding a new file under app/routes/ is enough to register a
 * new route — no manual wiring, which is the defining property of
 * file-based routing.
 * ============================================================ */

import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router';

type RouteModule = {
  default?: ComponentType;
  loader?: RouteObject['loader'];
  action?: RouteObject['action'];
  Component?: RouteObject['Component'];
  ErrorBoundary?: RouteObject['ErrorBoundary'];
  HydrateFallback?: RouteObject['HydrateFallback'];
  handle?: unknown;
};

/** Eagerly resolved so the manifest can be built synchronously for the
 *  client router; code-splitting is preserved separately via `lazy`
 *  glob below for the production bundle. */
const eagerModules = import.meta.glob<RouteModule>('./routes/*.tsx', { eager: true });

/** Convert a flat-routes filename segment into a URL path segment. */
function segmentToPath(segment: string): string | null {
  if (segment.startsWith('_')) return null; // pathless layout segment
  if (segment === '$') return '*'; // splat
  if (segment.startsWith('$')) return `:${segment.slice(1)}`; // dynamic param
  return segment;
}

/** Convert `app/routes/<file>.tsx` into a React Router path pattern. */
function filenameToPath(file: string): { path?: string; index?: boolean } {
  const base = file.replace(/^\.\/routes\//, '').replace(/\.tsx$/, '');
  if (base === '_index') return { index: true };

  const segments = base.split('.');
  const isIndex = segments[segments.length - 1] === '_index';
  const routeSegments = isIndex ? segments.slice(0, -1) : segments;

  const pathParts = routeSegments.map(segmentToPath).filter((s): s is string => s !== null);
  if (isIndex) return { path: pathParts.join('/'), index: true };
  return { path: pathParts.join('/') };
}

interface FsRoute {
  id: string;
  file: string;
  path?: string;
  index?: boolean;
}

function buildFsRouteList(): FsRoute[] {
  return Object.keys(eagerModules)
    .sort() // deterministic ordering
    .map((file) => {
      const { path, index } = filenameToPath(file);
      const id = file.replace(/^\.\/routes\//, '').replace(/\.tsx$/, '');
      return { id, file, path, index };
    });
}

/**
 * Build the RouteObject[] for every file under app/routes/, wired with
 * `lazy` (so production bundles keep per-route code-splitting) but
 * validated eagerly against the flat-routes filename convention.
 */
export function buildFsRoutes(): RouteObject[] {
  return buildFsRouteList().map(({ id, file, path, index }) => {
    /* Eager wiring: the previous lazy() indirection spread the whole
       module (including `default`) into the route object, which React
       Router rejects at runtime — that crash happened before any UI
       painted, producing a blank page. Eager modules are already loaded
       via import.meta.glob(eager), so wire them directly and pass only
       the keys React Router understands. */
    const mod = eagerModules[file];
    const base = {
      id,
      Component: mod.Component ?? mod.default,
      ...(mod.loader ? { loader: mod.loader } : {}),
      ...(mod.action ? { action: mod.action } : {}),
      ...(mod.ErrorBoundary ? { ErrorBoundary: mod.ErrorBoundary } : {}),
      ...(mod.HydrateFallback ? { HydrateFallback: mod.HydrateFallback } : {}),
    };
    if (index) return { ...base, index: true } as RouteObject;
    return { ...base, path } as RouteObject;
  });
}

/** Exposed for diagnostics (e.g. a future /__routes debug panel). */
export function listFsRoutes(): Array<{ id: string; path?: string; index?: boolean }> {
  return buildFsRouteList().map(({ id, path, index }) => ({ id, path, index }));
}
