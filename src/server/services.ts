/* ============================================================
 * Service layer — production business rules for the Document CMS.
 *
 * This version uses the NATIVE SQLite connection (via node:sqlite)
 * and implements Git-like immutable revisions, blob deduplication,
 * and the Super Search (FTS5 + fuzzy) integration.
 * ============================================================ */

import { withSqlite, type SqliteDatabase } from './sqlite/connection';
import { superSearch, upsertSearchIndex, removeSearchIndex, type SearchLocale } from './sqlite/search';

/**
 * Runtime-only Node module loader.
 * The indirection through a variable specifier stops Vite/Rollup
 * from statically analyzing (and externalizing) node:* imports in
 * the client bundle. The `typeof window` guard means these paths
 * never execute in the browser — Web Crypto / TextEncoder are used
 * there instead.
 */
async function nodeImport<T>(specifier: string): Promise<T> {
  return import(/* @vite-ignore */ specifier) as Promise<T>;
}

async function sha256(data: string) {
  if (typeof window === 'undefined') {
    const { createHash } = await nodeImport<typeof import('node:crypto')>('node:crypto');
    return createHash('sha256').update(data).digest('hex');
  }
  const msgUint8 = new TextEncoder().encode(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function zip(data: string) {
  if (typeof window === 'undefined') {
    const { gzipSync } = await nodeImport<typeof import('node:zlib')>('node:zlib');
    return gzipSync(globalThis.Buffer.from(data, 'utf8'));
  }
  return new TextEncoder().encode(data);
}

async function unzip(data: Uint8Array) {
  if (typeof window === 'undefined') {
    const { gunzipSync } = await nodeImport<typeof import('node:zlib')>('node:zlib');
    return gunzipSync(data).toString('utf8');
  }
  return new TextDecoder().decode(data);
}

function newId(prefix: string): string {
  if (typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export class ServiceError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export interface DocumentDto {
  id: string;
  title: string;
  slug: string;
  kind: 'file' | 'folder';
  locale: 'en' | 'ja' | 'vi';
  status: 'Draft' | 'In Review' | 'Approved' | 'Rejected';
  currentRevisionId: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DiffLine {
  old_line: number | null;
  new_line: number | null;
  type: 'add' | 'delete' | 'unchanged';
  content: string;
}

/** LCS-based line diff. */
export function diffLines(oldText: string, newText: string): DiffLine[] {
  const a = oldText.split('\n');
  const b = newText.split('\n');
  const m = a.length, n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ old_line: i + 1, new_line: j + 1, type: 'unchanged', content: a[i] });
      i++; j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ old_line: i + 1, new_line: null, type: 'delete', content: a[i++] });
    } else {
      out.push({ old_line: null, new_line: j + 1, type: 'add', content: b[j++] });
    }
  }
  while (i < m) out.push({ old_line: i + 1, new_line: null, type: 'delete', content: a[i++] });
  while (j < n) out.push({ old_line: null, new_line: j + 1, type: 'add', content: b[j++] });
  return out;
}

export class DocumentService {
  async list(opts: { includeArchived?: boolean; locale?: string; version?: string } = {}): Promise<DocumentDto[]> {
    return withSqlite((db) => {
      let sql = 'SELECT * FROM documents WHERE deleted_at IS NULL';
      const params: any[] = [];
      if (!opts.includeArchived) sql += ' AND archived_at IS NULL';
      if (opts.locale && opts.locale !== 'all') {
        /* In the current single-DB mock, `documents.locale` stores the canonical
           authoring locale. We still accept the locale filter so the endpoint
           contract is future-ready for true per-locale persisted docs. */
        sql += ' AND locale = ?';
        params.push(opts.locale);
      }
      // version reserved for future branch-aware storage layer
      sql += ' ORDER BY slug ASC';
      return db.prepare(sql).all(...params) as DocumentDto[];
    });
  }

  async getBySlug(slug: string, opts?: { locale?: string; version?: string }): Promise<{ document: DocumentDto; content: string }> {
    return withSqlite(async (db) => {
      const doc = db.prepare('SELECT * FROM documents WHERE slug = ? AND deleted_at IS NULL').get(slug) as DocumentDto | undefined;
      if (!doc) throw new ServiceError('NOT_FOUND', `Document not found: ${slug}`, 404);
      let content = await this.readHeadSync(db, doc);
      const locale = opts?.locale;
      if (locale && locale !== 'en') {
        try {
          const { getLocalizedContent } = await import('../data/mock');
          content = getLocalizedContent(locale as 'en' | 'ja' | 'vi', slug) || content;
          doc.locale = locale as any;
        } catch {
          /* fallback to canonical stored content */
        }
      }
      void opts?.version; // reserved for future branch-aware DB
      return { document: doc, content };
    });
  }

