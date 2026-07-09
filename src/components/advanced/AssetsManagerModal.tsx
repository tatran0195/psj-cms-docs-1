import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { Copy, FileImage, Image as ImageIcon, Search, UploadCloud, X, Check } from 'lucide-react';
import { cn } from '../../utils/cn';

interface AssetsManagerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  paths: string[];
}

// Map mock asset paths to nice placeholder images
const MOCK_IMAGES: Record<string, string> = {
  'assets/hero-banner.svg': 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=600&h=400&fit=crop&q=80',
  'architecture/diagram-overview.png': 'https://images.unsplash.com/photo-1618401471353-b98afee0b2eb?w=600&h=400&fit=crop&q=80',
};

export default function AssetsManagerModal({ open, onOpenChange, paths }: AssetsManagerModalProps) {
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Extract assets from all paths
  const assets = paths
    .filter((p) => /\.(png|svg|jpe?g|gif|webp)$/i.test(p))
    .filter((p) => (search ? p.toLowerCase().includes(search.toLowerCase()) : true));

  const handleCopy = (path: string) => {
    const md = `![${path.split('/').pop()}](${path})`;
    navigator.clipboard.writeText(md);
    setCopiedId(path);
    setTimeout(() => setCopiedId(null), 1500);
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
                className="fixed top-1/2 left-1/2 z-50 flex h-[85vh] w-[min(95vw,800px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-edge bg-surface shadow-2xl"
                initial={{ opacity: 0, scale: 0.97, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 8 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                <div className="flex items-center justify-between border-b border-edge px-5 py-4 bg-surface-2/50">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-blue-500 shadow-inner">
                      <ImageIcon className="h-5 w-5" strokeWidth={1.75} />
                    </div>
                    <div>
                      <Dialog.Title className="text-base font-semibold text-ink">Assets Manager</Dialog.Title>
                      <p className="text-[11px] text-ink-muted">View, copy, and manage blob media objects.</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-500 px-4 text-xs font-semibold text-white transition hover:bg-teal-600 shadow-sm"
                    >
                      <UploadCloud className="h-4 w-4" strokeWidth={2} />
                      Upload File
                    </button>
                    <Dialog.Close
                      aria-label="Close assets manager"
                      className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface-2 hover:text-ink"
                    >
                      <X className="h-5 w-5" strokeWidth={2} />
                    </Dialog.Close>
                  </div>
                </div>

                <div className="border-b border-edge bg-surface px-5 py-3">
                  <div className="relative max-w-md">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" strokeWidth={2} />
                    <input
                      type="text"
                      placeholder="Search images by path or name..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full rounded-lg border border-edge bg-surface-2 py-1.5 pl-9 pr-3 text-xs text-ink focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
                    />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto bg-surface-2/30 p-5">
                  {assets.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center text-ink-muted">
                      <FileImage className="mb-3 h-10 w-10 opacity-20" strokeWidth={1.5} />
                      <p className="text-sm">No assets found matching your criteria.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                      {assets.map((path) => {
                        const filename = path.split('/').pop() || path;
                        const isCopied = copiedId === path;
                        const imageUrl = MOCK_IMAGES[path] || `https://images.unsplash.com/photo-1618401471353-b98afee0b2eb?w=600&h=400&fit=crop&q=80&blur=50`;

                        return (
                          <div
                            key={path}
                            className="group relative flex flex-col overflow-hidden rounded-xl border border-edge bg-surface shadow-sm transition hover:border-blue-500/40 hover:shadow-md"
                          >
                            <div className="relative aspect-video w-full overflow-hidden bg-surface-2">
                              <img
                                src={imageUrl}
                                alt={filename}
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                loading="lazy"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                              <button
                                onClick={() => handleCopy(path)}
                                className={cn(
                                  "absolute bottom-2 right-2 flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10px] font-semibold text-white opacity-0 backdrop-blur-md transition-all duration-200 group-hover:opacity-100",
                                  isCopied ? "bg-emerald-500" : "bg-black/40 hover:bg-black/60"
                                )}
                              >
                                {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                                {isCopied ? 'Copied MD' : 'Copy MD'}
                              </button>
                            </div>
                            <div className="border-t border-edge p-2.5">
                              <p className="truncate text-[11px] font-medium text-ink" title={filename}>
                                {filename}
                              </p>
                              <p className="truncate mt-0.5 text-[9px] font-mono text-ink-muted/80" title={path}>
                                {path}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
