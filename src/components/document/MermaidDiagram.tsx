import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { ZoomIn, X } from 'lucide-react';
import mermaid from 'mermaid';

interface MermaidDiagramProps {
  chart: string;
  title?: string;
}

export default function MermaidDiagram({ chart, title = 'Diagram' }: MermaidDiagramProps) {
  const [open, setOpen] = useState(false);
  const [svg, setSvg] = useState('');
  const idRef = useRef(`mermaid-${Math.random().toString(36).slice(2)}`);

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'loose',
      theme: document.documentElement.classList.contains('dark') ? 'dark' : 'default',
      darkMode: document.documentElement.classList.contains('dark'),
    });
    let cancelled = false;
    mermaid.render(idRef.current, chart).then(({ svg }) => {
      if (!cancelled) setSvg(svg);
    }).catch(() => {
      if (!cancelled) setSvg('<div>Unable to render diagram.</div>');
    });
    return () => { cancelled = true; };
  }, [chart]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group w-full overflow-hidden rounded-xl border border-edge bg-surface p-4 text-left transition hover:border-teal-500/40"
        aria-label={`Open interactive ${title}`}
      >
        <div className="mb-3 flex items-center justify-between text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
          <span>{title}</span>
          <span className="inline-flex items-center gap-1 text-teal-500 normal-case tracking-normal">
            <ZoomIn className="h-3.5 w-3.5" strokeWidth={2} /> Interactive
          </span>
        </div>
        <div className="mermaid-diagram [&_svg]:w-full [&_svg]:h-auto" dangerouslySetInnerHTML={{ __html: svg || '<div class="text-sm text-ink-muted">Rendering diagram...</div>' }} />
      </button>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <AnimatePresence>
          {open && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
              </Dialog.Overlay>
              <Dialog.Content asChild aria-describedby={undefined}>
                <motion.div
                  className="fixed inset-4 z-50 overflow-auto rounded-2xl border border-edge bg-surface p-4 shadow-2xl"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.18 }}
                >
                  <Dialog.Close aria-label="Close diagram" className="absolute top-3 right-3 rounded-md p-2 text-ink-muted transition hover:bg-surface-2 hover:text-ink">
                    <X className="h-4.5 w-4.5" strokeWidth={2} />
                  </Dialog.Close>
                  <div className="mb-3 text-sm font-semibold text-ink">{title}</div>
                  <div className="min-h-[60vh] rounded-xl border border-edge bg-surface-2 p-4" dangerouslySetInnerHTML={{ __html: svg }} />
                </motion.div>
              </Dialog.Content>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>
    </>
  );
}