import type { AuthUser, Branch, DocumentMeta, TreeNode } from '../types';

/* ------------------------------------------------------------
 * Section metadata (top-level folders) — used by the production
 * sidebar to render rich section cards with icons + descriptions.
 * ------------------------------------------------------------ */
export interface SectionMeta {
  folder: string;
  title: string;
  description: string;
  icon: 'rocket' | 'code' | 'blocks' | 'sparkles' | 'shield' | 'book';
  tone: 'teal' | 'blue' | 'purple' | 'amber' | 'emerald' | 'rose';
  order: number;
  badge?: 'NEW' | 'BETA';
}

export const SECTION_META: SectionMeta[] = [
  { folder: 'guides', title: 'Guides', description: 'Step-by-step tutorials and how-tos', icon: 'rocket', tone: 'teal', order: 1 },
  { folder: 'api-reference', title: 'API Reference', description: 'Loaders, actions, and SQL schema', icon: 'code', tone: 'blue', order: 2 },
  { folder: 'architecture', title: 'Architecture', description: 'Deep dives into the platform internals', icon: 'blocks', tone: 'purple', order: 3, badge: 'BETA' },
  { folder: 'release-notes', title: 'Release Notes', description: 'Versioned changelog and milestones', icon: 'sparkles', tone: 'amber', order: 4, badge: 'NEW' },
  { folder: 'troubleshooting', title: 'Troubleshooting', description: 'Common errors and performance fixes', icon: 'shield', tone: 'rose', order: 5 },
];

/** Recently-updated documents (paths). Purely for demo — real app would derive from `updated_at`. */
export const RECENTLY_UPDATED = new Set<string>([
  'guides/getting-started/setup.md',
  'guides/deployment/docker/dockerfile-reference.md',
  'release-notes/v2.1.0.md',
]);

/* ------------------------------------------------------------
 * Mock SQLite branches (from `branches` table)
 * ------------------------------------------------------------ */
export const BRANCHES: Branch[] = [
  { name: 'main', head_version: 'c9f3a12', is_draft: true },
  { name: 'v2.0.0', head_version: 'b71e0d4', is_draft: false },
  { name: 'v1.0.0', head_version: 'a04c88e', is_draft: false },
];

/* ------------------------------------------------------------
 * Flat document paths as stored in the SQLite `blobs` table.
 * The RadixTree sidebar is generated 100% dynamically from this.
 * ------------------------------------------------------------ */
export const FLAT_PATHS: string[] = [
  'guides/getting-started/introduction.md',
  'guides/getting-started/setup.md',
  'guides/getting-started/first-document.md',
  'guides/deployment/docker/dockerfile-reference.md',
  'guides/deployment/docker/compose-stack.md',
  'guides/deployment/kubernetes/helm-chart.md',
  'guides/deployment/kubernetes/ingress-tls.md',
  'guides/deployment/electron-offline.md',
  'api-reference/http/loaders.md',
  'api-reference/http/actions.md',
  'api-reference/http/error-codes.md',
  'api-reference/database/sqlite-schema.md',
  'api-reference/database/query-patterns.md',
  'architecture/storage/delta-versioning.md',
  'architecture/storage/blob-dedup.md',
  'architecture/search/fts5-search.md',
  'architecture/search/fuzzy-ngrams.md',
  'architecture/diagram-overview.png',
  'release-notes/v2.1.0.md',
  'release-notes/v2.0.0.md',
  'release-notes/v1.0.0.md',
  'troubleshooting/common-errors.md',
  'troubleshooting/performance-tuning.md',
  'assets/hero-banner.svg',
];

/** Build a hierarchical RadixTree from flat DB paths — zero configuration. */
export function buildTree(paths: string[]): TreeNode {
  const root: TreeNode = { name: '', path: '', isFile: false, children: {} };
  for (const fullPath of paths) {
    const segments = fullPath.split('/');
    let node = root;
    segments.forEach((segment, i) => {
      const isFile = i === segments.length - 1;
      const path = segments.slice(0, i + 1).join('/');
      if (!node.children[segment]) {
        node.children[segment] = { name: segment, path, isFile, children: {} };
      }
      node = node.children[segment];
    });
  }
  return root;
}

/* ------------------------------------------------------------
 * Mock authenticated user (GitHub OAuth)
 * ------------------------------------------------------------ */
