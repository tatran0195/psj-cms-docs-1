import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronUp, List } from 'lucide-react';
import type { TocItem } from '../../types';
import { cn } from '../../utils/cn';

interface MobileTocProps {
  items: TocItem[];
  className?: string;
}

export default function MobileToc({ items, className }: MobileTocProps) {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState(items[0]?.id ?? '');

  /* ScrollSpy via IntersectionObserver */
  useEffect(() => {
    if (items.length === 0) return;
    const headings = items
      .map((item) => document.getElementById(item.id))
      .filter(Boolean) as HTMLElement[];

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        }
      },
      { rootMargin: '-15% 0px -70% 0px', threshold: 0.1 },
    );

    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [items]);

  /* Close sheet when navigating */
  const handleSelect = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setOpen(false);
  };

  return (
    <>
      {/* Floating trigger button — bottom-right FAB */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open table of contents"
        className={cn(
          'fixed bottom-20 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full shadow-xl shadow-black/20 lg:hidden',
          'bg-gradient-to-br from-teal-500 to-blue-500 text-white transition hover:scale-105 active:scale-95',
          className,
        )}
      >
        <List className="h-5 w-5" strokeWidth={2} />
      </button>

      {/* Backdrop */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
          </>
        )}
      </AnimatePresence>

      {/* Bottom sheet — similar to Fumadocs mobile TOC */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed bottom-0 left-0 right-0 z-50 rounded-t-2xl border-t border-edge bg-surface shadow-2xl lg:hidden"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          >
            {/* Sheet handle */}
            <div className="flex items-center justify-center pt-3 pb-1">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex flex-col items-center gap-1"
                aria-label="Close"
              >
                <div className="h-1 w-8 rounded-full bg-edge" />
                <div className="flex items-center gap-1 text-[10px] font-semibold text-ink-muted uppercase tracking-widest">
                  <List className="h-3 w-3" strokeWidth={2} />
                  On this page
                  <ChevronUp className="h-3 w-3" strokeWidth={2} />
                </div>
              </button>
            </div>

            {/* TOC items */}
            <div className="max-h-[45vh] overflow-y-auto px-4 pb-6 pt-2">
              {items.length === 0 ? (
                <p className="py-4 text-center text-xs text-ink-muted">No headings found.</p>
              ) : (
                <nav aria-label="Mobile table of contents">
                  <ul className="space-y-0.5">
                    {items.map((item) => {
                      const active = activeId === item.id;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => handleSelect(item.id)}
                            className={cn(
                              'flex w-full items-center gap-2 rounded-lg py-2.5 px-3 text-left text-sm transition-all',
                              item.level === 3 && 'pl-6',
                              active
                                ? 'bg-teal-500/10 font-semibold text-teal-600 dark:text-teal-400'
                                : 'text-ink-muted hover:bg-surface-2 hover:text-ink',
                            )}
                          >
                            {active && (
                              <motion.span
                                layoutId="mobile-toc-active-dot"
                                className="h-1.5 w-1.5 rounded-full bg-teal-500 shadow-[0_0_6px_rgba(20,184,166,0.6)]"
                              />
                            )}
                            {!active && <span className="h-1.5 w-1.5 rounded-full bg-edge" />}
                            <span className="truncate">{item.label}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </nav>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
