/* ============================================================
 * API client — the ONLY frontend boundary to the backend.
 * ============================================================ */

import app from '../server/app';
import { getDocumentService } from '../server/services';
import { CURRENT_USER, FLAT_PATHS, DOC_META, INITIAL_DOC_CONTENT, prettify } from '../data/mock';
import type { DocumentDto, DiffLine } from '../server/services';
import type { AuditRow, CommentRow, RevisionRow } from '../server/db';

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly traceId?: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

async function dispatch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await app.request(path, {
    ...init,
    headers: {
      'content-type': 'application/json',
      'x-user': CURRENT_USER.username,
      'x-role': CURRENT_USER.role,
      ...(init?.headers ?? {}),
    },
  });
  const body = (await res.json()) as { data?: T; error?: { code: string; message: string; traceId: string; details?: unknown } };
  if (!res.ok || body.error) {
    const e = body.error ?? { code: 'UNKNOWN', message: `HTTP ${res.status}`, traceId: '' };
    throw new ApiError(e.code, e.message, res.status, e.traceId, e.details);
  }
  return body.data as T;
}

const q = (params: Record<string, string | null | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v != null) sp.set(k, v);
  const s = sp.toString();
  return s ? `?${s}` : '';
};

export const api = {
  listDocuments: (opts?: { locale?: string; version?: string }) =>
    dispatch<DocumentDto[]>(`/api/documents${q({ limit: '500', locale: opts?.locale, version: opts?.version })}`),

  getContent: (slug: string, opts?: { locale?: string; version?: string }) =>
    dispatch<{ document: DocumentDto; content: string }>(`/api/documents/content${q({ slug, locale: opts?.locale, version: opts?.version })}`),

  createDocument: (input: { slug: string; title?: string; kind: 'file' | 'folder'; content?: string }) =>
    dispatch<DocumentDto>('/api/documents', { method: 'POST', body: JSON.stringify(input) }),

  saveDocument: (
    slug: string,
    input: { content: string; message: string; baseRevisionId?: string | null },
    opts?: { locale?: string; version?: string },
  ) =>
    dispatch<{ document: DocumentDto; revisionId: string }>(
      `/api/documents/save${q({ slug, locale: opts?.locale, version: opts?.version })}`,
      { method: 'POST', body: JSON.stringify(input) },
    ),

  patchDocument: (slug: string, input: { title?: string; status?: 'Draft' | 'In Review' | 'Approved' | 'Rejected' }) =>
    dispatch<DocumentDto>(`/api/documents${q({ slug })}`, { method: 'PATCH', body: JSON.stringify(input) }),

  moveDocument: (slug: string, toSlug: string) =>
    dispatch<DocumentDto>(`/api/documents/move${q({ slug })}`, { method: 'POST', body: JSON.stringify({ toSlug }) }),

  copyDocument: (slug: string, toSlug: string) =>
    dispatch<DocumentDto>(`/api/documents/copy${q({ slug })}`, { method: 'POST', body: JSON.stringify({ toSlug }) }),

  deleteDocument: (slug: string) =>
    dispatch<{ deleted: boolean }>(`/api/documents${q({ slug })}`, { method: 'DELETE' }),

  restoreDocument: (slug: string) =>
    dispatch<DocumentDto>(`/api/documents/restore${q({ slug })}`, { method: 'POST' }),

  archiveDocument: (slug: string, archived = true) =>
    dispatch<DocumentDto>(`/api/documents/archive${q({ slug, archived: String(archived) })}`, { method: 'POST' }),

  history: (slug: string, opts?: { locale?: string; version?: string }) =>
    dispatch<Array<RevisionRow & { isHead: boolean }>>(`/api/revisions${q({ slug, locale: opts?.locale, version: opts?.version })}`),

  revisionContent: (id: string) =>
    dispatch<{ content: string }>(`/api/revisions/content${q({ id })}`),

  diff: (slug: string, from?: string | null, to?: string | null) =>
    dispatch<DiffLine[]>(`/api/revisions/diff${q({ slug, from, to })}`),

  rollback: (slug: string, revisionId: string) =>
    dispatch<{ revisionId: string }>(`/api/revisions/rollback${q({ slug })}`, {
      method: 'POST',
      body: JSON.stringify({ revisionId }),
    }),

  search: (query: string, opts?: { locale?: string; version?: string }) =>
    dispatch<Array<{ document: DocumentDto; score: number; snippet: string }>>(
      `/api/search${q({ q: query, locale: opts?.locale, version: opts?.version })}`,
    ),

  suggestions: (prefix: string, opts?: { locale?: string; version?: string }) =>
    dispatch<string[]>(`/api/search/suggestions${q({ q: prefix, locale: opts?.locale, version: opts?.version })}`),

  comments: (slug: string, opts?: { locale?: string; version?: string }) =>
    dispatch<CommentRow[]>(`/api/comments${q({ slug, locale: opts?.locale, version: opts?.version })}`),

  addComment: (slug: string, body: string, heading?: string | null) =>
    dispatch<CommentRow>(`/api/comments${q({ slug })}`, { method: 'POST', body: JSON.stringify({ body, heading }) }),

  tagDocument: (slug: string, tags: string[]) =>
    dispatch<string[]>(`/api/tags${q({ slug })}`, { method: 'POST', body: JSON.stringify({ tags }) }),

  auditLog: (limit = 50) =>
    dispatch<AuditRow[]>(`/api/audit?limit=${limit}`),
};

let booted: Promise<void> | null = null;

export function bootstrapBackend(): Promise<void> {
  if (booted) return booted;
  booted = (async () => {
    const svc = getDocumentService();
    if (await svc.isEmpty()) {
      for (const path of FLAT_PATHS) {
        if (!/\.(md|mdx)$/i.test(path)) continue;
        const content =
          INITIAL_DOC_CONTENT[path] ?? `# ${prettify(path.split('/').pop() ?? '')}\n\nStart writing here...`;
        await svc.create({
          slug: path,
          title: DOC_META[path]?.title ?? prettify(path.split('/').pop() ?? ''),
          kind: 'file',
          content,
          authorId: CURRENT_USER.username,
        });
      }
    }
    await svc.reindex();
  })();
  return booted;
}
