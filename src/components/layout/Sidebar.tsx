import { useMemo, useRef, useState } from 'react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronRight,
  Copy,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  Palette,
  Search,
  Trash2,
} from 'lucide-react';
import type { Locale, TreeNode } from '../../types';
import { cn } from '../../utils/cn';
import { DOC_META, prettify } from '../../data/mock';
import {
  FOLDER_ICON_CHOICES,
  getFolderIconName,
} from '../../lib/folder-icons';
import { getSection } from '../../lib/nav';
import UnifiedCreateDialog from './UnifiedCreateDialog';
import FolderIconDialog from './FolderIconDialog';

interface SidebarProps {
  tree: TreeNode;
  activeSection: string | null;
  activePath: string;
  locale: Locale;
  readOnly?: boolean;
  onSelect: (path: string) => void;
  onCreateFile: (path: string, initialContent: string) => void;
  onCreateFolder: (path: string, isRoot: boolean) => void;
  onDeleteFile: (path: string) => void;
  onSectionChange: (section: string) => void;
}

const IMAGE_RE = /\.(png|svg|jpe?g|gif|webp)$/i;

function sortNodes(children: { [key: string]: TreeNode } | undefined): TreeNode[] {
  if (!children) return [];
  return Object.values(children)
    .filter((n) => n.name !== '.gitkeep' && !IMAGE_RE.test(n.name))
    .sort((a, b) => {
      if (a.isFile !== b.isFile) return a.isFile ? 1 : -1;
      return a.name.localeCompare(b.name);
    });
}

function collectFiles(node: TreeNode): TreeNode[] {
  const files: TreeNode[] = [];
  for (const child of Object.values(node.children ?? {})) {
    if (child.name === '.gitkeep' || IMAGE_RE.test(child.name)) continue;
    if (child.isFile) files.push(child);
    else files.push(...collectFiles(child));
  }
  return files;
}

function titleFor(node: TreeNode): string {
  return DOC_META[node.path]?.title ?? prettify(node.name);
}

