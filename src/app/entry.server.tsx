/* ============================================================
 * entry.server.tsx — React Router framework-mode server entry.
 *
 * The reactRouter() Vite plugin calls this module's default
 * export for every incoming HTTP request. It must call:
 *   handleRequest(request, responseStatusCode, responseHeaders,
 *                 routerContext, loadContext)
 *
 * This implementation uses React 19's renderToReadableStream for
 * streaming SSR. The router context contains all loader data
 * resolved before render, so the client hydrates with zero
 * additional fetches.
 *
 * /api/* routes are proxied to the embedded Hono backend so all
 * REST endpoints are reachable through the same server process.
 * ============================================================ */

import { renderToReadableStream } from 'react-dom/server';
import { ServerRouter } from 'react-router';
import type { EntryContext, HandleErrorFunction } from 'react-router';
import backendApp from '../server/app';

const ABORT_DELAY = 5_000;

export const handleError: HandleErrorFunction = (error, { request }) => {
  if (!request.signal.aborted) {
    console.error('[SSR Error]', error);
  }
};

export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
) {
  const url = new URL(request.url);

  /* ---- API proxy: pass /api/* straight to the Hono backend. ---- */
  if (url.pathname.startsWith('/api/')) {
    return backendApp.request(url.pathname + url.search, {
      method: request.method,
      headers: request.headers,
      body:
        request.method === 'GET' || request.method === 'HEAD'
          ? undefined
          : await request.blob(),
    });
  }

  /* ---- SSR: stream the React tree with resolved loader data. ---- */
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), ABORT_DELAY);

  const stream = await renderToReadableStream(
    <ServerRouter context={routerContext} url={request.url} />,
    {
      signal: abortController.signal,
      onError(error: unknown) {
        if (!abortController.signal.aborted) {
          console.error('[SSR Stream Error]', error);
        }
        responseStatusCode = 500;
      },
    },
  );

  /* Wait for Suspense boundaries to resolve before sending.
     Allows shell + data to ship in one chunk for simple deploys. */
  await stream.allReady;
  clearTimeout(timeoutId);

  responseHeaders.set('Content-Type', 'text/html; charset=utf-8');
  responseHeaders.set('X-Content-Type-Options', 'nosniff');
  responseHeaders.set('Transfer-Encoding', 'chunked');

  return new Response(stream, {
    status: responseStatusCode,
    headers: responseHeaders,
  });
}
