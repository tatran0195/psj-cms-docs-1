/* ============================================================
 * Browser-based folder/root toggle for NewFolderDialog.
 * ============================================================ */
import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { FolderPlus, X } from 'lucide-react';

interface NewFolderDialogProps {
  parentPath: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (path: string, isRoot: boolean) => void;
}

export default function NewFolderDialog({
  parentPath,
  open,
  onOpenChange,
  onCreate,
}: NewFolderDialogProps) {
  const [name, setName] = useState('');
  const [isRoot, setIsRoot] = useState(false);
  const cleanName = name.trim().replace(/^\/+/, '').replace(/\/+$/, '');

  const submit = () => {
    if (!cleanName) return;
    const path = isRoot ? cleanName : (parentPath ? `${parentPath}/${cleanName}` : cleanName);
    onCreate(path, isRoot);
    setName('');
    setIsRoot(false);
    onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            </Dialog.Overlay>
            <Dialog.Content asChild>
              <motion.div className="fixed top-1/2 left-1/2 z-50 w-[min(94vw,400px)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-edge bg-surface p-6 shadow-2xl" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/15 text-blue-500">
                      <FolderPlus className="h-5 w-5" strokeWidth={1.75} />
                    </div>
                    <div>
                      <Dialog.Title className="text-base font-semibold text-ink">New Folder</Dialog.Title>
                      <p className="text-xs text-ink-muted">In /{isRoot ? 'root' : (parentPath || 'root')}</p>
                    </div>
                  </div>
                  <Dialog.Close className="rounded-md p-1 text-ink-muted hover:bg-surface-2"><X className="h-4 w-4" /></Dialog.Close>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-medium text-ink-muted">Folder Name</label>
                    <input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. guides" className="mt-1.5 w-full rounded-lg border border-edge bg-surface-2 px-3 py-2 text-xs text-ink focus:border-teal-500/60 outline-none" />
                  </div>
                  
                  <div className="flex items-center gap-3 rounded-lg border border-edge p-3 bg-surface-2/30">
                    <input type="checkbox" id="is-root" checked={isRoot} onChange={e => setIsRoot(e.target.checked)} className="accent-teal-500" />
                    <label htmlFor="is-root" className="text-xs text-ink">
                      <span className="font-semibold">Create as Root Section</span>
                      <p className="text-[10px] text-ink-muted">Displays in Topbar navigation</p>
                    </label>
                  </div>
                </div>

                <div className="mt-6 flex justify-end gap-2">
                  <Dialog.Close className="h-9 rounded-md border border-edge px-4 text-xs font-medium text-ink-muted hover:bg-surface-2">Cancel</Dialog.Close>
                  <button onClick={submit} disabled={!cleanName} className="h-9 rounded-md bg-blue-500 px-4 text-xs font-semibold text-white hover:bg-blue-600 disabled:opacity-40">Create Folder</button>
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
