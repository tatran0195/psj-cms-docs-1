import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { Palette, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { FOLDER_ICON_CHOICES, FOLDER_ICON_NAMES, getFolderIconName, setFolderIcon, type FolderIconName } from '../../lib/folder-icons';

export default function FolderIconDialog({ path, onOpenChange }: { path: string | null; onOpenChange: (open: boolean) => void }) {
  const open = path !== null;
  const current = path ? getFolderIconName(path) : 'folder';
  const pick = (icon: FolderIconName) => {
    if (path) setFolderIcon(path, icon === 'folder' ? null : icon);
    onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild><motion.div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} /></Dialog.Overlay>
            <Dialog.Content asChild aria-describedby={undefined}>
              <motion.div className="fixed top-1/2 left-1/2 z-50 w-[min(94vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-edge bg-surface p-5 shadow-2xl" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-purple-500/15 text-purple-500">
                      <Palette className="h-4.5 w-4.5" strokeWidth={2} />
                    </div>
                    <div>
                      <Dialog.Title className="text-sm font-semibold text-ink">Folder Icon</Dialog.Title>
                      <p className="mt-0.5 max-w-[310px] truncate font-mono text-[10px] text-ink-muted">{path}</p>
                    </div>
                  </div>
                  <Dialog.Close className="rounded-md p-1 text-ink-muted hover:bg-surface-2"><X className="h-4 w-4" /></Dialog.Close>
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {FOLDER_ICON_NAMES.map((name) => {
                    const Icon = FOLDER_ICON_CHOICES[name];
                    const selected = name === current;
                    return (
                      <button key={name} onClick={() => pick(name)} className={cn('flex h-11 items-center justify-center rounded-lg border transition', selected ? 'border-teal-500/60 bg-teal-500/15 text-teal-500' : 'border-edge bg-surface-2/50 text-ink-muted hover:border-teal-500/40 hover:text-ink')} aria-label={name}>
                        <Icon className="h-4.5 w-4.5" strokeWidth={1.75} />
                      </button>
                    );
                  })}
                </div>
                <div className="mt-5 flex justify-between items-center">
                  <button type="button" onClick={() => pick('folder')} className="text-xs font-medium text-ink-muted hover:text-ink underline underline-offset-4">Reset</button>
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
