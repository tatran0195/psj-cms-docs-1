import { useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Code2, FileText, Folder, FolderTree, Layers3, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { slugify } from '../../lib/slugify';

interface UnifiedCreateDialogProps {
  parentPath: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateFile: (path: string, initialContent: string) => void;
  onCreateFolder: (path: string, isRoot: boolean) => void;
}

type NodeKind = 'file' | 'folder';
type TemplateId = 'blank' | 'guide' | 'api' | 'release';

const TEMPLATES: Array<{
  id: TemplateId;
  label: string;
  description: string;
  icon: typeof FileText;
  content: string;
}> = [
  {
    id: 'blank',
    label: 'Blank',
    description: 'Minimal page with a title only.',
    icon: FileText,
    content: '# {title}\n\nStart writing here...\n',
  },
  {
    id: 'guide',
    label: 'Guide',
    description: 'Step-by-step tutorial structure.',
    icon: BookOpen,
    content: '# {title}\n\n## Overview\n\nExplain what this guide covers.\n\n## Prerequisites\n\n- Requirement one\n- Requirement two\n\n## Steps\n\n1. First step\n2. Second step\n\n## Verification\n\nHow to confirm it works.\n',
  },
  {
    id: 'api',
    label: 'API',
    description: 'Endpoint, params, response example.',
    icon: Code2,
    content: '# {title}\n\n`GET /api/example`\n\n## Parameters\n\n| Name | Type | Description |\n| ---- | ---- | ----------- |\n| `id` | string | Resource id |\n\n## Response\n\n```json\n{\n  "ok": true\n}\n```\n',
  },
  {
    id: 'release',
    label: 'Release',
    description: 'Changelog-style release note.',
    icon: Layers3,
    content: '# {title}\n\n## New Features\n\n- Feature one\n\n## Fixes\n\n- Fix one\n\n## Security\n\n- Security note\n',
  },
];

function titleCaseFromSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') || 'Untitled';
}