export const CURRENT_USER: AuthUser = {
  username: 'phamsyjackson',
  avatarUrl: 'https://avatars.githubusercontent.com/u/9919?v=4',
  role: 'Admin',
};

/* ------------------------------------------------------------
 * Mock document metadata keyed by path
 * ------------------------------------------------------------ */
export const DOC_META: Record<string, DocumentMeta> = {
  'guides/getting-started/setup.md': {
    title: 'Environment Setup & Installation',
    description: 'Step-by-step guide to install and configure the PSJ Docs Platform locally with Bun, SQLite WAL mode, and FTS5 full-text search.',
    author: 'phamsyjackson',
    updated_at: '2026-02-14T09:32:00Z',
    reading_time: '6 min read',
    word_count: 1284,
    version: 'main',
    locale: 'en',
  },
  'guides/deployment/docker/dockerfile-reference.md': {
    title: 'Docker Deployment',
    description: 'Containerize and deploy the PSJ Docs Platform using Docker and Docker Compose for reproducible staging and production environments.',
    author: 'ba-yuki.sato',
    updated_at: '2026-02-10T14:20:00Z',
    reading_time: '4 min read',
    word_count: 720,
    version: 'v2.0.0',
    locale: 'en',
  },
  'api-reference/http/loaders.md': {
    title: 'React Router v7 Loaders',
    description: 'Complete reference for server-side data loading with React Router v7 framework mode, SQLite queries, and SSR hydration patterns.',
    author: 'phamsyjackson',
    updated_at: '2026-02-08T11:00:00Z',
    reading_time: '8 min read',
    word_count: 1540,
    version: 'v2.0.0',
    locale: 'en',
  },
  'architecture/search/fts5-search.md': {
    title: 'FTS5 Search Architecture',
    description: 'Deep dive into the SQLite FTS5 virtual table implementation powering instant contextual search across all documentation content.',
    author: 'phamsyjackson',
    updated_at: '2026-02-05T09:15:00Z',
    reading_time: '5 min read',
    word_count: 980,
    version: 'v2.0.0',
    locale: 'en',
  },
};

export const DEFAULT_DOC_PATH = 'guides/getting-started/setup.md';

