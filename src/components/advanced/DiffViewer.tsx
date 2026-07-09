import { ArrowLeftRight, X } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import type { DiffEntry } from '../../types';
import { cn } from '../../utils/cn';

interface DiffViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  diff?: DiffEntry[];
}

const MOCK_DIFF: DiffEntry[] = [
  { old_line: 12, new_line: 12, type: 'unchanged', content: '## Prerequisites' },
  { old_line: 13, new_line: null, type: 'delete', content: '- Node.js 18 or later' },
  { old_line: null, new_line: 13, type: 'add', content: '- Bun 1.2+ (or Node.js 20 LTS)' },
  { old_line: null, new_line: 14, type: 'add', content: '- SQLite 3.45 with FTS5 + WAL support' },
  { old_line: 14, new_line: 15, type: 'unchanged', content: '- Git 2.40+ for background sync' },
];

export default function DiffViewer({ open, onOpenChange, diff = MOCK_DIFF }: DiffViewerProps) {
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
                className="fixed top-1/2 left-1/2 z-50 w-[min(92vw,720px)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-edge bg-surface shadow-2xl"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.18 }}
              >
                <div className="flex items-center justify-between border-b border-edge px-4 py-3">
                  <Dialog.Title className="flex items-center gap-2 text-base font-semibold text-ink">
                    <ArrowLeftRight className="h-4.5 w-4.5 text-blue-500" strokeWidth={1.75} />
                    Diff Viewer
                  </Dialog.Title>
                  <Dialog.Close
                    aria-label="Close diff viewer"
                    className="rounded-md p-1 text-ink-muted transition hover:bg-surface-2 hover:text-ink"
                  >
                    <X className="h-4 w-4" strokeWidth={2} />
                  </Dialog.Close>
                </div>

                <div className="flex items-center gap-2 border-b border-edge bg-surface-2 px-4 py-2 text-[11px] font-medium text-ink-muted">
                  <span className="rounded bg-teal-500/15 px-1 py-0.5 font-mono text-teal-600 dark:text-teal-400">
                    main (draft)
                  </span>
                  <span>vs</span>
                  <span className="rounded bg-blue-500/15 px-1 py-0.5 font-mono text-blue-600 dark:text-blue-400">
                    v2.0.0
                  </span>
                </div>

                <div className="max-h-96 overflow-y-auto font-mono text-[12px]">
                  {diff.map((entry, i) => (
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
                        {entry.type === 'add' ? '+' : entry.type === 'delete' ? '−' : ' '}
                      </span>
                      <span className="leading-6 whitespace-pre">{entry.content || ' '}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}