  private async readHeadSync(db: SqliteDatabase, doc: DocumentDto): Promise<string> {
    if (!doc.currentRevisionId) return '';
    const rev = db.prepare('SELECT blob_hash FROM revisions WHERE id = ?').get(doc.currentRevisionId) as { blob_hash: string } | undefined;
    if (!rev) return '';
    const blob = db.prepare('SELECT compressed_content FROM blobs WHERE hash = ?').get(rev.blob_hash) as { compressed_content: Uint8Array } | undefined;
    return blob ? await unzip(blob.compressed_content) : '';
  }

  async create(input: {
    slug: string;
    title?: string;
    kind: 'file' | 'folder';
    locale?: 'en' | 'ja' | 'vi';
    content?: string;
    authorId: string;
  }): Promise<DocumentDto> {
    const id = newId('doc');
    const title = input.title ?? input.slug.split('/').pop()?.replace(/\.mdx?$/, '').replace(/-/g, ' ') ?? 'Untitled';
    const locale = input.locale ?? 'en';
    const content = input.content ?? '';

    return withSqlite(async (db) => {
      return db.transaction(async () => {
        db.prepare(`
          INSERT INTO documents (id, title, slug, kind, locale, status)
          VALUES (?, ?, ?, ?, ?, 'Draft')
        `).run(id, title, input.slug, input.kind, locale);

        if (input.kind === 'file') {
          const revId = await this.commitRevisionSync(db, id, content, input.authorId, 'Initial revision', null);
          db.prepare('UPDATE documents SET current_revision_id = ? WHERE id = ?').run(revId, id);
          upsertSearchIndex(db, { documentId: id, locale, title, slug: input.slug, markdown: content });
        }
        return db.prepare('SELECT * FROM documents WHERE id = ?').get(id) as DocumentDto;
      });
    });
  }