/** Mock Markdown contents for different files */
export const INITIAL_DOC_CONTENT: Record<string, string> = {
  'guides/getting-started/setup.md': `# Environment Setup & Installation

This guide walks you through provisioning a local instance of the PSJ Docs Platform — a React Router v7 framework-mode application backed by a WAL-mode SQLite database with Git-like delta versioning and FTS5 full-text search.

> NOTE: All commands assume the en locale workspace. Switch locales from the topbar to scaffold translated content trees.

## Prerequisites

You need Bun 1.2+ (or Node.js 20 LTS), SQLite 3.45 compiled with FTS5 and WAL support, and Git 2.40+ for asynchronous background pushes to GitHub. Desktop distribution additionally requires the Electron toolchain.

<Cards>
  <Card title="Bun 1.2+" description="Fast JavaScript runtime — alternative to Node.js" />
  <Card title="SQLite 3.45" description="FTS5 + WAL support required" />
  <Card title="Git 2.40+" description="For background GitHub push worker" />
</Cards>

## Installation

Clone the repository, install dependencies, and initialize the content database. The \`db:init\` script creates \`cms.db\` with the \`blobs\`, \`trees\`, and \`blobs_fts\` tables.

> TIP: Run \`bun run db:init --help\` to see additional WAL and encryption flags.

\`\`\`bash filename="install.sh"
# Clone and bootstrap the platform
git clone git@github.com:psj/docs-platform.git
cd docs-platform && bun install

# Initialize the WAL-mode SQLite database
bun run db:init --wal --fts5

# Start React Router v7 in framework mode (SSR + hydration)
bun run dev
\`\`\`

### Database Initialization

WAL mode enables concurrent readers during editor commits, which keeps the split-screen live preview responsive even while the background GitHub push worker is flushing deltas.

> IMPORTANT: Never commit the \`cms.db\` file directly. Use \`bun run db:dump\` to generate a portable snapshot for offline distribution.

<Steps>
  <Step title="Clone the repository">
    Run the \`git clone\` command above.
  </Step>
  <Step title="Install dependencies">
    Run \`bun install\` inside the project root.
  </Step>
  <Step title="Initialize the database">
    Run \`bun run db:init --wal --fts5\` to create \`cms.db\`.
  </Step>
  <Step title="Start the dev server">
    Run \`bun run dev\` and open \`http://localhost:3000\`.
  </Step>
</Steps>

## Verifying the Setup

Open \`localhost:3000\`, press ⌘K, and search for any seeded document. If FTS5 results appear instantly with highlighted snippets, your instance is correctly configured.

> WARNING: The first search after startup may incur a ~120ms warm-up as SQLite populates its in-memory FTS5 cache. This is expected behavior and does not indicate an error.

### Project structure

<FileTree>
  <FileTreeFolder name="docs-platform" defaultOpen>
    <FileTreeFolder name="src" defaultOpen>
      <FileTreeFolder name="app">
        <FileTreeFile name="root.tsx" />
        <FileTreeFolder name="routes" defaultOpen>
          <FileTreeFile name="docs.$.tsx" active />
          <FileTreeFile name="edit.$.tsx" />
          <FileTreeFile name="_index.tsx" />
        </FileTreeFolder>
      </FileTreeFolder>
      <FileTreeFolder name="server">
        <FileTreeFile name="db.ts" />
        <FileTreeFile name="services.ts" />
        <FileTreeFile name="schema.sql" />
      </FileTreeFolder>
      <FileTreeFolder name="components">
        <FileTreeFile name="MDXRenderer.tsx" />
      </FileTreeFolder>
    </FileTreeFolder>
    <FileTreeFile name="cms.db" />
    <FileTreeFile name="package.json" />
    <FileTreeFile name="README.md" />
  </FileTreeFolder>
</FileTree>

<Accordion title="Why WAL mode?">
  Write-Ahead Logging enables concurrent readers during writer commits. For a docs CMS, this means the split-screen live preview keeps scrolling smoothly while the save worker flushes immutable revisions to disk.
</Accordion>

<Accordion title="Why FTS5 instead of pg_trgm?">
  FTS5 ships with SQLite — zero extra dependencies, zero infrastructure. For documentation search, the Porter stemmer + unicode61 tokenizer handles English well, and our trigram fallback index covers Japanese/CJK partial matching.
</Accordion>
`,
  'guides/deployment/docker/dockerfile-reference.md': `# Containerized Deployment with Docker

Deploying the PSJ Docs Platform inside a Docker container ensures consistent SQLite WAL file locking and predictable SSR memory consumption across staging and production clusters.

> NOTE: Use the provided multi-stage Dockerfile to minimize image size and strip development devDependencies.

## Dockerfile Architecture

The multi-stage build compiles the React Router v7 server bundle and bundles the compiled SQLite native binaries.

\`\`\`bash
# Build the production docker image
docker build -t psj-docs:v2.0.0 .

# Run container with mounted SQLite persistence volume
docker run -d -p 3000:3000 -v /var/data/psj:/app/data --name psj-docs psj-docs:v2.0.0
\`\`\`

## Volume Persistence

To preserve Git deltas and FTS5 indexes across container restarts, always bind-mount the \`/app/data\` volume to a high-speed SSD host directory.
`,
  'api-reference/http/loaders.md': `# React Router v7 SSR Data Loaders

In React Router v7 Framework Mode, loaders execute on the server during SSR and inside web workers during client-side hydration transitions.

## Querying SQLite Blobs

Loaders interface directly with the standalone SQLite database pool using WAL mode read transactions.

\`\`\`typescript
import type { Route } from './+types/document';
import { db } from '~/db/sqlite.server';

export async function loader({ params }: Route.LoaderArgs) {
  const { path } = params;
  const blob = await db.prepare(
    'SELECT content, version FROM blobs WHERE path = ? AND branch = ?'
  ).get(path, 'main');
  
  if (!blob) throw new Response('Document Not Found', { status: 404 });
  return { content: blob.content, version: blob.version };
}
\`\`\`
`,
  'architecture/search/fts5-search.md': `# Instant SQLite FTS5 Search Engine

The CMDK search overlay bypasses external vector databases and Elasticsearch clusters by leveraging SQLite's native **FTS5 (Full-Text Search 5)** virtual tables.

> TIP: FTS5 indexing runs asynchronously inside an Electron background worker or Node.js worker thread after every markdown save commit.

## Virtual Table Schema

The FTS5 table synchronizes automatically with the primary \`blobs\` content table using SQLite database triggers.

\`\`\`sql
CREATE VIRTUAL TABLE blobs_fts USING fts5(
  path,
  title,
  content,
  content='blobs',
  content_rowid='id'
);
\`\`\`
`,
};

