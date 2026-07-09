import type { Config } from '@react-router/dev/config';

/* ============================================================
 * react-router.config.ts — Option B: Pre-render / SPA mode.
 *
 * ssr: false
 *   The server build is disabled entirely. The plugin emits:
 *     build/client/index.html  — the SPA shell
 *     build/client/assets/…   — code-split JS + CSS chunks
 *
 *   Every URL is served by the same index.html. Loaders still
 *   run — they execute in the browser before the component
 *   renders, exactly like a React Router SPA data router.
 *   No Node/Bun server is needed at runtime.
 *
 * prerender
 *   A list of paths to pre-render to static HTML at build time.
 *   The plugin renders each path server-side during the build
 *   using the same loaders, then writes a static .html file.
 *   Browsers and CDN edge nodes can serve the fully-populated
 *   HTML without executing JavaScript first — best of both worlds.
 *
 *   Add every stable slug here for SEO + LCP performance:
 *   crawlers get rendered content, clients get hydration.
 *
 * appDirectory: 'src/app'
 *   Same file-based route scanner as Option A (SSR). All route
 *   modules (loaders, actions, Components) remain identical —
 *   only the runtime delivery model changes.
 * ============================================================ */
export default {
  ssr: false,
  appDirectory: 'src/app',

  /* Pre-render key routes to static HTML at build time. */
  prerender: [
    '/',
    '/docs/guides/getting-started/setup.md',
    '/docs/guides/getting-started/introduction.md',
    '/docs/guides/deployment/docker.md',
    '/docs/api-reference/loaders.md',
    '/docs/api-reference/actions.md',
    '/docs/api-reference/sqlite-schema.md',
    '/docs/architecture/delta-versioning.md',
    '/docs/architecture/fts5-search.md',
    '/docs/release-notes/v2.1.0.md',
    '/docs/release-notes/v2.0.0.md',
    '/docs/release-notes/v1.0.0.md',
  ],
} satisfies Config;
