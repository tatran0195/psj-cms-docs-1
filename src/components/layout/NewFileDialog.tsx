import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { slugify } from '../../lib/slugify';

export default function NewFileDialog({ parentPath, open, onOpenChange, onCreate }: {
  parentPath: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (path: string, initialContent: string) => void;
}) {
  const [name, setName] = useState('');
  const slug = slugify(name || 'untitled');
  const path = `${parentPath ? `${parentPath}/` : ''}${slug}.md`;

  const submit = () => {
    if (!name.trim()) return;
    onCreate(path, `# ${name.trim()}\n\nStart writing here...\n`);
    setName('');
    onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild><motion.div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} /></Dialog.Overlay>
            <Dialog.Content asChild>
              <motion.div className="fixed top-1/2 left-1/2 z-50 w-[min(94vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-edge bg-surface p-6 shadow-2xl" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
                <div className="flex items-center justify-between">
                  <Dialog.Title className="text-sm font-semibold text-ink">New Document</Dialog.Title>
                  <Dialog.Close className="rounded-md p-1 text-ink-muted hover:bg-surface-2"><X className="h-4 w-4" /></Dialog.Close>
                </div>
                <label className="mt-5 block text-xs font-medium text-ink-muted">Document title</label>
                <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} placeholder="Getting started" className="mt-1.5 w-full rounded-lg border border-edge bg-surface-2 px-3 py-2 text-xs text-ink outline-none focus:border-teal-500/60" />
                <p className="mt-2 truncate font-mono text-[11px] text-teal-600 dark:text-teal-400">{path}</p>
                <div className="mt-5 flex justify-end gap-2">
                  <Dialog.Close className="h-9 rounded-md border border-edge px-4 text-xs font-medium text-ink-muted hover:bg-surface-2">Cancel</Dialog.Close>
                  <button onClick={submit} disabled={!name.trim()} className="h-9 rounded-md bg-teal-500 px-4 text-xs font-semibold text-white hover:bg-teal-600 disabled:opacity-40">Create</button>
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
