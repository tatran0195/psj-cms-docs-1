#!/usr/bin/env node
/* ============================================================
 * Initialize a production SQLite database for PSJ Docs Platform.
 *
 * Usage:
 *   node scripts/init-cms-db.mjs
 *   PSJ_CMS_DB_PATH=./data/cms.db node scripts/init-cms-db.mjs
 *
 * Requires Node 22+ for the built-in `node:sqlite` module.
 * ============================================================ */

import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const dbPath = resolve(process.env.PSJ_CMS_DB_PATH ?? process.env.DATABASE_URL?.replace(/^sqlite:\/\//, '') ?? 'cms.db');
mkdirSync(dirname(dbPath), { recursive: true });

const schemaFile = resolve('src/server/sqlite/schema.ts');
const schemaSource = readFileSync(schemaFile, 'utf8');

function extractTemplateConst(name) {
  const start = schemaSource.indexOf(`export const ${name}`);
  if (start === -1) throw new Error(`Unable to find ${name} in ${schemaFile}`);
  const tickStart = schemaSource.indexOf('`', start);
  const tickEnd = schemaSource.indexOf('`;', tickStart + 1);
  if (tickStart === -1 || tickEnd === -1) throw new Error(`Unable to extract ${name}`);
  return schemaSource.slice(tickStart + 1, tickEnd);
}

const pragmas = extractTemplateConst('SQLITE_PRAGMAS');
const schema = extractTemplateConst('SQLITE_SCHEMA');

const db = new DatabaseSync(dbPath);
db.exec(pragmas);
db.exec('BEGIN');
db.exec(schema);
db.prepare("INSERT OR IGNORE INTO schema_migrations(version) VALUES (?)").run('0001_initial_document_cms');

const userId = 'usr_admin';
db.prepare(`
  INSERT OR IGNORE INTO users(id, username, role, avatar_url)
  VALUES (?, ?, ?, ?)
`).run(userId, 'phamsyjackson', 'Admin', 'https://avatars.githubusercontent.com/u/9919?v=4');

function sha256(input) {
  return createHash('sha256').update(input).digest('hex');
}

function titleFromSlug(slug) {
  return slug
    .split('/')
    .pop()
    .replace(/\.mdx?$/, '')
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function extractFields(markdown) {
  const headings = [];
  const body = [];
  const code = [];
  let inFence = false;
  for (const line of markdown.split('\n')) {
    if (line.trim().startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) code.push(line);
    else if (/^#{1,6}\s/.test(line)) headings.push(line.replace(/^#{1,6}\s+/, ''));
    else body.push(line);
  }
  return { headings: headings.join(' '), body: body.join(' '), code: code.join(' ') };
}

function normalize(input) {
  return input.normalize('NFKC').toLowerCase().replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
}

function latinTokens(input) {
  return normalize(input).split(/[^\p{L}\p{N}_]+/u).filter((t) => t.length >= 2);
}

function ngrams(input) {
  const normalized = normalize(input);
  const hasCjk = /[\u3040-\u30ff\u3400-\u9fff]/.test(normalized);
  const units = hasCjk
    ? Array.from(normalized).filter((ch) => /[\p{L}\p{N}]/u.test(ch))
    : latinTokens(normalized).flatMap((token) => Array.from(`^${token}$`));
  const out = new Set();
  for (let n = 2; n <= 3; n++) {
    for (let i = 0; i <= units.length - n; i++) out.add(units.slice(i, i + n).join(''));
  }
  return Array.from(out).join(' ');
}

function insertDoc(slug, content, message = 'Initial revision') {
  const docId = `doc_${sha256(slug).slice(0, 16)}`;
  const revId = `rev_${sha256(`${slug}:${content}`).slice(0, 16)}`;
  const hash = sha256(content);
  const title = titleFromSlug(slug);
  const compressed = gzipSync(Buffer.from(content, 'utf8'));
  db.prepare(`
    INSERT OR IGNORE INTO blobs(hash, compressed_content, size, ref_count)
    VALUES (?, ?, ?, 1)
  `).run(hash, compressed, Buffer.byteLength(content));
  db.prepare(`
    INSERT OR IGNORE INTO documents(id, title, slug, current_revision_id, kind, status)
    VALUES (?, ?, ?, ?, 'file', 'Draft')
  `).run(docId, title, slug, revId);
  db.prepare(`
    INSERT OR IGNORE INTO revisions(id, document_id, parent_revision_id, blob_hash, author_id, message)
    VALUES (?, ?, NULL, ?, ?, ?)
  `).run(revId, docId, hash, userId, message);
  const fields = extractFields(content);
  db.prepare(`
    INSERT INTO documents_fts(document_id, locale, title, slug, headings, body, code, tags, ngrams)
    VALUES (?, 'en', ?, ?, ?, ?, ?, '', ?)
  `).run(docId, title, slug, fields.headings, fields.body, fields.code, ngrams(`${title} ${fields.headings} ${fields.body} ${fields.code}`));
  db.prepare(`
    INSERT INTO documents_fts_fuzzy(document_id, locale, title_ngrams, body_ngrams, slug_ngrams)
    VALUES (?, 'en', ?, ?, ?)
  `).run(docId, ngrams(`${title} ${slug}`), ngrams(`${fields.headings} ${fields.body}`), ngrams(slug.replace(/[/.\-_]/g, ' ')));
}

insertDoc('guides/getting-started/setup.md', `# Environment Setup & Installation

Install PSJ Docs Platform with SQLite WAL mode, FTS5 full-text search, immutable revisions, and blob deduplication.

## Prerequisites

- Bun or Node.js
- SQLite with FTS5
- Git for background synchronization

## Installation

\`\`\`bash
bun install
bun run dev
\`\`\`
`);

insertDoc('architecture/fts5-search.md', `# FTS5 Search Architecture

SQLite FTS5 indexes titles, headings, body text, code blocks, and tags with weighted scoring.

## Virtual Table

\`\`\`sql
CREATE VIRTUAL TABLE documents_fts USING fts5(title, headings, body, code, tags);
\`\`\`
`);

db.exec('COMMIT');
db.close();

console.log(`Initialized SQLite database at ${dbPath}`);