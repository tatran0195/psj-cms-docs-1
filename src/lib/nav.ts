/* ============================================================
 * Doc navigation model.
 *  - Section = top-level category (Guides, API, Architecture, etc.)
 *  - Page = a single markdown/mdx document.
 * Each section carries a list of pages derived from the doc tree.
 * ============================================================ */

export interface NavSection {
  folder: string;
  title: string;
  description: string;
  icon: 'rocket' | 'code' | 'blocks' | 'sparkles' | 'shield' | 'book';
  tone: 'teal' | 'blue' | 'purple' | 'amber' | 'emerald' | 'rose';
  badge?: 'NEW' | 'BETA';
  pages: NavPage[];
}

export interface NavPage {
  slug: string; // e.g. guides/getting-started/setup.md
  title: string;
  description?: string;
}

export const NAV_SECTIONS: NavSection[] = [
  {
    folder: 'guides',
    title: 'Guides',
    description: 'Step-by-step tutorials and how-tos',
    icon: 'rocket',
    tone: 'teal',
    pages: [
      {
        slug: 'guides/getting-started/setup.md',
        title: 'Environment Setup',
        description: 'Install dependencies and run the dev server',
      },
      {
        slug: 'guides/getting-started/first-document.md',
        title: 'Your First Document',
        description: 'Author, save, and review your first doc',
      },
      {
        slug: 'guides/deployment/docker/dockerfile-reference.md',
        title: 'Docker Deployment',
        description: 'Containerize and ship the platform',
      },
      {
        slug: 'guides/deployment/electron-offline.md',
        title: 'Electron Offline Mode',
        description: 'Run as a standalone desktop app',
      },
    ],
  },
  {
    folder: 'api-reference',
    title: 'API Reference',
    description: 'Loaders, actions, and SQL schema',
    icon: 'code',
    tone: 'blue',
    pages: [
      {
        slug: 'api-reference/http/loaders.md',
        title: 'HTTP Loaders',
        description: 'Server-side data loading',
      },
      {
        slug: 'api-reference/http/actions.md',
        title: 'HTTP Actions',
        description: 'Mutations and form submissions',
      },
      {
        slug: 'api-reference/http/error-codes.md',
        title: 'Error Codes',
        description: 'Standard error responses',
      },
      {
        slug: 'api-reference/database/sqlite-schema.md',
        title: 'SQLite Schema',
        description: 'Tables, columns, and indexes',
      },
    ],
  },
  {
    folder: 'architecture',
    title: 'Architecture',
    description: 'Deep dives into the platform internals',
    icon: 'blocks',
    tone: 'purple',
    badge: 'BETA',
    pages: [
      {
        slug: 'architecture/storage/delta-versioning.md',
        title: 'Delta Versioning',
        description: 'How immutable revisions work',
      },
      {
        slug: 'architecture/storage/blob-dedup.md',
        title: 'Blob Deduplication',
        description: 'Content-addressed storage',
      },
      {
        slug: 'architecture/search/fts5-search.md',
        title: 'FTS5 Search',
        description: 'Full-text search internals',
      },
      {
        slug: 'architecture/search/fuzzy-ngrams.md',
        title: 'Fuzzy N-grams',
        description: 'Catching typos and partial matches',
      },
    ],
  },
  {
    folder: 'release-notes',
    title: 'Release Notes',
    description: 'Versioned changelog and milestones',
    icon: 'sparkles',
    tone: 'amber',
    badge: 'NEW',
    pages: [
      { slug: 'release-notes/v2.1.0.md', title: 'v2.1.0' },
      { slug: 'release-notes/v2.0.0.md', title: 'v2.0.0' },
      { slug: 'release-notes/v1.0.0.md', title: 'v1.0.0' },
    ],
  },
  {
    folder: 'troubleshooting',
    title: 'Troubleshooting',
    description: 'Common errors and performance fixes',
    icon: 'shield',
    tone: 'rose',
    pages: [
      {
        slug: 'troubleshooting/common-errors.md',
        title: 'Common Errors',
        description: 'Recovery steps for frequent issues',
      },
      {
        slug: 'troubleshooting/performance-tuning.md',
        title: 'Performance Tuning',
        description: 'Optimize large docs databases',
      },
    ],
  },
];

export function getSection(folder: string | null | undefined): NavSection | undefined {
  if (!folder) return undefined;
  return NAV_SECTIONS.find((s) => s.folder === folder);
}

export function getPageBySlug(slug: string) {
  for (const section of NAV_SECTIONS) {
    const page = section.pages.find((p) => p.slug === slug);
    if (page) return { section, page };
  }
  return undefined;
}

export function getPreviousAndNext(slug: string) {
  const flat = NAV_SECTIONS.flatMap((s) => s.pages);
  const i = flat.findIndex((p) => p.slug === slug);
  if (i < 0) return { prev: null, next: null };
  return {
    prev: i > 0 ? flat[i - 1] : null,
    next: i < flat.length - 1 ? flat[i + 1] : null,
  };
}
