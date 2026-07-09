/* ============================================================
 * Drizzle ORM schema for PSJ Docs CMS.
 *
 * Drizzle models every relational table. SQLite FTS5 virtual
 * tables are created through SQL migrations because they are not
 * normal rowid tables and need tokenizer/auxiliary definitions.
 * ============================================================ */

import { relations, sql } from 'drizzle-orm';
import { blob, index, integer, primaryKey, sqliteTable, text, uniqueIndex, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  role: text('role', { enum: ['Admin', 'User'] }).notNull(),
  avatarUrl: text('avatar_url'),
  createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
});

export const documents = sqliteTable(
  'documents',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    slug: text('slug').notNull().unique(),
    parentId: text('parent_id').references((): AnySQLiteColumn => documents.id, { onDelete: 'set null' }),
    currentRevisionId: text('current_revision_id'),
    kind: text('kind', { enum: ['file', 'folder'] }).notNull().default('file'),
    locale: text('locale', { enum: ['en', 'ja', 'vi'] }).notNull().default('en'),
    status: text('status', { enum: ['Draft', 'In Review', 'Approved', 'Rejected'] }).notNull().default('Draft'),
    archivedAt: text('archived_at'),
    createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    updatedAt: text('updated_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    deletedAt: text('deleted_at'),
  },
  (t) => ({
    parentIdx: index('idx_documents_parent').on(t.parentId),
    slugLiveIdx: index('idx_documents_slug_live').on(t.slug),
    localeIdx: index('idx_documents_locale').on(t.locale),
    updatedIdx: index('idx_documents_updated').on(t.updatedAt),
  }),
);

export const blobs = sqliteTable('blobs', {
  hash: text('hash').primaryKey(),
  compressedContent: blob('compressed_content', { mode: 'buffer' }).notNull(),
  size: integer('size').notNull(),
  refCount: integer('ref_count').notNull().default(1),
  createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
});

export const revisions = sqliteTable(
  'revisions',
  {
    id: text('id').primaryKey(),
    documentId: text('document_id').notNull().references(() => documents.id, { onDelete: 'cascade' }),
    parentRevisionId: text('parent_revision_id').references((): AnySQLiteColumn => revisions.id, { onDelete: 'set null' }),
    blobHash: text('blob_hash').notNull().references(() => blobs.hash),
    authorId: text('author_id').notNull().references(() => users.id),
    message: text('message').notNull(),
    createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (t) => ({
    docCreatedIdx: index('idx_revisions_document_created').on(t.documentId, t.createdAt),
    blobIdx: index('idx_revisions_blob').on(t.blobHash),
  }),
);

export const tags = sqliteTable('tags', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
});

export const documentTags = sqliteTable(
  'document_tags',
  {
    documentId: text('document_id').notNull().references(() => documents.id, { onDelete: 'cascade' }),
    tagId: text('tag_id').notNull().references(() => tags.id, { onDelete: 'cascade' }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.documentId, t.tagId] }) }),
);

export const comments = sqliteTable(
  'comments',
  {
    id: text('id').primaryKey(),
    documentId: text('document_id').notNull().references(() => documents.id, { onDelete: 'cascade' }),
    authorId: text('author_id').notNull().references(() => users.id),
    body: text('body').notNull(),
    heading: text('heading'),
    createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    deletedAt: text('deleted_at'),
  },
  (t) => ({ docCreatedIdx: index('idx_comments_document_created').on(t.documentId, t.createdAt) }),
);

export const attachments = sqliteTable(
  'attachments',
  {
    id: text('id').primaryKey(),
    documentId: text('document_id').references(() => documents.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    mime: text('mime').notNull(),
    size: integer('size').notNull(),
    blobHash: text('blob_hash').references(() => blobs.hash),
    createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (t) => ({ docIdx: index('idx_attachments_document').on(t.documentId) }),
);

export const permissions = sqliteTable(
  'permissions',
  {
    id: text('id').primaryKey(),
    documentId: text('document_id').references(() => documents.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ['owner', 'editor', 'reviewer', 'reader'] }).notNull(),
    createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (t) => ({ userDocUnique: uniqueIndex('uidx_permissions_document_user').on(t.documentId, t.userId) }),
);

export const auditLog = sqliteTable(
  'audit_log',
  {
    id: text('id').primaryKey(),
    actorId: text('actor_id').notNull().references(() => users.id),
    action: text('action').notNull(),
    entity: text('entity').notNull(),
    entityId: text('entity_id').notNull(),
    detail: text('detail').notNull(),
    createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (t) => ({ createdIdx: index('idx_audit_created').on(t.createdAt), entityIdx: index('idx_audit_entity').on(t.entity, t.entityId, t.createdAt) }),
);

export const vectorEmbeddings = sqliteTable(
  'vector_embeddings',
  {
    id: text('id').primaryKey(),
    documentId: text('document_id').notNull().references(() => documents.id, { onDelete: 'cascade' }),
    revisionId: text('revision_id').notNull().references(() => revisions.id, { onDelete: 'cascade' }),
    model: text('model').notNull(),
    dimensions: integer('dimensions').notNull(),
    embedding: blob('embedding', { mode: 'buffer' }).notNull(),
    createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (t) => ({ uniqueModel: uniqueIndex('uidx_vector_document_revision_model').on(t.documentId, t.revisionId, t.model), docIdx: index('idx_vector_document').on(t.documentId) }),
);

export const documentsRelations = relations(documents, ({ one, many }) => ({
  currentRevision: one(revisions, { fields: [documents.currentRevisionId], references: [revisions.id] }),
  parent: one(documents, { fields: [documents.parentId], references: [documents.id], relationName: 'document_parent' }),
  children: many(documents, { relationName: 'document_parent' }),
  revisions: many(revisions),
  comments: many(comments),
  tags: many(documentTags),
}));

export const revisionsRelations = relations(revisions, ({ one }) => ({
  document: one(documents, { fields: [revisions.documentId], references: [documents.id] }),
  blob: one(blobs, { fields: [revisions.blobHash], references: [blobs.hash] }),
  author: one(users, { fields: [revisions.authorId], references: [users.id] }),
  parent: one(revisions, { fields: [revisions.parentRevisionId], references: [revisions.id], relationName: 'revision_parent' }),
}));

export type Document = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;
export type Revision = typeof revisions.$inferSelect;
export type NewRevision = typeof revisions.$inferInsert;
export type BlobRecord = typeof blobs.$inferSelect;
export type NewBlobRecord = typeof blobs.$inferInsert;
export type Comment = typeof comments.$inferSelect;
export type NewComment = typeof comments.$inferInsert;