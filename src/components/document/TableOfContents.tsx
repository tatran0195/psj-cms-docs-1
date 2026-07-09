import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlignLeft, CalendarDays, Clock, WholeWord } from 'lucide-react';
import type { DocumentMeta } from '../../types';
import { cn } from '../../utils/cn';

interface TOCItem {
  id: string;
  label: string;
  level: 2 | 3;
}

interface TableOfContentsProps {
  items: TOCItem[];
  meta: DocumentMeta;
}

export default function TableOfContents({ items, meta }: TableOfContentsProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  /* ScrollSpy */
  useEffect(() => {
    if (items.length === 0) return;
    const headings = items
      .map((t) => document.getElementById(t.id))
      .filter((h): h is HTMLElement => !!h);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        }
      },
      { rootMargin: '-10% 0px -70% 0px' },
    );
    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [items]);

  /* Reading progress — tracks the scrollable main pane */
  useEffect(() => {
    const scroller = document.getElementById('main-content');
    if (!scroller) return;
    const onScroll = () => {
      const denom = scroller.scrollHeight - scroller.clientHeight;
      setProgress(denom > 0 ? Math.min(1, scroller.scrollTop / denom) : 0);
    };
    onScroll();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, []);

  const activeIndex = items.findIndex((i) => i.id === activeId);

  const scrollTo = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', `#${id}`);
  };

  return (
    <div className="sticky top-20 space-y-5">
      {/* TOC */}
      {items.length > 0 && (
        <nav aria-label="Table of contents">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
              <AlignLeft className="h-3 w-3" strokeWidth={2} />
              On this page
            </p>
            {/* Reading progress ring */}
            <div className="relative h-5 w-5" aria-label={`Reading progress ${Math.round(progress * 100)}%`}>
              <svg viewBox="0 0 20 20" className="h-5 w-5 -rotate-90">
                <circle cx="10" cy="10" r="8" fill="none" strokeWidth="2" className="stroke-edge" />
                <circle
                  cx="10"
                  cy="10"
                  r="8"
                  fill="none"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 8}
                  strokeDashoffset={2 * Math.PI * 8 * (1 - progress)}
                  className="stroke-teal-500 transition-[stroke-dashoffset] duration-150"
                />
              </svg>
            </div>
          </div>

          <ul ref={listRef} className="relative mt-3 space-y-px border-l border-edge">
            {items.map((item, i) => {
              const isActive = activeId === item.id;
              const isPast = activeIndex >= 0 && i < activeIndex;
              return (
                <li key={item.id} className="relative">
                  {isActive && (
                    <motion.span
                      layoutId="toc-active-indicator"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute top-1 bottom-1 -left-px w-0.5 rounded-full bg-teal-500 shadow-[0_0_8px_rgba(20,184,166,0.5)]"
                    />
                  )}
                  <a
                    href={`#${item.id}`}
                    onClick={scrollTo(item.id)}
                    aria-current={isActive ? 'location' : undefined}
                    className={cn(
                      'block rounded-r-md py-1.5 pr-2 text-xs leading-snug transition-colors duration-150',
                      item.level === 3 ? 'pl-6' : 'pl-3.5',
                      isActive
                        ? 'bg-teal-500/[0.07] font-medium text-teal-600 dark:text-teal-400'
                        : isPast
                          ? 'text-ink-muted/60 hover:text-ink'
                          : 'text-ink-muted hover:bg-surface-2/60 hover:text-ink',
                    )}
                  >
                    {item.level === 3 && (
                      <span
                        aria-hidden
                        className={cn(
                          'mr-1.5 inline-block h-1 w-1 rounded-full align-middle',
                          isActive ? 'bg-teal-500' : 'bg-edge',
                        )}
                      />
                    )}
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {/* Compact meta strip */}
      <div className="space-y-1.5 border-t border-edge pt-4 text-[11px] text-ink-muted">
        <p className="flex items-center gap-2">
          <Clock className="h-3 w-3 shrink-0" strokeWidth={2} />
          {meta.reading_time}
          <span aria-hidden>·</span>
          <WholeWord className="h-3 w-3 shrink-0" strokeWidth={2} />
          {meta.word_count.toLocaleString()} words
        </p>
        <p className="flex items-center gap-2">
          <CalendarDays className="h-3 w-3 shrink-0" strokeWidth={2} />
          Updated{' '}
          {new Date(meta.updated_at).toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
        </p>
        <p className="flex items-center gap-2">
          <img
            src="https://avatars.githubusercontent.com/u/9919?v=4"
            alt={`${meta.author} avatar`}
            className="h-3.5 w-3.5 rounded-full ring-1 ring-edge"
          />
          {meta.author}
        </p>
      </div>
    </div>
  );
}
