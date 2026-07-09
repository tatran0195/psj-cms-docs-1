/* ============================================================
 * src/router.tsx — client entry router.
 *
 * Used by src/main.tsx when the app runs WITHOUT the reactRouter()
 * Vite plugin (e.g. plain `vite build` for SPA/static mode).
 *
 * When the plugin IS active, it injects its own client entry via
 * src/app/entry.client.tsx and <HydratedRouter />, so this file
 * is ignored in that mode.
 *
 * Routes are built from the file-based manifest in app/fs-routes.ts.
 * The fallback uses createBrowserRouter (real URL history) when SSR
 * hydration data is present, otherwise createHashRouter for static
 * file hosting compatibility.
 * ============================================================ */

import { createBrowserRouter, createHashRouter, type HydrationState } from 'react-router';
import { buildFsRoutes } from './app/fs-routes';
import { loader, ErrorBoundary } from './app/root';
import Root from './app/root';
import type { RouteObject } from 'react-router';

// Build the fallback route tree from the file-based manifest
// (used only when the reactRouter() plugin is NOT active)
const routes: RouteObject[] = [
  {
    id: 'root',
    path: '/',
    loader,
    Component: Root,
    ErrorBoundary,
    children: buildFsRoutes(),
  },
];

declare global {
  interface Window {
    __staticRouterHydrationData?: HydrationState;
  }
}

const hydrationData = typeof window !== 'undefined' ? window.__staticRouterHydrationData : undefined;

export const router = hydrationData
  ? createBrowserRouter(routes, { hydrationData })
  : createHashRouter(routes);
