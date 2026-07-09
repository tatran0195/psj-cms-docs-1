/* ============================================================
 * routes/docs.$.tsx — /docs/* — document reading view.
 *
 * loader runs:
 *   Option A (SSR)     → per-request on the server
 *   Option B (SPA)     → in the browser before component renders,
 *                         and at build-time for pre-rendered paths
 * ============================================================ */

import { useOutletContext, type LoaderFunctionArgs } from 'react-router';
import { api, bootstrapBackend } from '../../lib/api';
import { DEFAULT_DOC_PATH } from '../../data/mock';
import type { ShellContext } from '../../components/layout/AppLayout';
import ArticleView from '../../components/document/ArticleView';

export async function loader({ params, request }: LoaderFunctionArgs) {
  const slug = (params['*'] as string) || DEFAULT_DOC_PATH;
  const url = new URL(request.url);
  const locale = (url.pathname.split('/')[2] as 'en' | 'ja' | 'vi' | undefined) ?? 'en';
  const version = url.pathname.split('/')[3] ?? 'main';
  try {
    await bootstrapBackend();
    const { document, content } = await api.getContent(slug, { locale, version });
    const comments = await api.comments(slug, { locale, version }).catch(() => []);
    return { slug, document, content, comments };
  } catch {
    /* Unsaved draft or pre-render miss — component falls back to cache. */
    return { slug, document: null, content: null, comments: [] };
  }
}

export default function DocsRoute() {
  const ctx = useOutletContext<ShellContext | null>();
  if (!ctx) {
    return (
      <div className="grid min-h-screen place-items-center bg-app px-6 text-center">
        <div>
          <p className="font-mono text-xs text-red-500">Missing route context</p>
          <h1 className="mt-2 text-xl font-semibold text-ink">Docs shell did not initialize</h1>
          <a href="/" className="mt-5 inline-block rounded-md bg-teal-500 px-4 py-2 text-xs font-semibold text-white">
            Reload
          </a>
        </div>
      </div>
    );
  }
  return (
    <ArticleView
      path={ctx.activePath}
      branch={ctx.activeBranch}
      locale={ctx.locale}
      environment={ctx.environment}
      meta={ctx.currentMeta}
      content={ctx.currentContent}
      docPaths={ctx.paths}
      onNavigate={ctx.handleSelect}
      onEdit={() => ctx.gotoEdit(ctx.activePath)}
    />
  );
}
