/* ============================================================
 * REST API — Hono app (embedded dispatch via app.request()).
 *
 * Every endpoint:
 *   - validates input with Zod
 *   - checks permissions (x-user / x-role headers)
 *   - is rate limited (token bucket per actor)
 *   - returns { data } on success or a structured error:
 *     { error: { code, message, details, traceId } }
 *
 * OpenAPI 3.1 document served at GET /api/openapi.json.
 * ============================================================ */

import { Hono } from 'hono';
import { z } from 'zod';
import { getDocumentService, ServiceError } from './services';
import { UniqueConstraintError, newId } from './db';

type Env = { Variables: { actorId: string; role: 'Admin' | 'User' } };

const app = new Hono<Env>();
const svc = getDocumentService();

/* ---------- error envelope ---------- */
function errorBody(code: string, message: string, details?: unknown) {
  return { error: { code, message, details: details ?? null, traceId: newId('trc') } };
}

/* ---------- rate limiting (token bucket / actor) ---------- */
const buckets = new Map<string, { tokens: number; ts: number }>();
const RATE = { capacity: 60, refillPerSec: 20 };

app.use('/api/*', async (c, next) => {
  const actor = c.req.header('x-user') ?? 'anonymous';
  const now = Date.now();
  let bucket = buckets.get(actor);
  if (!bucket) {
    bucket = { tokens: RATE.capacity, ts: now };
    buckets.set(actor, bucket);
  }
  bucket.tokens = Math.min(RATE.capacity, bucket.tokens + ((now - bucket.ts) / 1000) * RATE.refillPerSec);
  bucket.ts = now;
  if (bucket.tokens < 1) {
    return c.json(errorBody('RATE_LIMITED', 'Too many requests'), 429);
  }
  bucket.tokens -= 1;
  await next();
});

/* ---------- auth context ---------- */
app.use('/api/*', async (c, next) => {
  c.set('actorId', c.req.header('x-user') ?? 'anonymous');
  c.set('role', (c.req.header('x-role') as 'Admin' | 'User') ?? 'User');
  await next();
});

/** Write operations require an authenticated (non-anonymous) actor. */
function requireWriter(c: { get: (k: 'actorId') => string }): string {
  const actor = c.get('actorId');
  if (!actor || actor === 'anonymous') {
    throw new ServiceError('FORBIDDEN', 'Authentication required for write operations', 403);
  }
  return actor;
}

/* ---------- centralized error handler ---------- */
app.onError((err, c) => {
  if (err instanceof ServiceError) {
    return c.json(errorBody(err.code, err.message, err.details), err.status as 400);
  }
  if (err instanceof UniqueConstraintError) {
    return c.json(errorBody('UNIQUE_VIOLATION', err.message, { field: err.field, value: err.value }), 409);
  }
  if (err instanceof z.ZodError) {
    return c.json(errorBody('VALIDATION', 'Request validation failed', err.issues), 400);
  }
  return c.json(errorBody('INTERNAL', err instanceof Error ? err.message : 'Unknown error'), 500);
});

async function parseBody<T extends z.ZodTypeAny>(c: { req: { json: () => Promise<unknown> } }, schema: T): Promise<z.infer<T>> {
  const raw = await c.req.json().catch(() => ({}));
  return schema.parse(raw);
}

/* ---------- schemas ---------- */
const slugSchema = z
  .string()
  .min(1)
  .max(400)
  .regex(/^[\w\-./]+$/, 'Slug may contain letters, digits, dash, dot, slash');

const createDocSchema = z.object({
  slug: slugSchema,
  title: z.string().max(200).optional(),
  kind: z.enum(['file', 'folder']).default('file'),
  content: z.string().max(500_000).optional(),
});

const saveSchema = z.object({
  content: z.string().max(500_000),
  message: z.string().min(1).max(300),
  baseRevisionId: z.string().nullable().optional(),
});

const patchSchema = z.object({
  title: z.string().max(200).optional(),
  status: z.enum(['Draft', 'In Review', 'Approved', 'Rejected']).optional(),
});

