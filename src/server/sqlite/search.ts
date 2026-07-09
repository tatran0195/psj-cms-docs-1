import type { SqliteDatabase } from './connection';

/* ============================================================
 * Super Search for SQLite FTS5 + fuzzy multilingual matching.
 *
 * Problem:
 * - FTS5 unicode61/porter works well for English.
 * - Japanese has no whitespace word boundaries, so unicode61 does
 *   not produce useful tokens.
 *
 * Solution:
 * - documents_fts stores normal weighted fields (title/headings/body/code/tags)
 * - documents_fts_fuzzy stores generated char ngrams for fuzzy/CJK search
 * - JS merges exact FTS and fuzzy hits into one scored result list.
 * ============================================================ */

export type SearchLocale = 'en' | 'ja' | 'vi' | 'all';

export interface IndexableDocument {
  documentId: string;
  locale: Exclude<SearchLocale, 'all'>;
  title: string;
  slug: string;
  markdown: string;
  tags?: string[];
}

export interface SuperSearchOptions {
  query: string;
  locale?: SearchLocale;
  limit?: number;
  offset?: number;
}

export interface SuperSearchHit {
  id: string;
  title: string;
  slug: string;
  locale: string;
  snippet: string;
  score: number;
  source: 'exact' | 'fuzzy' | 'hybrid';
}

const CJK_RE = /[\u3040-\u30ff\u3400-\u9fff]/;

function normalize(input: string): string {
  return input
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();
}

function safeFtsToken(token: string): string {
  return token.replace(/[^\p{L}\p{N}_-]/gu, '');
}

function latinTokens(input: string): string[] {
  return normalize(input)
    .split(/[^\p{L}\p{N}_]+/u)
    .map(safeFtsToken)
    .filter((t) => t.length >= 2);
}

function cjkChars(input: string): string[] {
  return Array.from(normalize(input)).filter((ch) => /[\p{L}\p{N}]/u.test(ch));
}

/** Generate 2/3-grams. Japanese gets meaningful partial matching;
 * English gets typo-tolerant fallback while exact FTS stays primary. */
export function ngrams(input: string): string[] {
  const normalized = normalize(input);
  const chars = CJK_RE.test(normalized)
    ? cjkChars(normalized)
    : latinTokens(normalized).flatMap((token) => [`^${token}$`].flatMap((w) => Array.from(w)));

  const out = new Set<string>();
  for (let n = 2; n <= 3; n++) {
    for (let i = 0; i <= chars.length - n; i++) {
      out.add(chars.slice(i, i + n).join(''));
    }
  }
  return Array.from(out);
}

