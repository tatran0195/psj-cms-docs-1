/* ============================================================
 * src/entry.server.tsx — standalone SSR handler (non-plugin path).
 *
 * Consumed when deploying WITHOUT the reactRouter() Vite plugin
 * build (e.g. running the server directly with Node/Bun and the
 * manually built bundle).
 *
 * When the plugin IS active, the canonical server entry lives at
 * src/app/entry.server.tsx and this file is ignored.
 *
 * Usage (Bun):
 *   import { handleRequest } from './entry.server';
 *   Bun.serve({ fetch: handleRequest });
 * ============================================================ */

export { default as handleRequest, handleError } from './app/entry.server';