function NodeRow({ node, depth, activePath, readOnly, onSelect, onNewItem, onDelete, onIcon }: any) {
  const [open, setOpen] = useState<boolean>(!node.isFile && (activePath.startsWith(node.path + '/') || activePath === node.path));
  const [copied, setCopied] = useState(false);
  const [hovered, setHovered] = useState(false);
  const isFile = node.isFile;
  const isActive = activePath === node.path;
  const isAncestor = !isFile && activePath.startsWith(node.path + '/');
  const children = isFile ? [] : sortNodes(node.children);
  const paddingLeft = 8 + depth * 8;
  const FolderIcon = !isFile ? FOLDER_ICON_CHOICES[getFolderIconName(node.path)] ?? Folder : FileText;

  const copyPath = async () => {
    try { await navigator.clipboard.writeText(node.path); } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="relative px-1">
      <div
        className="relative min-w-0 rounded-md"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocusCapture={() => setHovered(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHovered(false);
        }}
      >
        <button
          type="button"
          onClick={() => (isFile ? onSelect(node.path) : setOpen((v) => !v))}
          style={{ paddingLeft }}
          className={cn(
            'relative flex min-w-0 w-full items-center gap-1.5 rounded-md py-1.5 pr-[86px] text-left text-[13px] transition-colors',
            isActive
              ? 'bg-teal-500/10 font-medium text-teal-600 dark:text-teal-400 font-semibold'
              : 'text-ink-muted hover:bg-surface-2 hover:text-ink',
          )}
          aria-current={isActive ? 'page' : undefined}
        >
          {isActive && <span className="absolute left-0 top-1 bottom-1 w-0.5 rounded-full bg-teal-500 shadow-[0_0_8px_rgba(20,184,166,0.5)]" />}
          {isFile ? (
            <FileText className={cn('h-3.5 w-3.5 shrink-0', isActive ? 'text-teal-500' : 'text-ink-muted/65')} strokeWidth={1.75} />
          ) : open && getFolderIconName(node.path) === 'folder' ? (
            <FolderOpen className="h-3.5 w-3.5 shrink-0 text-blue-500" strokeWidth={1.75} />
          ) : (
            <FolderIcon className={cn('h-3.5 w-3.5 shrink-0', isAncestor ? 'text-blue-500' : 'text-ink-muted/65')} strokeWidth={1.75} />
          )}
          <span className="min-w-0 flex-1 truncate">{titleFor(node)}</span>
        </button>

        {!isFile && !hovered && (
          <ChevronRight
            className={cn('pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted/60 transition-transform', open && 'rotate-90')}
            strokeWidth={2.2}
          />
        )}

        {hovered && (
          <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center justify-end">
            <div className="pointer-events-auto flex items-center gap-0.5 rounded-md bg-surface/90 px-0.5 py-0.5 shadow-sm backdrop-blur-sm ring-1 ring-edge/60">
              <Tooltip.Root>
                <Tooltip.Trigger asChild>
                  <button className="rounded p-1 text-ink-muted hover:bg-blue-500/10 hover:text-blue-500" onClick={copyPath} aria-label="Copy path">
                    {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  </button>
                </Tooltip.Trigger>
                <Tooltip.Portal><Tooltip.Content side="top" className="z-50 rounded border border-edge bg-surface px-1.5 py-0.5 text-[10px] text-ink shadow-lg">{copied ? 'Copied' : 'Copy path'}</Tooltip.Content></Tooltip.Portal>
              </Tooltip.Root>
              {!readOnly && !isFile && (
                <button className="rounded p-1 text-ink-muted hover:bg-teal-500/10 hover:text-teal-500" onClick={() => onNewItem(node.path)} aria-label="Create node">
                  <FilePlus2 className="h-3 w-3" />
                </button>
              )}
              {!readOnly && !isFile && (
                <button className="rounded p-1 text-ink-muted hover:bg-purple-500/10 hover:text-purple-500" onClick={() => onIcon(node.path)} aria-label="Change folder icon">
                  <Palette className="h-3 w-3" />
                </button>
              )}
              {!readOnly && (
                <button className="rounded p-1 text-ink-muted hover:bg-red-500/10 hover:text-red-500" onClick={() => onDelete(node.path)} aria-label="Delete">
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <AnimatePresence initial={false}>
        {open && !isFile && children.length > 0 && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.16 }} className="overflow-hidden">
            {children.map((child) => (
              <NodeRow key={child.path} node={child} depth={depth + 1} activePath={activePath} readOnly={readOnly} onSelect={onSelect} onNewItem={onNewItem} onDelete={onDelete} onIcon={onIcon} />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Sidebar({ tree, activeSection, activePath, locale, readOnly = false, onSelect, onCreateFile, onCreateFolder, onDeleteFile, onSectionChange }: SidebarProps) {
  void locale;
  const [filter, setFilter] = useState('');
  const [createParent, setCreateParent] = useState<string | null>(null);
  const [iconPath, setIconPath] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const section = activeSection ? getSection(activeSection) : undefined;
  const sectionRoot = useMemo(() => (activeSection ? tree.children?.[activeSection] ?? tree : tree), [tree, activeSection]);
  const allNodes = useMemo(() => sortNodes(sectionRoot.children), [sectionRoot]);
  const nodes = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return allNodes;
    return collectFiles(sectionRoot).filter((f) => titleFor(f).toLowerCase().includes(q) || f.path.toLowerCase().includes(q));
  }, [allNodes, filter, sectionRoot]);

  return (
    <nav className="flex h-full flex-col bg-surface border-r border-edge">
      <div className="border-b border-edge px-3 py-3 bg-surface-2/30">
        {section ? (
          <div className="mb-2.5 flex items-center gap-2">
            <FolderOpen className="h-4 w-4 shrink-0 text-blue-500" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-ink">{section.title}</p>
            </div>
          </div>
        ) : (
          <div className="mb-2.5">
            <p className="text-xs font-bold text-ink">Documentation</p>
          </div>
        )}
        <div className="relative">
          <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" strokeWidth={2} />
          <input ref={inputRef} value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter…" className="h-7 w-full rounded-md border border-edge bg-surface pr-2 pl-7 text-xs text-ink outline-none focus:border-teal-500/50" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-1 py-1.5">
        {!activeSection && sortNodes(tree.children).filter((n) => !n.isFile).map((root) => (
          <button key={root.path} onClick={() => onSectionChange(root.name)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-ink-muted transition hover:bg-surface-2 hover:text-ink">
            <Folder className="h-3.5 w-3.5 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{prettify(root.name)}</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-muted/60" />
          </button>
        ))}

        {activeSection && nodes.map((node) => (
          <NodeRow
            key={node.path}
            node={node}
            depth={0}
            activePath={activePath}
            readOnly={readOnly}
            onSelect={onSelect}
            onNewItem={setCreateParent}
            onDelete={onDeleteFile}
            onIcon={setIconPath}
          />
        ))}
      </div>

      <UnifiedCreateDialog parentPath={createParent ?? ''} open={createParent !== null} onOpenChange={(o) => !o && setCreateParent(null)} onCreateFile={onCreateFile} onCreateFolder={onCreateFolder} />
      <FolderIconDialog path={iconPath} onOpenChange={(o) => !o && setIconPath(null)} />
    </nav>
  );
}