function extractMarkdown(markdown: string) {
  const headings: string[] = [];
  const body: string[] = [];
  const code: string[] = [];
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

function matchExpression(query: string, fuzzy = false): string {
  const terms = fuzzy ? ngrams(query) : latinTokens(query);
  if (terms.length === 0) return '';
  // Use quoted tokens to avoid FTS syntax injection.
  return terms.slice(0, 24).map((t) => `"${t.replace(/"/g, '""')}"${fuzzy ? '' : '*'}`).join(' OR ');
}

export function buildSearchIndexPayload(doc: IndexableDocument) {
  const { headings, body, code } = extractMarkdown(doc.markdown);
  const tags = (doc.tags ?? []).join(' ');
  const titleNgrams = ngrams(`${doc.title} ${doc.slug}`).join(' ');
  const bodyNgrams = ngrams(`${headings} ${body} ${tags}`).join(' ');
  const slugNgrams = ngrams(doc.slug.replace(/[/.\-_]/g, ' ')).join(' ');
  return {
    headings,
    body,
    code,
    tags,
    ngrams: ngrams(`${doc.title} ${headings} ${body} ${code} ${tags}`).join(' '),
    titleNgrams,
    bodyNgrams,
    slugNgrams,
  };
}

/** Re-index one document. Call inside the same DB transaction as the
 * revision/head update so FTS never diverges from the committed head. */
export function upsertSearchIndex(db: SqliteDatabase, doc: IndexableDocument): void {
  const payload = buildSearchIndexPayload(doc);
  db.prepare<[string], unknown>('DELETE FROM documents_fts WHERE document_id = ?').run(doc.documentId);
  db.prepare<[string], unknown>('DELETE FROM documents_fts_fuzzy WHERE document_id = ?').run(doc.documentId);
  db.prepare(
    `INSERT INTO documents_fts(document_id, locale, title, slug, headings, body, code, tags, ngrams)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(doc.documentId, doc.locale, doc.title, doc.slug, payload.headings, payload.body, payload.code, payload.tags, payload.ngrams);
  db.prepare(
    `INSERT INTO documents_fts_fuzzy(document_id, locale, title_ngrams, body_ngrams, slug_ngrams)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(doc.documentId, doc.locale, payload.titleNgrams, payload.bodyNgrams, payload.slugNgrams);
}

export function removeSearchIndex(db: SqliteDatabase, documentId: string): void {
  db.prepare<[string], unknown>('DELETE FROM documents_fts WHERE document_id = ?').run(documentId);
  db.prepare<[string], unknown>('DELETE FROM documents_fts_fuzzy WHERE document_id = ?').run(documentId);
}

interface RawHit {
  id: string;
  title: string;
  slug: string;
  locale: string;
  snippet: string | null;
  rank: number;
}

export function superSearch(db: SqliteDatabase, options: SuperSearchOptions): SuperSearchHit[] {
  const query = options.query.trim();
  if (!query) return [];
  const locale = options.locale ?? 'all';
  const limit = Math.min(options.limit ?? 20, 100);
  const offset = options.offset ?? 0;
  const exactMatch = matchExpression(query, false);
  const fuzzyMatch = matchExpression(query, true);
  const localeSql = locale === 'all' ? '' : 'AND d.locale = ?';
  const exactArgs = locale === 'all' ? [exactMatch] : [exactMatch, locale];
  const fuzzyArgs = locale === 'all' ? [fuzzyMatch] : [fuzzyMatch, locale];

  const byId = new Map<string, SuperSearchHit>();

  if (exactMatch) {
    const rows = db.prepare(
      `SELECT d.id, d.title, d.slug, d.locale,
              snippet(documents_fts, 5, '<mark>', '</mark>', '…', 18) AS snippet,
              bm25(documents_fts, -9.0, -1.0, -8.0, -3.0, -5.0, -2.0, -4.0, -2.0, -2.0) AS rank
       FROM documents_fts
       JOIN documents d ON d.id = documents_fts.document_id
       WHERE documents_fts MATCH ?
         AND d.deleted_at IS NULL
         AND d.archived_at IS NULL
         ${localeSql}
       ORDER BY rank ASC
       LIMIT 100`,
    ).all(...exactArgs) as RawHit[];
    for (const row of rows) {
      byId.set(row.id, {
        id: row.id,
        title: row.title,
        slug: row.slug,
        locale: row.locale,
        snippet: row.snippet ?? row.slug,
        score: Math.max(0, 1000 - row.rank),
        source: 'exact',
      });
    }
  }

  if (fuzzyMatch) {
    const rows = db.prepare(
      `SELECT d.id, d.title, d.slug, d.locale,
              d.slug AS snippet,
              bm25(documents_fts_fuzzy, -1.0, -1.0, -7.0, -3.0, -4.0) AS rank
       FROM documents_fts_fuzzy
       JOIN documents d ON d.id = documents_fts_fuzzy.document_id
       WHERE documents_fts_fuzzy MATCH ?
         AND d.deleted_at IS NULL
         AND d.archived_at IS NULL
         ${localeSql}
       ORDER BY rank ASC
       LIMIT 100`,
    ).all(...fuzzyArgs) as RawHit[];
    for (const row of rows) {
      const existing = byId.get(row.id);
      const fuzzyScore = Math.max(0, 400 - row.rank);
      if (existing) {
        existing.score += fuzzyScore;
        existing.source = 'hybrid';
      } else {
        byId.set(row.id, {
          id: row.id,
          title: row.title,
          slug: row.slug,
          locale: row.locale,
          snippet: row.snippet ?? row.slug,
          score: fuzzyScore,
          source: 'fuzzy',
        });
      }
    }
  }

  return Array.from(byId.values())
    .sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug))
    .slice(offset, offset + limit);
}