export const INITIAL_DOC_CONTENT_BY_LOCALE: Record<'en' | 'ja' | 'vi', Record<string, string>> = {
  en: INITIAL_DOC_CONTENT,
  ja: {
    ...INITIAL_DOC_CONTENT,
    'guides/getting-started/setup.md': [
      '# 環境セットアップとインストール',
      '',
      'このガイドでは、Bun、SQLite WALモード、およびFTS5全文検索を使用して、PSJ Docs Platformをローカルでセットアップする方法を説明します。',
      '',
      '> NOTE: すべてのコマンドは en ロケールのワークスペースを前提としています。上部バーで言語を切り替えられます。',
      '',
      '## 前提条件',
      '',
      'Bun 1.2+ または Node.js 20 LTS、FTS5対応の SQLite 3.45、Git 2.40+ が必要です。',
      '',
      '<Cards>',
      '  <Card title="Bun 1.2+" description="高速なJavaScriptランタイム" />',
      '  <Card title="SQLite 3.45" description="FTS5 + WAL サポートが必要" />',
      '  <Card title="Git 2.40+" description="バックグラウンドのGitHubプッシュ用" />',
      '</Cards>',
      '',
      '## インストール',
      '',
      '`cms.db` を初期化し、`blobs`、`trees`、`blobs_fts` テーブルを作成します。',
      '',
      '> TIP: `bun run db:init --help` で追加オプションを確認できます。',
      '',
      '```bash filename="install.sh"',
      '# リポジトリのクローン',
      'git clone git@github.com:psj/docs-platform.git',
      'cd docs-platform && bun install',
      '',
      '# SQLite データベースの初期化',
      'bun run db:init --wal --fts5',
      '',
      '# 開発サーバーの起動',
      'bun run dev',
      '```',
    ].join('\n'),
    'architecture/search/fts5-search.md': [
      '# FTS5 検索アーキテクチャ',
      '',
      'SQLiteのFTS5仮想テーブル実装を使用して、ドキュメント全体で高速な検索を実現します。',
      '',
      '```mermaid',
      'flowchart LR',
      '  A[Markdown] --> B[SQLite cms.db]',
      '  B --> C[FTS5 インデックス]',
      '  C --> D[CMDK 検索モーダル]',
      '```',
    ].join('\n'),
    'architecture/storage/delta-versioning.md': [
      '# Delta Versioning',
      '',
      'Git ライクな差分履歴を SQLite に保存し、ブランチ単位で配布します。',
      '',
      '```mermaid',
      'sequenceDiagram',
      '  participant Editor',
      '  participant WAL',
      '  participant Release',
      '  Editor->>WAL: Save draft delta',
      '  WAL->>Release: Publish snapshot',
      '```',
    ].join('\n'),
  },
  vi: {
    ...INITIAL_DOC_CONTENT,
    'guides/getting-started/setup.md': [
      '# Thiết Lập Môi Trường và Cài Đặt',
      '',
      'Hướng dẫn khởi tạo PSJ Docs Platform trên máy local với SQLite WAL mode và FTS5.',
      '',
      '> NOTE: Các lệnh dưới đây giả định workspace locale en. Bạn có thể chuyển ngôn ngữ từ topbar.',
      '',
      '## Điều kiện cần',
      '',
      'Cần Bun 1.2+ hoặc Node.js 20 LTS, SQLite 3.45 hỗ trợ FTS5, và Git 2.40+.',
      '',
      '## Cài Đặt',
      '',
      'Khởi tạo `cms.db` và các bảng `blobs`, `trees`, `blobs_fts`.',
      '',
      '```bash',
      'bun install',
      'bun run db:init --wal --fts5',
      'bun run dev',
      '```',
    ].join('\n'),
  },
};

export function getLocalizedContent(locale: 'en' | 'ja' | 'vi', path: string) {
  return INITIAL_DOC_CONTENT_BY_LOCALE[locale][path] ?? INITIAL_DOC_CONTENT[path] ?? '';
}

/** Human-readable label for a path segment. */
export function prettify(segment: string): string {
  return segment
    .replace(/\.(md|mdx|png|svg)$/i, '')
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
