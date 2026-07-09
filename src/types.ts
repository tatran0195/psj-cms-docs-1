/* ============================================================
 * PSJ Docs Platform — Core TypeScript Data Contracts
 * Aligned with React Router v7 loaders + SQLite (WAL) backend.
 * ============================================================ */

/** Hierarchical node built dynamically from flat DB paths (RadixTree). */
export interface TreeNode {
  name: string;
  path: string;
  isFile: boolean;
  children: { [key: string]: TreeNode };
}

/** SQLite document branch (Git-like delta versioning). */
export interface Branch {
  name: string;
  head_version: string;
  is_draft: boolean;
}

/** Document telemetry & attribution metadata. */
export interface DocumentMeta {
  title: string;
  description: string;
  author: string;
  updated_at: string;
  reading_time: string;
  word_count: number;
  version: string;
  locale: string;
}

/** TocItem for desktop right-rail and mobile bottom-sheet */
export interface TocItem {
  id: string;
  label: string;
  level: 2 | 3;
}

/** FTS5 search hit from the `blobs_fts` virtual table. */
export interface SearchResult {
  path: string;
  title: string;
  section_heading?: string;
  snippet: string;
  version: string;
}

/** Single line entry in the Git-like diff viewer. */
export interface DiffEntry {
  old_line: number | null;
  new_line: number | null;
  type: 'add' | 'delete' | 'unchanged';
  content: string;
}

/** Milestone card rendered on the Release Notes interactive timeline. */
export interface ReleaseNoteMilestone {
  version: string;
  date: string;
  author: string;
  categories: {
    features?: string[];
    fixes?: string[];
    performance?: string[];
    security?: string[];
  };
}

/* ------------------------------------------------------------
 * Supporting UI-level contracts
 * ------------------------------------------------------------ */

/** Supported locales for the multi-language switcher. */
export type Locale = 'en' | 'ja' | 'vi';

/** Runtime environment badge state. */
export type Environment = 'local-dev' | 'staging' | 'offline-release';

/** Authenticated GitHub user attribution. */
export interface AuthUser {
  username: string;
  avatarUrl: string;
  role: 'Admin' | 'User';
}

/** Commit metadata read from the `trees` table (History / Blame). */
export interface CommitEntry {
  id: string;
  author: string;
  date: string;
  message: string;
}