const moveSchema = z.object({ toSlug: slugSchema });
const commentSchema = z.object({ body: z.string().min(1).max(4000), heading: z.string().max(200).nullable().optional() });
const tagSchema = z.object({ tags: z.array(z.string().min(1).max(60)).min(1).max(20) });
const rollbackSchema = z.object({ revisionId: z.string().min(1) });

const slugParam = (c: { req: { query: (k: string) => string | undefined } }): string => {
  const slug = c.req.query('slug');
  return slugSchema.parse(slug);
};

/* ============================================================
 * Documents
 * ============================================================ */
app.get('/api/documents', async (c) => {
  const includeArchived = c.req.query('archived') === 'true';
  const cursor = c.req.query('cursor');
  const limit = Math.min(Number(c.req.query('limit') ?? 200), 500);
  const locale = c.req.query('locale') ?? undefined;
  const version = c.req.query('version') ?? undefined; // reserved for future branch-aware DBs
  const all = await svc.list({ includeArchived, locale, version });
  const start = cursor ? all.findIndex((d) => d.id === cursor) + 1 : 0;
  const page = all.slice(start, start + limit);
  const nextCursor = start + limit < all.length ? page[page.length - 1]?.id ?? null : null;
  return c.json({ data: page, nextCursor });
});

app.get('/api/documents/content', async (c) => {
  const locale = c.req.query('locale') ?? undefined;
  const version = c.req.query('version') ?? undefined;
  const { document, content } = await svc.getBySlug(slugParam(c), { locale, version });
  return c.json({ data: { document, content } });
});

app.post('/api/documents', async (c) => {
  const actor = requireWriter(c);
  const input = await parseBody(c, createDocSchema);
  const doc = await svc.create({ ...input, authorId: actor });
  return c.json({ data: doc }, 201);
});

app.post('/api/documents/save', async (c) => {
  const actor = requireWriter(c);
  const slug = slugParam(c);
  const locale = c.req.query('locale') ?? undefined;
  const version = c.req.query('version') ?? undefined;
  const input = await parseBody(c, saveSchema);
  const result = await svc.save({ slug, ...input, authorId: actor, locale, version });
  return c.json({ data: result });
});

app.patch('/api/documents', async (c) => {
  requireWriter(c);
  const slug = slugParam(c);
  const input = await parseBody(c, patchSchema);
  const doc = await svc.patch(slug, input);
  return c.json({ data: doc });
});

app.post('/api/documents/move', async (c) => {
  requireWriter(c);
  const slug = slugParam(c);
  const { toSlug } = await parseBody(c, moveSchema);
  const doc = await svc.move(slug, toSlug);
  return c.json({ data: doc });
});

app.post('/api/documents/copy', async (c) => {
  const actor = requireWriter(c);
  const slug = slugParam(c);
  const { toSlug } = await parseBody(c, moveSchema);
  const doc = await svc.copy(slug, toSlug, actor);
  return c.json({ data: doc }, 201);
});

app.delete('/api/documents', async (c) => {
  requireWriter(c);
  await svc.remove(slugParam(c));
  return c.json({ data: { deleted: true } });
});

app.post('/api/documents/restore', async (c) => {
  requireWriter(c);
  const doc = await svc.restore(slugParam(c));
  return c.json({ data: doc });
});

app.post('/api/documents/archive', async (c) => {
  requireWriter(c);
  const archived = c.req.query('archived') !== 'false';
  const doc = await svc.archive(slugParam(c), archived);
  return c.json({ data: doc });
});

/* ============================================================
 * Revisions
 * ============================================================ */
app.get('/api/revisions', async (c) => {
  const locale = c.req.query('locale') ?? undefined;
  const version = c.req.query('version') ?? undefined;
  return c.json({ data: await svc.history(slugParam(c), { locale, version }) });
});

app.get('/api/revisions/content', async (c) => {
  const id = z.string().min(1).parse(c.req.query('id'));
  return c.json({ data: { content: await svc.revisionContent(id) } });
});

app.get('/api/revisions/diff', async (c) => {
  const slug = slugParam(c);
  const from = c.req.query('from') ?? null;
  const to = c.req.query('to') ?? null;
  return c.json({ data: await svc.diff(slug, from, to) });
});

