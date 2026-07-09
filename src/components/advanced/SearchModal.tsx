import { useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Code2,
  CornerDownLeft,
  Cpu,
  FileText,
  LayoutGrid,
  Rocket,
  Search,
} from 'lucide-react';
import { prettify } from '../../data/mock';
import { cn } from '../../utils/cn';
import { api } from '../../lib/api';

interface SearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  paths: string[];
  onSelect: (path: string) => void;
  locale?: string;
  version?: string;
}

type Category = 'All Docs' | 'Guides' | 'API Reference' | 'Architecture' | 'Release Notes';

const CATEGORIES: { label: Category; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
  { label: 'All Docs', icon: LayoutGrid },
  { label: 'Guides', icon: BookOpen },
  { label: 'API Reference', icon: Code2 },
  { label: 'Architecture', icon: Cpu },
  { label: 'Release Notes', icon: Rocket },
];

function categoryOf(path: string): Exclude<Category, 'All Docs'> {
  if (path.startsWith('guides/')) return 'Guides';
  if (path.startsWith('api-reference/')) return 'API Reference';
  if (path.startsWith('architecture/')) return 'Architecture';
  return 'Release Notes';
}

interface IndexedDoc {
  path: string;
  title: string;
  category: Exclude<Category, 'All Docs'>;
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlight(text: string, query: string) {
  const terms = query.trim().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return text;
  const regex = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'ig');
  return text.split(regex).map((part, index) =>
    terms.some((t) => t.toLowerCase() === part.toLowerCase()) ? (
      <mark key={index} className="rounded bg-teal-500/25 px-0.5 text-teal-500 dark:text-teal-300">
        {part}
      </mark>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

export default function SearchModal({ open, onOpenChange, paths, onSelect, locale, version }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('All Docs');
  const [active, setActive] = useState(0);
  /** Real FTS hits (slug → snippet) from the backend search API. */
  const [ftsSnippets, setFtsSnippets] = useState<Record<string, string>>({});

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setFtsSnippets({});
      return;
    }
    let cancelled = false;
    const t = setTimeout(() => {
      api
        .search(q, { locale, version })
        .then((hits) => {
          if (cancelled) return;
          setFtsSnippets(Object.fromEntries(hits.map((h) => [h.document.slug, h.snippet])));
        })
        .catch(() => undefined);
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query]);

  const docs = useMemo<IndexedDoc[]>(
    () =>
      paths
        .filter((p) => /\.(md|mdx)$/i.test(p))
        .map((p) => ({
          path: p,
          title: prettify(p.split('/').pop() ?? ''),
          category: categoryOf(p),
        })),
    [paths],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs
      .filter((d) => category === 'All Docs' || d.category === category)
      .filter((d) => !q || d.title.toLowerCase().includes(q) || d.path.toLowerCase().includes(q));
  }, [docs, category, query]);

  useEffect(() => {
    setActive(0);
  }, [query, category, open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setCategory('All Docs');
    }
  }, [open]);

  const pick = (doc: IndexedDoc) => {
    onSelect(doc.path);
    onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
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
                className="fixed top-[10vh] left-1/2 z-50 w-[min(94vw,720px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-edge bg-surface shadow-2xl"
                initial={{ opacity: 0, scale: 0.97, y: -12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: -12 }}
                transition={{ duration: 0.16 }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActive((h) => Math.min(h + 1, Math.max(results.length - 1, 0)));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActive((h) => Math.max(h - 1, 0));
                  } else if (e.key === 'Enter' && results[active]) {
                    e.preventDefault();
                    pick(results[active]);
                  } else if (e.key === 'Tab') {
                    e.preventDefault();
                    const idx = CATEGORIES.findIndex((c) => c.label === category);
                    const next = CATEGORIES[(idx + (e.shiftKey ? CATEGORIES.length - 1 : 1)) % CATEGORIES.length];
                    setCategory(next.label);
                  }
                }}
              >
                <Dialog.Title className="sr-only">Search documentation</Dialog.Title>

                {/* Search input */}
                <div className="flex items-center gap-3 border-b border-edge px-4 py-1">
                  <Search className="h-4.5 w-4.5 shrink-0 text-teal-500" strokeWidth={2} />
                  <input
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search documents, API, or keywords (SQLite FTS5)…"
                    aria-label="Search documentation"
                    className="h-13 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted/60 focus:outline-none"
                  />
                  <kbd className="kbd">Esc</kbd>
                </div>

                {/* Category tabs */}
                <div
                  role="tablist"
                  aria-label="Search categories"
                  className="flex items-center gap-1 overflow-x-auto border-b border-edge px-3 py-2"
                >
                  {CATEGORIES.map(({ label, icon: Icon }) => {
                    const isActive = category === label;
                    return (
                      <button
                        key={label}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setCategory(label)}
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                          isActive
                            ? 'text-teal-500 dark:text-teal-400'
                            : 'text-ink-muted hover:bg-surface-2 hover:text-ink',
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" strokeWidth={2} />
                        {label}
                      </button>
                    );
                  })}
                </div>

                {/* Results */}
                <ul role="listbox" aria-label="Search results" className="max-h-[52vh] overflow-y-auto p-2">
                  {results.length === 0 ? (
                    <li className="px-4 py-10 text-center text-sm text-ink-muted">
                      {query ? (
                        <>No documents match <span className="font-medium text-ink">“{query}”</span> in {category}.</>
                      ) : (
                        <>No documents in {category}.</>
                      )}
                    </li>
                  ) : (
                    results.map((doc, i) => {
                      const isActive = i === active;
                      return (
                        <li key={doc.path} role="option" aria-selected={isActive}>
                          <button
                            type="button"
                            onClick={() => pick(doc)}
                            onMouseEnter={() => setActive(i)}
                            className={cn(
                              'flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors',
                              isActive
                                ? 'border-teal-500/30 bg-teal-500/10'
                                : 'border-transparent hover:bg-surface-2',
                            )}
                          >
                            <FileText
                              className={cn('mt-0.5 h-4.5 w-4.5 shrink-0', isActive ? 'text-teal-500' : 'text-teal-500/70')}
                              strokeWidth={1.75}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-ink">{highlight(doc.title, query)}</p>
                              <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">
                                {ftsSnippets[doc.path]
                                  ? `…${ftsSnippets[doc.path]}…`
                                  : 'Indexed document from SQLite blobs_fts table'}
                              </p>
                              <p className="mt-0.5 truncate font-mono text-[11px] text-teal-600/80 dark:text-teal-400/70">
                                {highlight(`blobs://${doc.path}`, query)}
                              </p>
                            </div>
                            <span className="mt-0.5 shrink-0 rounded border border-edge bg-surface-2 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-widest text-ink-muted uppercase">
                              {doc.category}
                            </span>
                          </button>
                        </li>
                      );
                    })
                  )}
                </ul>

                {/* Footer */}
                <div className="flex items-center justify-between border-t border-edge px-4 py-2.5">
                  <span className="font-mono text-[11px] text-ink-muted">SQLite FTS5 virtual index</span>
                  <div className="flex items-center gap-3 text-[11px] text-ink-muted">
                    <span className="flex items-center gap-1.5">
                      <kbd className="kbd">↑↓</kbd> navigate
                    </span>
                    <span className="flex items-center gap-1.5">
                      <kbd className="kbd"><CornerDownLeft className="h-2.5 w-2.5" strokeWidth={2} /></kbd> select
                    </span>
                  </div>
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
