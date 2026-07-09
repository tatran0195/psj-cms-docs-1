/* ============================================================
 * src/app/routes.ts — React Router v7 plugin route config.
 *
 * Option B (ssr: false): same route structure as Option A.
 * The plugin builds client-only bundles + pre-renders each
 * path listed in react-router.config.ts prerender[] array.
 *
 * MUST default-export a RouteConfig array using helpers from
 * @react-router/dev/routes. The plugin generates:
 *   - code-split JS chunks per route
 *   - type-safe ./+types/*.ts for Route.LoaderArgs etc.
 *   - static .html files for every pre-rendered path
 * ============================================================ */

import { type RouteConfig, index, route } from '@react-router/dev/routes';

export default [
  index('routes/_index.tsx'),
  route('docs/*', 'routes/docs.$.tsx'),
  route('edit/*', 'routes/edit.$.tsx'),
  route('*', 'routes/$.tsx'),
] satisfies RouteConfig;