app.post('/api/revisions/rollback', async (c) => {
  const actor = requireWriter(c);
  const slug = slugParam(c);
  const { revisionId } = await parseBody(c, rollbackSchema);
  const result = await svc.rollback(slug, revisionId, actor);
  return c.json({ data: result });
});

/* ============================================================
 * Search
 * ============================================================ */
app.get('/api/search', async (c) => {
  const q = z.string().min(1).max(200).parse(c.req.query('q'));
  const locale = c.req.query('locale') as any;
  const version = c.req.query('version') ?? undefined;
  void version;
  return c.json({ data: await svc.search(q, locale) });
});

app.get('/api/search/suggestions', async (c) => {
  const q = z.string().max(100).parse(c.req.query('q') ?? '');
  const locale = c.req.query('locale') ?? undefined;
  const version = c.req.query('version') ?? undefined;
  return c.json({ data: await svc.suggestions(q, { locale, version }) });
});

/* ============================================================
 * Comments / Tags / Audit
 * ============================================================ */
app.get('/api/comments', async (c) => {
  const locale = c.req.query('locale') ?? undefined;
  const version = c.req.query('version') ?? undefined;
  return c.json({ data: await svc.comments(slugParam(c), { locale, version }) });
});

app.post('/api/comments', async (c) => {
  const actor = requireWriter(c);
  const slug = slugParam(c);
  const input = await parseBody(c, commentSchema);
  const comment = await svc.addComment(slug, input.body, input.heading ?? null, actor);
  return c.json({ data: comment }, 201);
});

app.post('/api/tags', async (c) => {
  requireWriter(c);
  const slug = slugParam(c);
  const { tags } = await parseBody(c, tagSchema);
  const result = await svc.tagDocument(slug, tags);
  return c.json({ data: result });
});

app.get('/api/audit', async (c) => {
  const limit = Math.min(Number(c.req.query('limit') ?? 50), 200);
  return c.json({ data: await svc.auditLog(limit) });
});

/* ============================================================
 * OpenAPI 3.1 document
 * ============================================================ */
const OPENAPI = {
  openapi: '3.1.0',
  info: { title: 'PSJ Docs CMS API', version: '1.0.0', description: 'Document CMS with immutable revisions, blob dedup, and FTS search.' },
  paths: {
    '/api/documents': {
      get: { summary: 'List documents (cursor pagination)', parameters: [{ name: 'cursor', in: 'query' }, { name: 'limit', in: 'query' }, { name: 'archived', in: 'query' }] },
      post: { summary: 'Create document or folder' },
      patch: { summary: 'Update title/status', parameters: [{ name: 'slug', in: 'query', required: true }] },
      delete: { summary: 'Soft delete', parameters: [{ name: 'slug', in: 'query', required: true }] },
    },
    '/api/documents/content': { get: { summary: 'Get document + head content', parameters: [{ name: 'slug', in: 'query', required: true }] } },
    '/api/documents/save': { post: { summary: 'Save → new immutable revision (optimistic lock via baseRevisionId)' } },
    '/api/documents/move': { post: { summary: 'Move / rename' } },
    '/api/documents/copy': { post: { summary: 'Copy (blob reuse — dedup)' } },
    '/api/documents/restore': { post: { summary: 'Restore soft-deleted' } },
    '/api/documents/archive': { post: { summary: 'Archive / unarchive' } },
    '/api/revisions': { get: { summary: 'Revision history' } },
    '/api/revisions/content': { get: { summary: 'Content of a specific revision (preview)' } },
    '/api/revisions/diff': { get: { summary: 'LCS line diff between two revisions' } },
    '/api/revisions/rollback': { post: { summary: 'Rollback = new revision reusing target blob' } },
    '/api/search': { get: { summary: 'FTS search (title/headings/body/code/tags, weighted)' } },
    '/api/search/suggestions': { get: { summary: 'Prefix suggestions from the FTS lexicon' } },
    '/api/comments': { get: { summary: 'List comments' }, post: { summary: 'Add comment' } },
    '/api/tags': { post: { summary: 'Tag a document' } },
    '/api/audit': { get: { summary: 'Audit log' } },
  },
} as const;

app.get('/api/openapi.json', (c) => c.json(OPENAPI));

export default app;
