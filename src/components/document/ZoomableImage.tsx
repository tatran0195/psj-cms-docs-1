import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { ZoomIn, X } from 'lucide-react';

interface ZoomableImageProps {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
}

export default function ZoomableImage({ src, alt, caption, className }: ZoomableImageProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`group relative block w-full overflow-hidden rounded-xl border border-edge bg-surface-2 text-left ${className ?? ''}`}
        aria-label={`Open image lightbox: ${alt}`}
      >
        <img src={src} alt={alt} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
        <div className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-medium text-white opacity-0 backdrop-blur-md transition-opacity group-hover:opacity-100">
          <ZoomIn className="h-3.5 w-3.5" strokeWidth={2} />
          Zoom
        </div>
      </button>
      {caption && <p className="mt-1.5 text-xs text-ink-muted">{caption}</p>}

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <AnimatePresence>
          {open && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
              </Dialog.Overlay>
              <Dialog.Content asChild aria-describedby={undefined}>
                <motion.div
                  className="fixed inset-4 z-50 flex items-center justify-center rounded-2xl border border-edge bg-surface shadow-2xl"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.18 }}
                >
                  <Dialog.Close aria-label="Close image" className="absolute top-3 right-3 rounded-md p-2 text-ink-muted transition hover:bg-surface-2 hover:text-ink">
                    <X className="h-4.5 w-4.5" strokeWidth={2} />
                  </Dialog.Close>
                  <img src={src} alt={alt} className="max-h-full max-w-full rounded-xl object-contain p-4" />
                </motion.div>
              </Dialog.Content>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>
    </>
  );
}