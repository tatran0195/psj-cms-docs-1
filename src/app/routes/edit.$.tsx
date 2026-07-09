/* ============================================================
 * routes/edit.$.tsx — /edit/* — split-screen editor.
 *
 * loader: same as docs.$.tsx (read head content for the editor).
 * action: POST commits a new immutable revision then redirects.
 *
 * In Option B (SPA/ssr: false) the action executes in the browser
 * against the embedded Hono backend (app.request). This is
 * functionally identical to a server action — the API surface is
 * preserved so switching to SSR only changes where the code runs.
 * ============================================================ */

import { useEffect } from 'react';
import {
  redirect,
  useActionData,
  useOutletContext,
  useSubmit,
  type ActionFunctionArgs,
} from 'react-router';
import { api, bootstrapBackend, ApiError } from '../../lib/api';
import { DEFAULT_DOC_PATH } from '../../data/mock';
import type { ShellContext } from '../../components/layout/AppLayout';
import SplitScreenEditor from '../../components/editor/SplitScreenEditor';

export { loader } from './docs.$';

export async function action({ request, params }: ActionFunctionArgs) {
  const slug = (params['*'] as string) || DEFAULT_DOC_PATH;
  const url = new URL(request.url);
  const locale = (url.pathname.split('/')[2] as 'en' | 'ja' | 'vi' | undefined) ?? 'en';
  const version = url.pathname.split('/')[3] ?? 'main';
  const fd = await request.formData();
  const content = String(fd.get('content') ?? '');
  const message = String(fd.get('message') ?? 'Update document');
  const baseRevisionId = String(fd.get('baseRevisionId') ?? '');

  try {
    await bootstrapBackend();
    await api.saveDocument(slug, {
      content,
      message,
      baseRevisionId: baseRevisionId || null,
    }, { locale, version });
  } catch (err) {
    if (err instanceof ApiError && err.code === 'NOT_FOUND') {
      await api.createDocument({ slug, kind: 'file', content });
    } else if (err instanceof ApiError) {
      return { error: `${err.code}: ${err.message}` };
    } else {
      return { error: 'Save failed — please try again' };
    }
  }
  return redirect(`/docs/${locale}/${version}/${slug}`);
}

export default function EditRoute() {
  const ctx = useOutletContext<ShellContext | null>();
  const submit = useSubmit();
  const actionData = useActionData() as { error?: string } | undefined;

  useEffect(() => {
    if (actionData?.error && ctx) ctx.notify(actionData.error);
  }, [actionData, ctx]);

  if (!ctx) {
    return (
      <div className="grid min-h-screen place-items-center bg-app px-6 text-center">
        <div>
          <p className="font-mono text-xs text-red-500">Missing route context</p>
          <h1 className="mt-2 text-xl font-semibold text-ink">Editor shell did not initialize</h1>
          <a href="/" className="mt-5 inline-block rounded-md bg-teal-500 px-4 py-2 text-xs font-semibold text-white">
            Reload
          </a>
        </div>
      </div>
    );
  }

  return (
    <SplitScreenEditor
      path={ctx.activePath}
      initialContent={ctx.currentContent}
      locale={ctx.locale}
      readOnly={ctx.readOnly}
      onSave={(newContent, message) => {
        /* Optimistic cache update + toast — then submit to the route action. */
        ctx.applyLocalSave(newContent, message);
        submit(
          { content: newContent, message, baseRevisionId: ctx.baseRevisionId ?? '' },
          { method: 'post' },
        );
      }}
      onRevert={() => ctx.gotoDoc(ctx.activePath)}
    />
  );
}
