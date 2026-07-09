/* ============================================================
 * routes/_index.tsx — "/" — default document view.
 *
 * Do NOT redirect here. In static/SPA deployments, redirect-only
 * index routes can leave users with a blank screen when the host
 * doesn't rewrite clean URLs correctly. Rendering the default doc
 * directly guarantees the app always shows useful content at `/`.
 * ============================================================ */

import { useOutletContext } from 'react-router';
import { DEFAULT_DOC_PATH } from '../../data/mock';
import type { ShellContext } from '../../components/layout/AppLayout';
import ArticleView from '../../components/document/ArticleView';

export async function loader() {
  return { slug: DEFAULT_DOC_PATH };
}

export default function IndexRoute() {
  const ctx = useOutletContext<ShellContext | null>();
  if (!ctx) {
    return (
      <div className="grid min-h-screen place-items-center bg-app px-6 text-center">
        <div>
          <p className="font-mono text-xs text-red-500">Missing route context</p>
          <h1 className="mt-2 text-xl font-semibold text-ink">Docs shell did not initialize</h1>
        </div>
      </div>
    );
  }

  return (
    <ArticleView
      path={DEFAULT_DOC_PATH}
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