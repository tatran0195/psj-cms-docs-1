/* ============================================================
 * entry.client.tsx — React Router framework-mode client entry.
 *
 * Option B (ssr: false / SPA+pre-render):
 *   - HydratedRouter picks up pre-rendered HTML and re-attaches
 *     React without a full re-render (hydration).
 *   - For URLs that were NOT pre-rendered, hydrateRoot falls
 *     back to a full client render from the JS bundle.
 *   - Loaders run in the browser via the embedded Hono backend.
 *
 * startTransition wraps the hydration so React 19 can defer
 * non-critical updates and keep the UI responsive during boot.
 * ============================================================ */

import { startTransition, StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { HydratedRouter } from 'react-router/dom';
import '../index.css';

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <HydratedRouter />
    </StrictMode>,
  );
});