  private async commitRevisionSync(
    db: SqliteDatabase,
    docId: string,
    content: string,
    authorId: string,
    message: string,
    parentRevisionId: string | null,
  ): Promise<string> {
    const hash = await sha256(content);
    const compressed = await zip(content);
    db.prepare(`
      INSERT INTO blobs (hash, compressed_content, size, ref_count)
      VALUES (?, ?, ?, 1)
      ON CONFLICT(hash) DO UPDATE SET ref_count = ref_count + 1
    `).run(hash, compressed, content.length);
    const revId = newId('rev');
    db.prepare(`
      INSERT INTO revisions (id, document_id, parent_revision_id, blob_hash, author_id, message)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(revId, docId, parentRevisionId, hash, authorId, message);
    return revId;
  }

  async save(input: {
    slug: string;
    content: string;
    message: string;
    authorId: string;
    baseRevisionId?: string | null;
    locale?: string;
    version?: string;
  }): Promise<{ document: DocumentDto; revisionId: string }> {
    void input.locale;
    void input.version; // reserved for future branch/locale-specific persisted docs
    return withSqlite(async (db) => {
      return db.transaction(async () => {
        const doc = db.prepare('SELECT * FROM documents WHERE slug = ? AND deleted_at IS NULL').get(input.slug) as DocumentDto | undefined;
        if (!doc) throw new ServiceError('NOT_FOUND', 'Document not found', 404);
        if (input.baseRevisionId !== undefined && input.baseRevisionId !== doc.currentRevisionId) {
          throw new ServiceError('CONFLICT', 'Optimistic lock failed', 409);
        }
        const revId = await this.commitRevisionSync(db, doc.id, input.content, input.authorId, input.message, doc.currentRevisionId);
        db.prepare('UPDATE documents SET current_revision_id = ?, updated_at = (strftime(\'%Y-%m-%dT%H:%M:%fZ\', \'now\')) WHERE id = ?').run(revId, doc.id);
        const updatedDoc = db.prepare('SELECT * FROM documents WHERE id = ?').get(doc.id) as DocumentDto;
        upsertSearchIndex(db, { documentId: doc.id, locale: updatedDoc.locale, title: updatedDoc.title, slug: updatedDoc.slug, markdown: input.content });
        return { document: updatedDoc, revisionId: revId };
      });
    });
  }

  async patch(slug: string, patch: { title?: string; status?: DocumentDto['status'] }): Promise<DocumentDto> {
    return withSqlite((db) => {
      const doc = db.prepare('SELECT id FROM documents WHERE slug = ?').get(slug) as { id: string } | undefined;
      if (!doc) throw new ServiceError('NOT_FOUND', 'Document not found', 404);
      const sets: string[] = [];
      const vals: any[] = [];
      if (patch.title) { sets.push('title = ?'); vals.push(patch.title); }
      if (patch.status) { sets.push('status = ?'); vals.push(patch.status); }
      if (sets.length > 0) db.prepare(`UPDATE documents SET ${sets.join(', ')} WHERE id = ?`).run(...vals, doc.id);
      return db.prepare('SELECT * FROM documents WHERE id = ?').get(doc.id) as DocumentDto;
    });
  }

  async move(slug: string, toSlug: string): Promise<DocumentDto> {
    return withSqlite((db) => {
      db.prepare('UPDATE documents SET slug = ? WHERE slug = ?').run(toSlug, slug);
      return db.prepare('SELECT * FROM documents WHERE slug = ?').get(toSlug) as DocumentDto;
    });
  }

  async copy(slug: string, toSlug: string, authorId: string): Promise<DocumentDto> {
    const { document: src, content } = await this.getBySlug(slug);
    return this.create({ slug: toSlug, title: `${src.title} (copy)`, kind: src.kind, locale: src.locale, content, authorId });
  }

  async remove(slug: string): Promise<void> {
    return withSqlite((db) => {
      const doc = db.prepare('SELECT id FROM documents WHERE slug = ?').get(slug) as { id: string } | undefined;
      if (!doc) throw new ServiceError('NOT_FOUND', 'Document not found', 404);
      db.prepare('UPDATE documents SET deleted_at = (strftime(\'%Y-%m-%dT%H:%M:%fZ\', \'now\')) WHERE id = ?').run(doc.id);
      removeSearchIndex(db, doc.id);
    });
  }

  async restore(slug: string): Promise<DocumentDto> {
    return withSqlite((db) => {
      db.prepare('UPDATE documents SET deleted_at = NULL WHERE slug = ?').run(slug);
      return db.prepare('SELECT * FROM documents WHERE slug = ?').get(slug) as DocumentDto;
    });
  }

  async archive(slug: string, archived: boolean): Promise<DocumentDto> {
    return withSqlite((db) => {
      db.prepare('UPDATE documents SET archived_at = ? WHERE slug = ?').run(archived ? new Date().toISOString() : null, slug);
      return db.prepare('SELECT * FROM documents WHERE slug = ?').get(slug) as DocumentDto;
    });
  }

  async history(slug: string, opts?: { locale?: string; version?: string }): Promise<any[]> {
    void opts?.locale;
    void opts?.version;
    return withSqlite((db) => {
      const doc = db.prepare('SELECT id, current_revision_id FROM documents WHERE slug = ?').get(slug) as { id: string; current_revision_id: string } | undefined;
      if (!doc) return [];
      const rows = db.prepare('SELECT * FROM revisions WHERE document_id = ? ORDER BY created_at DESC').all(doc.id) as any[];
      return rows.map(r => ({ ...r, isHead: r.id === doc.current_revision_id }));
    });
  }

  async revisionContent(revisionId: string): Promise<string> {
    return withSqlite(async (db) => {
      const rev = db.prepare('SELECT blob_hash FROM revisions WHERE id = ?').get(revisionId) as { blob_hash: string } | undefined;
      if (!rev) throw new ServiceError('NOT_FOUND', 'Revision not found', 404);
      const blob = db.prepare('SELECT compressed_content FROM blobs WHERE hash = ?').get(rev.blob_hash) as { compressed_content: Uint8Array } | undefined;
      return blob ? await unzip(blob.compressed_content) : '';
    });
  }

  async diff(slug: string, fromRevisionId: string | null, toRevisionId: string | null): Promise<DiffLine[]> {
    const { content: head } = await this.getBySlug(slug);
    const toText = toRevisionId ? await this.revisionContent(toRevisionId) : head;
    let fromText = '';
    if (fromRevisionId) fromText = await this.revisionContent(fromRevisionId);
    else {
      const hist = await this.history(slug);
      const prev = hist.find(r => r.id !== (toRevisionId || hist[0]?.id));
      if (prev) fromText = await this.revisionContent(prev.id);
    }
    return diffLines(fromText, toText);
  }

  async rollback(slug: string, revisionId: string, authorId: string): Promise<{ revisionId: string }> {
    return withSqlite(async (db) => {
      return db.transaction(async () => {
        const doc = db.prepare('SELECT * FROM documents WHERE slug = ? AND deleted_at IS NULL').get(slug) as DocumentDto | undefined;
        if (!doc) throw new ServiceError('NOT_FOUND', 'Document not found', 404);
        const content = await this.readRevisionContentSync(db, revisionId);
        const newRevId = await this.commitRevisionSync(db, doc.id, content, authorId, `Rollback to ${revisionId.slice(0, 8)}`, doc.currentRevisionId);
        db.prepare('UPDATE documents SET current_revision_id = ? WHERE id = ?').run(newRevId, doc.id);
        return { revisionId: newRevId };
      });
    });
  }

  private async readRevisionContentSync(db: SqliteDatabase, revisionId: string): Promise<string> {
    const rev = db.prepare('SELECT blob_hash FROM revisions WHERE id = ?').get(revisionId) as { blob_hash: string } | undefined;
    if (!rev) throw new ServiceError('NOT_FOUND', 'Revision not found', 404);
    const blob = db.prepare('SELECT compressed_content FROM blobs WHERE hash = ?').get(rev.blob_hash) as { compressed_content: Uint8Array } | undefined;
    return blob ? await unzip(blob.compressed_content) : '';
  }

  async search(query: string, locale?: SearchLocale): Promise<any[]> {
    return withSqlite((db) => superSearch(db, { query, locale }));
  }

  async suggestions(prefix: string, opts?: { locale?: string; version?: string }): Promise<string[]> {
    void opts?.locale;
    void opts?.version;
    return withSqlite((db) => {
      const q = prefix.toLowerCase();
      const rows = db.prepare('SELECT DISTINCT title FROM documents WHERE title LIKE ? LIMIT 8').all(`${q}%`) as { title: string }[];
      return rows.map(r => r.title);
    });
  }

  async comments(slug: string, opts?: { locale?: string; version?: string }): Promise<any[]> {
    void opts?.locale;
    void opts?.version;
    return withSqlite((db) => {
      const doc = db.prepare('SELECT id FROM documents WHERE slug = ?').get(slug) as { id: string } | undefined;
      if (!doc) return [];
      return db.prepare('SELECT * FROM comments WHERE document_id = ? AND deleted_at IS NULL ORDER BY created_at ASC').all(doc.id);
    });
  }

  async addComment(slug: string, body: string, heading: string | null, authorId: string): Promise<any> {
    return withSqlite((db) => {
      const doc = db.prepare('SELECT id FROM documents WHERE slug = ?').get(slug) as { id: string } | undefined;
      if (!doc) throw new ServiceError('NOT_FOUND', `Document not found: ${slug}`, 404);
      const id = newId('cmt');
      db.prepare('INSERT INTO comments (id, document_id, author_id, body, heading) VALUES (?, ?, ?, ?, ?)').run(id, doc.id, authorId, body, heading);
      return db.prepare('SELECT * FROM comments WHERE id = ?').get(id);
    });
  }

  async tagDocument(slug: string, names: string[]): Promise<string[]> {
    return withSqlite(async (db) => {
      return db.transaction(async () => {
        const doc = db.prepare('SELECT id FROM documents WHERE slug = ?').get(slug) as { id: string } | undefined;
        if (!doc) throw new ServiceError('NOT_FOUND', 'Document not found', 404);
        for (const name of names) {
          db.prepare('INSERT OR IGNORE INTO tags (id, name) VALUES (?, ?)').run(newId('tag'), name);
          const tag = db.prepare('SELECT id FROM tags WHERE name = ?').get(name) as { id: string };
          db.prepare('INSERT OR IGNORE INTO document_tags (document_id, tag_id) VALUES (?, ?)').run(doc.id, tag.id);
        }
        const rows = db.prepare('SELECT t.name FROM tags t JOIN document_tags dt ON dt.tag_id = t.id WHERE dt.document_id = ?').all(doc.id) as { name: string }[];
        return rows.map(r => r.name);
      });
    });
  }

  async auditLog(limit = 50): Promise<any[]> {
    return withSqlite((db) => db.prepare('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT ?').all(limit));
  }

  async isEmpty(): Promise<boolean> {
    return withSqlite((db) => (db.prepare('SELECT count(*) as count FROM documents').get() as { count: number }).count === 0);
  }

  async reindex(): Promise<void> {
    return withSqlite(async (db) => {
      const docs = db.prepare('SELECT * FROM documents WHERE kind = \'file\' AND deleted_at IS NULL').all() as DocumentDto[];
      for (const doc of docs) {
        const content = await this.readHeadSync(db, doc);
        upsertSearchIndex(db, { documentId: doc.id, locale: doc.locale, title: doc.title, slug: doc.slug, markdown: content });
      }
    });
  }
}

let serviceSingleton: DocumentService | null = null;
export function getDocumentService(): DocumentService {
  if (!serviceSingleton) serviceSingleton = new DocumentService();
  return serviceSingleton;
}
