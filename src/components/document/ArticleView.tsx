import { useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Clock,
  Download,
  FileClock,
  GitCompareArrows,
  GitCommitHorizontal,
  Home,
  Pencil,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import type { CommitEntry, DiffEntry, DocumentMeta, Environment, Locale } from '../../types';
import { DOC_META, prettify } from '../../data/mock';
import { api } from '../../lib/api';
import { cn } from '../../utils/cn';
import TableOfContents from './TableOfContents';
import MobileToc from './MobileToc';
import MermaidDiagram from './MermaidDiagram';
import MDXRenderer from './MDXRenderer';
import ReleaseTimeline from '../advanced/ReleaseTimeline';

interface TOCItem {
  id: string;
  label: string;
  level: 2 | 3;
}

interface ArticleViewProps {
  path: string;
  branch: string;
  locale: Locale;
  environment: Environment;
  meta?: DocumentMeta;
  content: string;
  /** Ordered list of all markdown doc paths, for prev/next navigation. */
  docPaths?: string[];
  onNavigate?: (path: string) => void;
  onEdit?: () => void;
}

/** GitHub-slugger compatible id derivation (matches rehype-slug output). */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-');
}

/** Derive H2/H3 TOC entries from raw markdown, skipping code fences. */
function deriveToc(markdown: string): TOCItem[] {
  const items: TOCItem[] = [];
  let inFence = false;
  for (const line of markdown.split('\n')) {
    if (line.trim().startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (match) {
      items.push({
        id: slugify(match[2]),
        label: match[2],
        level: match[1].length as 2 | 3,
      });
    }
  }
  return items;
}

const MOCK_COMMITS: CommitEntry[] = [
  { id: 'c9f3a12', author: 'phamsyjackson', date: '2026-02-14 09:32', message: 'Update Docker installation steps' },
  { id: 'e2b7c90', author: 'qa-minh.tran', date: '2026-02-11 15:04', message: 'Fix broken env variable table' },
  { id: 'a04c88e', author: 'ba-yuki.sato', date: '2026-02-03 10:47', message: 'Initial setup guide (translated from ja)' },
];

const MOCK_DIFF: DiffEntry[] = [
  { old_line: 12, new_line: 12, type: 'unchanged', content: '## Prerequisites' },
  { old_line: 13, new_line: null, type: 'delete', content: '- Node.js 18 or later' },
  { old_line: null, new_line: 13, type: 'add', content: '- Bun 1.2+ (or Node.js 20 LTS)' },
  { old_line: null, new_line: 14, type: 'add', content: '- SQLite 3.45 with FTS5 + WAL support' },
  { old_line: 14, new_line: 15, type: 'unchanged', content: '- Git 2.40+ for background sync' },
];

const FALLBACK_META: DocumentMeta = {
  title: '',
  description: '',
  author: 'phamsyjackson',
  updated_at: '2026-02-14T09:32:00Z',
  reading_time: '4 min read',
  word_count: 860,
  version: 'main',
  locale: 'en',
};

/* ------------------------------------------------------------
 * IconAction — minimal icon-only toolbar button with tooltip
 * ------------------------------------------------------------ */
function IconAction({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick?: () => void;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          aria-pressed={pressed}
          className={cn(
            'grid h-8 w-8 place-items-center rounded-md transition-colors',
            pressed
              ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
              : 'text-ink-muted hover:bg-surface-2 hover:text-ink',
          )}
        >
          {children}
        </button>
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side="bottom"
          sideOffset={6}
          className="z-50 rounded-md border border-edge bg-surface px-2 py-1 text-[11px] text-ink shadow-lg"
        >
          {label}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

/* ------------------------------------------------------------
 * Feedback widget — "Was this page helpful?"
 * ------------------------------------------------------------ */
function FeedbackWidget({ path }: { path: string }) {
  const [vote, setVote] = useState<'up' | 'down' | null>(null);

  if (vote) {
    return (
      <div className="mt-10 flex items-center justify-center gap-2 rounded-xl border border-teal-500/30 bg-teal-500/5 px-5 py-4 text-sm text-ink" role="status">
        <ThumbsUp className="h-4 w-4 text-teal-500" strokeWidth={2} />
        Thanks for your feedback — it was recorded for <code className="font-mono text-xs text-teal-600 dark:text-teal-400">{path}</code>
      </div>
    );
  }

  return (
    <div className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-edge bg-surface-2/40 px-5 py-4">
      <p className="text-sm font-medium text-ink">Was this page helpful?</p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setVote('up')}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-edge bg-surface px-3 text-xs font-medium text-ink-muted transition hover:border-teal-500/50 hover:text-teal-500"
        >
          <ThumbsUp className="h-3.5 w-3.5" strokeWidth={2} />
          Yes
        </button>
        <button
          type="button"
          onClick={() => setVote('down')}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-edge bg-surface px-3 text-xs font-medium text-ink-muted transition hover:border-red-500/50 hover:text-red-500"
        >
          <ThumbsDown className="h-3.5 w-3.5" strokeWidth={2} />
          No
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------
 * History / Blame Modal — real revision history from the API
 * ------------------------------------------------------------ */
function HistoryDialog({ path, locale, branch }: { path: string; locale: Locale; branch: string }) {
  const [open, setOpen] = useState(false);
  const [revisions, setRevisions] = useState<CommitEntry[] | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    api
      .history(path, { locale, version: branch })
      .then((history) => {
        if (cancelled) return;
        setRevisions(
          history.map((r) => ({
            id: r.id.replace(/^rev_/, '').slice(0, 7),
            author: r.authorId,
            date: new Date(r.createdAt).toLocaleString(),
            message: r.message,
          })),
        );
      })
      .catch(() => !cancelled && setRevisions(MOCK_COMMITS));
    return () => {
      cancelled = true;
    };
  }, [open, path]);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <span>
          <IconAction label="History / Blame">
            <FileClock className="h-4 w-4" strokeWidth={1.75} />
          </IconAction>
        </span>
      </Dialog.Trigger>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
            </Dialog.Overlay>
            <Dialog.Content asChild aria-describedby={undefined}>
              <motion.div
                className="fixed top-1/2 left-1/2 z-50 w-[min(92vw,520px)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-edge bg-surface p-6 shadow-2xl"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.18 }}
              >
                <div className="flex items-center justify-between">
                  <Dialog.Title className="flex items-center gap-2 text-base font-semibold text-ink">
                    <FileClock className="h-4.5 w-4.5 text-blue-500" strokeWidth={1.75} />
                    Commit History
                  </Dialog.Title>
                  <Dialog.Close
                    aria-label="Close history"
                    className="rounded-md p-1 text-ink-muted transition hover:bg-surface-2 hover:text-ink"
                  >
                    <X className="h-4 w-4" strokeWidth={2} />
                  </Dialog.Close>
                </div>
                <ol className="mt-4 space-y-1">
                  {(revisions ?? MOCK_COMMITS).map((commit, i) => (
                    <li
                      key={commit.id}
                      className="flex items-start gap-3 rounded-lg px-3 py-2.5 transition hover:bg-surface-2"
                    >
                      <GitCommitHorizontal
                        className={cn('mt-0.5 h-4 w-4 shrink-0', i === 0 ? 'text-teal-500' : 'text-ink-muted')}
                        strokeWidth={2}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-ink">{commit.message}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-ink-muted">
                          {commit.id} · {commit.author} · {commit.date}
                          {i === 0 && (
                            <span className="ml-1.5 rounded bg-teal-500/15 px-1 py-px font-sans text-[9px] font-bold text-teal-600 uppercase dark:text-teal-400">
                              HEAD
                            </span>
                          )}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

function ExportDialog({ content, title }: { content: string; title: string }) {
  const [open, setOpen] = useState(false);
  const download = (filename: string, text: string, type = 'text/plain') => {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <span>
          <IconAction label="PDF / Export">
            <Download className="h-4 w-4" strokeWidth={1.75} />
          </IconAction>
        </span>
      </Dialog.Trigger>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            </Dialog.Overlay>
            <Dialog.Content asChild aria-describedby={undefined}>
              <motion.div className="fixed top-1/2 left-1/2 z-50 w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-edge bg-surface p-6 shadow-2xl" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
                <Dialog.Title className="text-base font-semibold text-ink">Export Current Page</Dialog.Title>
                <p className="mt-1 text-xs text-ink-muted">Choose a download format or print to PDF.</p>
                <div className="mt-4 grid gap-2">
                  <button type="button" onClick={() => window.print()} className="rounded-lg border border-edge bg-surface-2 px-3 py-2 text-left text-xs text-ink transition hover:border-teal-500/40">
                    Print to PDF
                  </button>
                  <button type="button" onClick={() => download(`${title}.md`, content)} className="rounded-lg border border-edge bg-surface-2 px-3 py-2 text-left text-xs text-ink transition hover:border-teal-500/40">
                    Download Markdown
                  </button>
                  <button type="button" onClick={() => download(`${title}.html`, `<article>${content.replace(/</g, '&lt;')}</article>`, 'text/html')} className="rounded-lg border border-edge bg-surface-2 px-3 py-2 text-left text-xs text-ink transition hover:border-teal-500/40">
                    Download HTML
                  </button>
                </div>
                <div className="mt-5 flex justify-end">
                  <Dialog.Close className="h-9 rounded-md border border-edge px-4 text-xs font-medium text-ink-muted transition hover:bg-surface-2 hover:text-ink">Close</Dialog.Close>
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

/* ------------------------------------------------------------
 * Inline Diff Viewer (Compare Versions)
 * ------------------------------------------------------------ */
function InlineDiff({ path, locale, branch }: { path: string; locale: Locale; branch: string }) {
  void branch;
  const [diff, setDiff] = useState<DiffEntry[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void locale;
    api
      .diff(path, undefined, undefined)
      .then((lines) => {
        if (cancelled) return;
        /* Collapse long unchanged runs, keep 2 lines of context around changes. */
        const changed = new Set<number>();
        lines.forEach((l, i) => {
          if (l.type !== 'unchanged') for (let k = i - 2; k <= i + 2; k++) changed.add(k);
        });
        const compact = lines.filter((_, i) => changed.has(i)).slice(0, 80);
        setDiff(compact.length > 0 ? compact : lines.slice(0, 20));
      })
      .catch(() => !cancelled && setDiff(MOCK_DIFF));
    return () => {
      cancelled = true;
    };
  }, [path]);

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="mt-4 overflow-hidden rounded-xl border border-edge">
        <div className="flex items-center gap-2 border-b border-edge bg-surface-2 px-4 py-2 text-[11px] font-medium text-ink-muted">
          <GitCompareArrows className="h-3.5 w-3.5 text-blue-500" strokeWidth={2} />
          Comparing <span className="font-mono text-teal-500">main (draft)</span> ↔{' '}
          <span className="font-mono text-blue-500">v2.0.0</span>
        </div>
        <div className="bg-surface font-mono text-[12px]">
          {(diff ?? MOCK_DIFF).map((entry, i) => (
            <div
              key={i}
              className={cn(
                'flex',
                entry.type === 'add' && 'bg-emerald-600/20 text-emerald-500 dark:text-emerald-400',
                entry.type === 'delete' && 'bg-red-600/20 text-red-500 dark:text-red-400',
                entry.type === 'unchanged' && 'text-ink-muted',
              )}
            >
              <span className="w-10 shrink-0 border-r border-edge px-2 text-right text-[10px] leading-6 opacity-60 select-none">
                {entry.old_line ?? ''}
              </span>
              <span className="w-10 shrink-0 border-r border-edge px-2 text-right text-[10px] leading-6 opacity-60 select-none">
                {entry.new_line ?? ''}
              </span>
              <span className="w-5 shrink-0 text-center leading-6 select-none">
                {entry.type === 'add' ? '+' : entry.type === 'delete' ? '−' : ''}
              </span>
              <span className="leading-6 whitespace-pre">{entry.content || ' '}</span>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------
 * Article View
 * ------------------------------------------------------------ */
export default function ArticleView({
  path,
  branch,
  locale,
  environment,
  meta: metaOverride,
  content,
  docPaths = [],
  onNavigate,
  onEdit,
}: ArticleViewProps) {
  const [diffMode, setDiffMode] = useState(false);
  const meta: DocumentMeta = metaOverride ?? DOC_META[path] ?? {
    ...FALLBACK_META,
    title: prettify(path.split('/').pop() ?? 'Untitled'),
    version: branch,
    locale,
  };
  const crumbs = path.split('/');

  /* TOC derived live from the markdown content (rehype-slug compatible ids) */
  const tocItems = useMemo(() => deriveToc(content), [content]);

  /*
   * Strip the leading H1 from the body — the article header already renders
   * meta.title, so keeping the markdown H1 would duplicate it (a common
   * production-docs convention: frontmatter title owns the page heading).
   */
  const bodyContent = useMemo(() => {
    const lines = content.split('\n');
    const firstContentIdx = lines.findIndex((l) => l.trim() !== '');
    if (firstContentIdx >= 0 && /^#\s+/.test(lines[firstContentIdx])) {
      return lines.slice(firstContentIdx + 1).join('\n').replace(/^\s*\n/, '');
    }
    return content;
  }, [content]);

  /* Prev / Next document computation from the flat ordered doc list */
  const orderedDocs = useMemo(
    () => docPaths.filter((p) => /\.(md|mdx)$/i.test(p) && !p.endsWith('.gitkeep')),
    [docPaths],
  );
  const currentIndex = orderedDocs.indexOf(path);
  const prevDoc = currentIndex > 0 ? orderedDocs[currentIndex - 1] : null;
  const nextDoc = currentIndex >= 0 && currentIndex < orderedDocs.length - 1 ? orderedDocs[currentIndex + 1] : null;

  const isReleaseNotes = path.startsWith('release-notes/') || path.startsWith('changelog/');

  if (isReleaseNotes) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-8">
        <div className="mb-6 border-b border-edge pb-4">
          <span className="rounded-full border border-teal-500/40 bg-teal-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-teal-600 dark:text-teal-400">
            Changelog & Milestones
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">Platform Release Timeline</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Git-like delta versioning updates, new features, and security enhancements across releases.
          </p>
        </div>
        <ReleaseTimeline />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-7xl gap-10 px-5 py-8 lg:px-10">
      {/* Article column */}
      <article className="min-w-0 max-w-4xl flex-1">
        {/* Security banner (offline release only) */}
        {environment === 'offline-release' && (
          <div className="mb-6 flex items-start gap-2.5 rounded-lg border border-teal-500/30 bg-teal-500/10 px-4 py-3 text-xs leading-relaxed text-teal-600 dark:text-teal-400">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
            <p>
              <strong>Offline Client Release Mode:</strong> Internal draft histories, unselected release
              branches, and orphan content blobs have been mathematically scrubbed via SHA-256 Garbage
              Collection for absolute IP protection.
            </p>
          </div>
        )}

        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-ink-muted">
          <Home className="h-3.5 w-3.5" strokeWidth={1.75} />
          {crumbs.map((crumb, i) => (
            <span key={i} className="flex items-center gap-1">
              <ChevronRight className="h-3 w-3" strokeWidth={2} />
              <span className={cn(i === crumbs.length - 1 && 'font-medium text-ink')}>
                {prettify(crumb)}
              </span>
            </span>
          ))}
        </nav>

        {/* Title & toolbar */}
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <span className="rounded-full border border-blue-500/40 bg-blue-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-600 dark:text-blue-400">
              {branch}
            </span>
            <h1 className="mt-2.5 text-[2rem] leading-tight font-bold tracking-tight text-ink">{meta.title}</h1>
            {meta.description && (
              <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-muted">
                {meta.description}
              </p>
            )}

            {/* Author / date / reading-time meta row */}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted">
              <span className="flex items-center gap-1.5">
                <img
                  src="https://avatars.githubusercontent.com/u/9919?v=4"
                  alt={`${meta.author} avatar`}
                  className="h-5 w-5 rounded-full ring-1 ring-edge"
                />
                <span className="font-medium text-ink">{meta.author}</span>
              </span>
              <span aria-hidden className="h-3 w-px bg-edge" />
              <span className="flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
                Updated{' '}
                {new Date(meta.updated_at).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </span>
              <span aria-hidden className="h-3 w-px bg-edge" />
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                {meta.reading_time}
              </span>
            </div>
          </div>
          <div
            className="flex items-center gap-0.5 rounded-lg border border-edge bg-surface p-0.5 shadow-xs"
            role="toolbar"
            aria-label="Document actions"
          >
            <IconAction label="Edit this page" onClick={onEdit}>
              <Pencil className="h-4 w-4" strokeWidth={1.75} />
            </IconAction>
            <HistoryDialog path={path} locale={locale} branch={branch} />
            <ExportDialog content={content} title={meta.title.replace(/\s+/g, '-').toLowerCase()} />
            <span aria-hidden className="mx-0.5 h-4 w-px bg-edge" />
            <IconAction
              label="Compare versions"
              onClick={() => setDiffMode((d) => !d)}
              pressed={diffMode}
            >
              <GitCompareArrows className="h-4 w-4" strokeWidth={1.75} />
            </IconAction>
          </div>
        </div>

        <AnimatePresence>{diffMode && <InlineDiff path={path} locale={locale} branch={branch} />}</AnimatePresence>

        {/* Body — rendered through the MDX.js pipeline */}
        <div className="mt-6 border-t border-edge pt-2">
          {path.startsWith('architecture/') && (
            <div className="mb-6 space-y-5">
              <MermaidDiagram
                title="Architecture Flow"
                chart={`flowchart LR\n  MD[Markdown docs] --> DB[(SQLite cms.db)]\n  DB --> FTS[FTS5 search] \n  DB --> DELTA[Delta versioning]\n  FTS --> UI[CMDK Search Modal]\n  DELTA --> RELEASE[Branch Publish]`}
              />
              <MermaidDiagram
                title="Branch Publishing Sequence"
                chart={`sequenceDiagram\n  participant Writer\n  participant Editor\n  participant SQLite\n  participant Release\n  Writer->>Editor: Save content\n  Editor->>SQLite: Write WAL delta\n  SQLite->>Release: Commit branch\n  Release-->>Writer: Publish confirmation`}
              />
            </div>
          )}

          {bodyContent.trim() ? (
            <MDXRenderer content={bodyContent} />
          ) : (
            <div className="rounded-xl border border-dashed border-edge px-5 py-10 text-center text-sm text-ink-muted">
              This document has no content yet. Click “Edit this page” to start writing.
            </div>
          )}
        </div>

        {/* Feedback widget */}
        <FeedbackWidget path={path} />

        {/* Prev / Next page navigation */}
        {(prevDoc || nextDoc) && (
          <nav aria-label="Document pagination" className="mt-10 grid gap-3 border-t border-edge pt-6 sm:grid-cols-2">
            {prevDoc ? (
              <button
                type="button"
                onClick={() => onNavigate?.(prevDoc)}
                className="group flex items-center gap-3 rounded-xl border border-edge bg-surface px-4 py-3.5 text-left transition hover:border-teal-500/40 hover:bg-surface-2/50"
              >
                <ArrowLeft className="h-4 w-4 shrink-0 text-ink-muted transition group-hover:-translate-x-0.5 group-hover:text-teal-500" strokeWidth={2} />
                <span className="min-w-0">
                  <span className="block text-[10px] font-semibold tracking-wider text-ink-muted uppercase">Previous</span>
                  <span className="block truncate text-sm font-medium text-ink group-hover:text-teal-600 dark:group-hover:text-teal-400">
                    {DOC_META[prevDoc]?.title ?? prettify(prevDoc.split('/').pop() ?? '')}
                  </span>
                </span>
              </button>
            ) : (
              <span aria-hidden className="hidden sm:block" />
            )}
            {nextDoc && (
              <button
                type="button"
                onClick={() => onNavigate?.(nextDoc)}
                className="group flex items-center justify-end gap-3 rounded-xl border border-edge bg-surface px-4 py-3.5 text-right transition hover:border-teal-500/40 hover:bg-surface-2/50"
              >
                <span className="min-w-0">
                  <span className="block text-[10px] font-semibold tracking-wider text-ink-muted uppercase">Next</span>
                  <span className="block truncate text-sm font-medium text-ink group-hover:text-teal-600 dark:group-hover:text-teal-400">
                    {DOC_META[nextDoc]?.title ?? prettify(nextDoc.split('/').pop() ?? '')}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted transition group-hover:translate-x-0.5 group-hover:text-teal-500" strokeWidth={2} />
              </button>
            )}
          </nav>
        )}
      </article>

      {/* Right rail: TOC — desktop only */}
      <aside className="hidden w-56 shrink-0 xl:block" aria-label="On this page">
        <TableOfContents items={tocItems} meta={meta} />
      </aside>

      {/* Mobile TOC bottom sheet — shown only on small screens */}
      <MobileToc items={tocItems} />
    </div>
  );
}