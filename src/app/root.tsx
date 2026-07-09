/* ============================================================
 * app/root.tsx — React Router v7 framework-mode root module.
 *
 * Works in both build modes:
 *   Option A (ssr: true)  → runs on the server per-request
 *   Option B (ssr: false) → runs in the browser (client loader)
 *                           and at build time for pre-rendering
 *
 * The loader is intentionally resilient: it falls back to empty
 * data gracefully so pre-rendering never aborts on DB errors.
 * ============================================================ */

import {
  isRouteErrorResponse,
  Links,
  Meta,
  Scripts,
  ScrollRestoration,
  useRouteError,
} from 'react-router';
import { api, bootstrapBackend } from '../lib/api';
import AppLayout from '../components/layout/AppLayout';

/* ---------- loader: boot DB + fetch document index ---------- */
export async function loader() {
  try {
    await bootstrapBackend();
    const [docs, audit] = await Promise.all([
      api.listDocuments(),
      api.auditLog(8).catch(() => []),
    ]);
    return { docs, audit };
  } catch {
    /* Graceful fallback — app continues with mock data */
    return { docs: [], audit: [] };
  }
}

/* ---------- document shell (Layout export required by plugin) */
export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>PSJ Docs Platform — Enterprise Documentation Engine</title>
        <meta
          name="description"
          content="Next-generation documentation engine — React Router v7, SQLite WAL, FTS5 full-text search."
        />
        <meta name="theme-color" content="#090d16" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

/* ---------- app shell (wraps all child routes via <Outlet>) -- */
export default function Root() {
  return <AppLayout />;
}

/* ---------- route-level error boundary ---------------------- */
export function ErrorBoundary() {
  const error = useRouteError();
  const status = isRouteErrorResponse(error) ? error.status : 500;
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Unexpected error';

  return (
    <div className="grid h-screen place-items-center bg-[#090d16] px-6">
      <div className="w-full max-w-md rounded-xl border border-red-500/30 bg-[#111827] p-6 text-center shadow-2xl">
        <p className="font-mono text-[11px] font-bold tracking-widest text-red-400 uppercase">
          {status} Error
        </p>
        <h1 className="mt-3 text-xl font-semibold tracking-tight text-white">
          Something went wrong
        </h1>
        <p className="mt-3 break-all font-mono text-[11px] leading-relaxed text-slate-400">
          {message}
        </p>
        <a
          href="/"
          className="mt-5 inline-block rounded-lg bg-teal-500 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-600"
        >
          Back to Docs
        </a>
      </div>
    </div>
  );
}