export default function UnifiedCreateDialog({
  parentPath,
  open,
  onOpenChange,
  onCreateFile,
  onCreateFolder,
}: UnifiedCreateDialogProps) {
  const [kind, setKind] = useState<NodeKind>('file');
  const [name, setName] = useState('');
  const [template, setTemplate] = useState<TemplateId>('blank');
  const [isRoot, setIsRoot] = useState(false);

  const rawSlug = slugify(name || 'untitled');
  const slug = rawSlug || 'untitled';
  const basePath = kind === 'folder' && isRoot ? '' : parentPath;
  const path = kind === 'folder'
    ? `${basePath ? `${basePath}/` : ''}${slug}`
    : `${basePath ? `${basePath}/` : ''}${slug}.md`;

  const selectedTemplate = useMemo(
    () => TEMPLATES.find((item) => item.id === template) ?? TEMPLATES[0],
    [template],
  );

  useEffect(() => {
    if (!open) {
      setKind('file');
      setName('');
      setTemplate('blank');
      setIsRoot(false);
    }
  }, [open]);

  const submit = () => {
    if (!name.trim()) return;
    if (kind === 'folder') {
      onCreateFolder(path, isRoot);
    } else {
      const title = name.trim() || titleCaseFromSlug(slug);
      onCreateFile(path, selectedTemplate.content.split('{title}').join(title));
    }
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
                className="fixed top-1/2 left-1/2 z-50 w-[min(94vw,640px)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-edge bg-surface shadow-2xl"
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                {/* Header */}
                <div className="flex items-start justify-between border-b border-edge px-6 py-5">
                  <div>
                    <Dialog.Title className="text-base font-semibold tracking-tight text-ink">
                      Create node
                    </Dialog.Title>
                    <p className="mt-1 text-xs text-ink-muted">
                      Add a document or folder to the current docs collection.
                    </p>
                  </div>
                  <Dialog.Close
                    className="rounded-md p-1.5 text-ink-muted transition hover:bg-surface-2 hover:text-ink"
                    aria-label="Close"
                  >
                    <X className="h-4 w-4" />
                  </Dialog.Close>
                </div>

                <div className="max-h-[72vh] overflow-y-auto px-6 py-5">
                  {/* Node type */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    {([
                      {
                        id: 'file' as const,
                        label: 'Document',
                        description: 'Create a markdown/MDX page with a template.',
                        icon: FileText,
                      },
                      {
                        id: 'folder' as const,
                        label: 'Folder',
                        description: 'Create an expandable navigation group.',
                        icon: Folder,
                      },
                    ]).map((item) => {
                      const Icon = item.icon;
                      const active = kind === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setKind(item.id)}
                          className={cn(
                            'flex items-start gap-3 rounded-xl border p-4 text-left transition',
                            active
                              ? 'border-teal-500/60 bg-teal-500/10 ring-1 ring-teal-500/25'
                              : 'border-edge bg-surface-2/40 hover:border-teal-500/30 hover:bg-surface-2',
                          )}
                        >
                          <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', active ? 'bg-teal-500/15 text-teal-500' : 'bg-surface text-ink-muted')}>
                            <Icon className="h-4.5 w-4.5" strokeWidth={1.75} />
                          </span>
                          <span>
                            <span className="block text-sm font-semibold text-ink">{item.label}</span>
                            <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">{item.description}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Name and slug */}
                  <div className="mt-5">
                    <label htmlFor="new-node-name" className="text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                      Name
                    </label>
                    <input
                      id="new-node-name"
                      autoFocus
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && submit()}
                      placeholder={kind === 'folder' ? 'Getting Started' : 'Environment Setup'}
                      className="mt-1.5 h-9 w-full rounded-lg border border-edge bg-surface-2 px-3 text-sm text-ink outline-none transition focus:border-teal-500/60 focus:ring-2 focus:ring-teal-500/10"
                    />
                    <div className="mt-2 rounded-lg border border-dashed border-edge bg-surface-2/50 px-3 py-2">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[10px] font-bold tracking-wider text-ink-muted uppercase">Generated path</span>
                        <span className="rounded bg-teal-500/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-teal-600 dark:text-teal-400">
                          {kind === 'folder' ? 'folder' : 'file'}
                        </span>
                      </div>
                      <p className="mt-1 truncate font-mono text-[11px] text-ink-muted">
                        {path}
                      </p>
                    </div>
                  </div>

                  {/* Folder options */}
                  {kind === 'folder' && (
                    <div className="mt-5 rounded-xl border border-edge bg-surface-2/40 p-4">
                      <label className="flex cursor-pointer items-start gap-3">
                        <input
                          type="checkbox"
                          checked={isRoot}
                          onChange={(e) => setIsRoot(e.target.checked)}
                          className="mt-0.5 accent-teal-500"
                        />
                        <span>
                          <span className="block text-sm font-semibold text-ink">Create as root section</span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">
                            Root sections appear as top-level collections in navigation. If disabled, this folder is created under the current folder.
                          </span>
                        </span>
                      </label>
                      {isRoot && (
                        <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-400">
                          <FolderTree className="h-3.5 w-3.5" strokeWidth={1.75} />
                          Root section will be created at <span className="font-mono">/{slug}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Template picker */}
                  {kind === 'file' && (
                    <div className="mt-5">
                      <p className="text-[10px] font-bold tracking-wider text-ink-muted uppercase">Template</p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {TEMPLATES.map((item) => {
                          const Icon = item.id === 'api' ? Code2 : item.id === 'guide' ? BookOpen : item.id === 'release' ? Layers3 : FileText;
                          const active = template === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setTemplate(item.id)}
                              className={cn(
                                'flex items-start gap-3 rounded-xl border p-3 text-left transition',
                                active
                                  ? 'border-teal-500/60 bg-teal-500/10'
                                  : 'border-edge bg-surface-2/40 hover:border-teal-500/30 hover:bg-surface-2',
                              )}
                            >
                              <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', active ? 'bg-teal-500/15 text-teal-500' : 'bg-surface text-ink-muted')}>
                                <Icon className="h-4 w-4" strokeWidth={1.75} />
                              </span>
                              <span>
                                <span className="block text-xs font-semibold text-ink">{item.label}</span>
                                <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-muted">{item.description}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between border-t border-edge bg-surface-2/40 px-6 py-4">
                  <p className="hidden font-mono text-[10px] text-ink-muted sm:block">
                    {parentPath ? `Parent: ${parentPath}` : 'Parent: root'}
                  </p>
                  <div className="ml-auto flex gap-2">
                    <Dialog.Close className="rounded-md border border-edge px-4 py-2 text-xs font-semibold text-ink-muted transition hover:bg-surface-2 hover:text-ink">
                      Cancel
                    </Dialog.Close>
                    <button
                      type="button"
                      onClick={submit}
                      disabled={!name.trim()}
                      className="rounded-md bg-teal-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Create {kind === 'folder' ? 'folder' : 'document'}
                    </button>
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