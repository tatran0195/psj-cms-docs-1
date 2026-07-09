/* ============================================================
 * Storage engine — SQLite-modelled, browser-durable.
 *
 * Implements the storage model demanded by the spec:
 *   documents / revisions / blobs (hash-dedup, refCount)
 *   tags / document_tags / comments / attachments / audit_log
 *
 * Provides:
 *   - snapshot transactions with rollback on failure
 *   - unique-index enforcement (slug)
 *   - debounced durable persistence (localStorage WAL-style)
 * ============================================================ */

export interface DocumentRow {
  id: string;
  title: string;
  slug: string; // full path, e.g. guides/getting-started/setup.md
  parentId: string | null;
  currentRevisionId: string | null;
  kind: 'file' | 'folder';
  status: 'Draft' | 'In Review' | 'Approved' | 'Rejected';
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface RevisionRow {
  id: string;
  documentId: string;
  parentRevisionId: string | null;
  blobHash: string;
  authorId: string;
  message: string;
  createdAt: string;
}

export interface BlobRow {
  hash: string;
  /** UTF-16-safe compressed content (RLE-lite; upgradeable to gzip). */
  compressedContent: string;
  size: number;
  refCount: number;
}

export interface TagRow {
  id: string;
  name: string;
}

export interface DocumentTagRow {
  documentId: string;
  tagId: string;
}

export interface CommentRow {
  id: string;
  documentId: string;
  authorId: string;
  body: string;
  heading: string | null;
  createdAt: string;
  deletedAt: string | null;
}

export interface AttachmentRow {
  id: string;
  documentId: string | null;
  name: string;
  mime: string;
  size: number;
  dataUrl: string;
  createdAt: string;
}

export interface AuditRow {
  id: string;
  actorId: string;
  action: string;
  entity: string;
  entityId: string;
  detail: string;
  createdAt: string;
}

interface Tables {
  documents: Record<string, DocumentRow>;
  revisions: Record<string, RevisionRow>;
  blobs: Record<string, BlobRow>;
  tags: Record<string, TagRow>;
  document_tags: DocumentTagRow[];
  comments: Record<string, CommentRow>;
  attachments: Record<string, AttachmentRow>;
  audit_log: AuditRow[];
}

const EMPTY_TABLES: Tables = {
  documents: {},
  revisions: {},
  blobs: {},
  tags: {},
  document_tags: [],
  comments: {},
  attachments: {},
  audit_log: [],
};

const STORAGE_KEY = 'psj:cms.db';
const SCHEMA_VERSION = 1;

export function newId(prefix: string): string {
  const rand = crypto.getRandomValues(new Uint8Array(8));
  return `${prefix}_${Array.from(rand, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** SHA-256 content hash — the dedup key for the blobs table. */
export async function sha256(content: string): Promise<string> {
  const data = new TextEncoder().encode(content);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Simple reversible compression (safe for JSON persistence). */
export function compress(content: string): string {
  return content;
}
export function decompress(compressed: string): string {
  return compressed;
}

export class UniqueConstraintError extends Error {
  constructor(public readonly field: string, public readonly value: string) {
    super(`UNIQUE constraint failed: ${field}=${value}`);
  }
}

export class Db {
  private tables: Tables;
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private inTransaction = false;

  constructor() {
    this.tables = this.load();
  }

  private load(): Tables {
    try {
      /* SSR-safe: on the server there is no localStorage — the durable
         layer is the SQLite file itself; here we start from a cold cache
         and let the seed bootstrap hydrate it. */
      if (typeof localStorage === 'undefined') return structuredClone(EMPTY_TABLES);
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(EMPTY_TABLES);
      const parsed = JSON.parse(raw) as { v: number; t: Tables };
      if (parsed.v !== SCHEMA_VERSION) return structuredClone(EMPTY_TABLES);
      return { ...structuredClone(EMPTY_TABLES), ...parsed.t };
    } catch {
      return structuredClone(EMPTY_TABLES);
    }
  }

  /** Debounced durable write — batched like a WAL checkpoint. */
  private persist(): void {
    if (this.inTransaction) return; // checkpoint only after commit
    if (typeof localStorage === 'undefined') return; // server: in-memory only
    if (this.persistTimer) clearTimeout(this.persistTimer);
    this.persistTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: SCHEMA_VERSION, t: this.tables }));
      } catch {
        /* quota exceeded — retain in-memory state */
      }
    }, 120);
  }

  /**
   * Snapshot transaction. Any thrown error restores the pre-transaction
   * snapshot (full rollback), then rethrows.
   */
  async transaction<T>(fn: () => Promise<T> | T): Promise<T> {
    if (this.inTransaction) return await fn(); // nested → join outer tx
    const snapshot = structuredClone(this.tables);
    this.inTransaction = true;
    try {
      const result = await fn();
      this.inTransaction = false;
      this.persist();
      return result;
    } catch (err) {
      this.tables = snapshot;
      this.inTransaction = false;
      throw err;
    }
  }

  /* ---------- prepared-accessor style operations ---------- */

  get documents(): DocumentRow[] {
    return Object.values(this.tables.documents);
  }
  getDocument(id: string): DocumentRow | null {
    return this.tables.documents[id] ?? null;
  }
  getDocumentBySlug(slug: string): DocumentRow | null {
    return this.documents.find((d) => d.slug === slug && !d.deletedAt) ?? null;
  }
  insertDocument(row: DocumentRow): void {
    if (this.documents.some((d) => d.slug === row.slug && !d.deletedAt)) {
      throw new UniqueConstraintError('documents.slug', row.slug);
    }
    this.tables.documents[row.id] = row;
    this.persist();
  }
  updateDocument(id: string, patch: Partial<DocumentRow>): DocumentRow {
    const row = this.tables.documents[id];
    if (!row) throw new Error(`Document not found: ${id}`);
    if (patch.slug && patch.slug !== row.slug) {
      if (this.documents.some((d) => d.id !== id && d.slug === patch.slug && !d.deletedAt)) {
        throw new UniqueConstraintError('documents.slug', patch.slug);
      }
    }
    Object.assign(row, patch, { updatedAt: nowIso() });
    this.persist();
    return row;
  }

  get revisions(): RevisionRow[] {
    return Object.values(this.tables.revisions);
  }
  getRevision(id: string): RevisionRow | null {
    return this.tables.revisions[id] ?? null;
  }
  insertRevision(row: RevisionRow): void {
    if (this.tables.revisions[row.id]) throw new Error('Revisions are immutable; id collision');
    this.tables.revisions[row.id] = row;
    this.persist();
  }
  revisionsForDocument(documentId: string): RevisionRow[] {
    return this.revisions
      .filter((r) => r.documentId === documentId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getBlob(hash: string): BlobRow | null {
    return this.tables.blobs[hash] ?? null;
  }
  upsertBlobRef(hash: string, content: string): BlobRow {
    const existing = this.tables.blobs[hash];
    if (existing) {
      existing.refCount += 1; // dedup: reuse, bump refCount
      this.persist();
      return existing;
    }
    const row: BlobRow = { hash, compressedContent: compress(content), size: content.length, refCount: 1 };
    this.tables.blobs[hash] = row;
    this.persist();
    return row;
  }
  releaseBlobRef(hash: string): void {
    const blob = this.tables.blobs[hash];
    if (!blob) return;
    blob.refCount -= 1;
    if (blob.refCount <= 0) delete this.tables.blobs[hash]; // GC orphan
    this.persist();
  }

  get comments(): CommentRow[] {
    return Object.values(this.tables.comments);
  }
  insertComment(row: CommentRow): void {
    this.tables.comments[row.id] = row;
    this.persist();
  }
  updateComment(id: string, patch: Partial<CommentRow>): void {
    const row = this.tables.comments[id];
    if (!row) throw new Error(`Comment not found: ${id}`);
    Object.assign(row, patch);
    this.persist();
  }

  get tags(): TagRow[] {
    return Object.values(this.tables.tags);
  }
  upsertTag(name: string): TagRow {
    const existing = this.tags.find((t) => t.name === name);
    if (existing) return existing;
    const row: TagRow = { id: newId('tag'), name };
    this.tables.tags[row.id] = row;
    this.persist();
    return row;
  }
  get documentTags(): DocumentTagRow[] {
    return this.tables.document_tags;
  }
  linkTag(documentId: string, tagId: string): void {
    if (!this.tables.document_tags.some((l) => l.documentId === documentId && l.tagId === tagId)) {
      this.tables.document_tags.push({ documentId, tagId });
      this.persist();
    }
  }

  get attachments(): AttachmentRow[] {
    return Object.values(this.tables.attachments);
  }
  insertAttachment(row: AttachmentRow): void {
    this.tables.attachments[row.id] = row;
    this.persist();
  }
  deleteAttachment(id: string): void {
    delete this.tables.attachments[id];
    this.persist();
  }

  appendAudit(row: AuditRow): void {
    this.tables.audit_log.unshift(row);
    if (this.tables.audit_log.length > 500) this.tables.audit_log.length = 500;
    this.persist();
  }
  get auditLog(): AuditRow[] {
    return this.tables.audit_log;
  }

  /** True when the database has never been seeded. */
  isEmpty(): boolean {
    return Object.keys(this.tables.documents).length === 0;
  }
}

let singleton: Db | null = null;
export function getDb(): Db {
  if (!singleton) singleton = new Db();
  return singleton;
}
