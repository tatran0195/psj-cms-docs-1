import { useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tabs from '@radix-ui/react-tabs';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  Bell,
  BookCopy,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Copy,
  Download,
  GitBranchPlus,
  GitCompareArrows,
  GitPullRequestArrow,
  Link2,
  Mail,
  MoveRight,
  PencilLine,
  RotateCcw,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Target,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import type { DocumentMeta } from '../../types';
import { cn } from '../../utils/cn';

export interface WorkspaceComment {
  author: string;
  body: string;
  heading?: string;
  createdAt: string;
}

export interface WorkspaceAuditEntry {
  label: string;
  time: string;
}

export interface WorkspaceDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  path: string;
  content: string;
  meta: DocumentMeta;
  allPaths: string[];
  branch: string;
  approvalState: 'Draft' | 'In Review' | 'Approved' | 'Rejected';
  syncState: 'Synced' | 'Pending Push' | 'Conflict';
  scheduledAt: string | null;
  comments: WorkspaceComment[];
  auditLog: WorkspaceAuditEntry[];
  onAddComment: (body: string) => void;
  onSetApproval: (state: WorkspaceDrawerProps['approvalState']) => void;
  onUpdateMeta: (meta: Partial<DocumentMeta>) => void;
  onDuplicate: () => void;
  onRename: (nextPath: string) => void;
  onMove: (nextPath: string) => void;
  onRollback: (version: string) => void;
  onSchedulePublish: (dateIso: string) => void;
  onExport: (kind: 'md' | 'html' | 'pdf' | 'zip') => void;
  onImportFile: (filename: string, content: string) => void;
  onSyncNow: () => void;
  onNotify: (channel: string) => void;
  onCompare: () => void;
  onOpenSearch: () => void;
  onOpenAssets: () => void;
}

const TERMINOLOGY_BLOCKLIST = ['utilize', 'click here', 'obviously'];

function wordCount(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

function getSentences(text: string) {
  return text.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
}

function computeQuality(content: string, paths: string[]) {
  const links = Array.from(content.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)).map((m) => m[1]);
  const images = Array.from(content.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)).map((m) => ({ alt: m[1], url: m[2] }));
  const headings = Array.from(content.matchAll(/^(#{1,4})\s+(.+)$/gm)).map((m) => ({ level: m[1].length, title: m[2] }));
  const brokenLinks = links.filter((link) => !link.startsWith('http') && !paths.some((p) => p.includes(link.replace(/^\.\//, ''))));
  const headingOrderIssue = headings.some((h, i) => i > 0 && h.level > headings[i - 1].level + 1);
  const emptyAltText = images.filter((img) => !img.alt.trim());
  const sentenceCount = Math.max(1, getSentences(content).length);
  const wCount = Math.max(1, wordCount(content));
  const averageSentenceLength = Math.round(wCount / sentenceCount);
  const readingLevel = Math.max(4, Math.min(18, Math.round(averageSentenceLength / 2)));
  const terminologyMatches = TERMINOLOGY_BLOCKLIST.filter((term) => content.toLowerCase().includes(term));

  return {
    wordCount: wCount,
    sentenceCount,
    averageSentenceLength,
    readingLevel,
    brokenLinks,
    headingOrderIssue,
    emptyAltText,
    images: images.length,
    terminologyMatches,
    linkCount: links.length,
  };
}

export default function WorkspaceDrawer({
  open,
  onOpenChange,
  path,
  content,
  meta,
  allPaths,
  branch,
  approvalState,
  syncState,
  scheduledAt,
  comments,
  auditLog,
  onAddComment,
  onSetApproval,
  onUpdateMeta,
  onDuplicate,
  onRename,
  onMove,
  onRollback,
  onSchedulePublish,
  onExport,
  onImportFile,
  onSyncNow,
  onNotify,
  onCompare,
  onOpenSearch,
  onOpenAssets,
}: WorkspaceDrawerProps) {
  const [commentDraft, setCommentDraft] = useState('');
  const [seoTitle, setSeoTitle] = useState(meta.title);
  const [seoDescription, setSeoDescription] = useState(meta.description);
  const [renameTarget, setRenameTarget] = useState(path.split('/').pop() ?? path);
  const [moveTarget, setMoveTarget] = useState(path.replace(/\/[^/]+$/, ''));
  const [scheduleDate, setScheduleDate] = useState('');
  const [lastAuditAt, setLastAuditAt] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const quality = useMemo(() => computeQuality(content, allPaths), [content, allPaths]);

  const triggerImport = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onImportFile(file.name, String(reader.result ?? ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const saveSeo = () => {
    onUpdateMeta({ title: seoTitle, description: seoDescription });
  };

  const addComment = () => {
    if (!commentDraft.trim()) return;
    onAddComment(commentDraft.trim());
    setCommentDraft('');
  };

  const handleRename = () => {
    if (!renameTarget.trim()) return;
    const next = path.replace(/[^/]+$/, renameTarget.trim().replace(/^\/+/, ''));
    onRename(next.endsWith('.md') ? next : `${next}.md`);
  };

  const handleMove = () => {
    if (!moveTarget.trim()) return;
    const file = path.split('/').pop() ?? 'document.md';
    const normalized = moveTarget.trim().replace(/\/$/, '');
    onMove(`${normalized}/${file}`);
  };

  const statusTone = {
    Draft: 'bg-slate-500/10 text-slate-500 border-slate-500/30',
    'In Review': 'bg-blue-500/10 text-blue-500 border-blue-500/30',
    Approved: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
    Rejected: 'bg-red-500/10 text-red-500 border-red-500/30',
  }[approvalState];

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
              <motion.aside
                className="fixed top-0 right-0 z-50 flex h-full w-[min(100vw,920px)] flex-col border-l border-edge bg-surface shadow-2xl"
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
                <div className="flex items-start justify-between border-b border-edge px-5 py-4">
                  <div>
                    <Dialog.Title className="flex items-center gap-2 text-base font-semibold text-ink">
                      <Wrench className="h-4.5 w-4.5 text-teal-500" strokeWidth={1.8} />
                      Docs Workspace
                    </Dialog.Title>
                    <p className="mt-1 max-w-2xl text-xs text-ink-muted">
                      Review, quality, SEO, export, rollback, and refactor controls for{' '}
                      <span className="font-mono text-teal-500">{path}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase', statusTone)}>
                      {approvalState}
                    </span>
                    <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase', syncState === 'Synced' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500' : syncState === 'Conflict' ? 'border-red-500/30 bg-red-500/10 text-red-500' : 'border-amber-500/30 bg-amber-500/10 text-amber-500')}>
                      {syncState}
                    </span>
                    <Dialog.Close aria-label="Close workspace" className="rounded-md p-1.5 text-ink-muted transition hover:bg-surface-2 hover:text-ink">
                      <X className="h-4.5 w-4.5" strokeWidth={2} />
                    </Dialog.Close>
                  </div>
                </div>

                <div className="border-b border-edge px-5 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={onOpenSearch}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-edge bg-surface px-3 text-xs font-medium text-ink-muted transition hover:border-teal-500/40 hover:text-ink"
                    >
                      <Search className="h-3.5 w-3.5" strokeWidth={2} />
                      Command Palette
                    </button>
                    <button
                      type="button"
                      onClick={onOpenAssets}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-edge bg-surface px-3 text-xs font-medium text-ink-muted transition hover:border-blue-500/40 hover:text-ink"
                    >
                      <BookCopy className="h-3.5 w-3.5" strokeWidth={2} />
                      Assets
                    </button>
                    <button
                      type="button"
                      onClick={triggerImport}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-edge bg-surface px-3 text-xs font-medium text-ink-muted transition hover:border-blue-500/40 hover:text-ink"
                    >
                      <Upload className="h-3.5 w-3.5" strokeWidth={2} />
                      Import
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".md,.markdown,.mdx,.txt"
                      className="hidden"
                      aria-label="Import markdown file"
                      onChange={handleFileChange}
                    />
                    <div className="ml-auto flex items-center gap-1.5 text-[11px] text-ink-muted">
                      <GitBranchPlus className="h-3.5 w-3.5 text-teal-500" strokeWidth={2} />
                      Branch <span className="font-mono text-ink">{branch}</span>
                    </div>
                  </div>
                </div>

                <Tabs.Root defaultValue="review" className="flex min-h-0 flex-1 flex-col">
                  <Tabs.List className="flex gap-1 border-b border-edge px-5 pt-3 text-[11px] font-medium text-ink-muted">
                    {[
                      { value: 'review', label: 'Review', icon: GitPullRequestArrow },
                      { value: 'quality', label: 'Quality', icon: ShieldAlert },
                      { value: 'release', label: 'Release', icon: GitCompareArrows },
                      { value: 'refactor', label: 'Refactor', icon: PencilLine },
                    ].map(({ value, label, icon: Icon }) => (
                      <Tabs.Trigger
                        key={value}
                        value={value}
                        className="inline-flex items-center gap-1.5 rounded-t-md border border-transparent px-3 py-2 data-[state=active]:border-edge data-[state=active]:border-b-surface data-[state=active]:bg-surface data-[state=active]:text-ink"
                      >
                        <Icon className="h-3.5 w-3.5" strokeWidth={2} />
                        {label}
                      </Tabs.Trigger>
                    ))}
                  </Tabs.List>

                  <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                    <Tabs.Content value="review" className="space-y-5 focus:outline-none">
                      <section className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold text-ink">Approval Workflow</h3>
                          <div className="flex items-center gap-2 text-[11px] text-ink-muted">
                            <Clock3 className="h-3.5 w-3.5" strokeWidth={2} />
                            updated just now
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {(['Draft', 'In Review', 'Approved', 'Rejected'] as const).map((state) => (
                            <button
                              key={state}
                              type="button"
                              onClick={() => onSetApproval(state)}
                              className={cn(
                                'rounded-full border px-3 py-1 text-xs font-medium transition',
                                approvalState === state
                                  ? 'border-teal-500/40 bg-teal-500/10 text-teal-500'
                                  : 'border-edge bg-surface-2 text-ink-muted hover:text-ink',
                              )}
                            >
                              {state}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => onSetApproval('Approved')}
                            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-500"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                            One-click Approve
                          </button>
                        </div>
                      </section>

                      <section className="space-y-3">
                        <h3 className="text-sm font-semibold text-ink">Comments</h3>
                        <div className="space-y-2 rounded-xl border border-edge bg-surface-2/60 p-3">
                          {comments.length === 0 ? (
                            <p className="py-5 text-center text-xs text-ink-muted">No comments yet.</p>
                          ) : (
                            comments.map((comment, index) => (
                              <div key={`${comment.author}-${index}`} className="rounded-lg border border-edge bg-surface px-3 py-2.5">
                                <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                                  <span className="font-medium text-ink">{comment.author}</span>
                                  <span>{comment.createdAt}</span>
                                </div>
                                <p className="mt-1 text-xs leading-5 text-ink">{comment.body}</p>
                                {comment.heading && (
                                  <p className="mt-1 inline-flex rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-medium text-blue-500">
                                    {comment.heading}
                                  </p>
                                )}
                              </div>
                            ))
                          )}
                        </div>

                        <div className="rounded-xl border border-edge bg-surface-2/60 p-3">
                          <label className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                            Add Comment
                          </label>
                          <textarea
                            value={commentDraft}
                            onChange={(e) => setCommentDraft(e.target.value)}
                            rows={3}
                            className="mt-2 w-full rounded-lg border border-edge bg-surface px-3 py-2 text-xs text-ink focus:border-teal-500/50 focus:outline-none"
                            placeholder="Leave feedback for QA, writers, or reviewers..."
                          />
                          <div className="mt-2 flex justify-end">
                            <button
                              type="button"
                              onClick={addComment}
                              className="inline-flex items-center gap-1.5 rounded-md bg-teal-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-600"
                            >
                              <Send className="h-3.5 w-3.5" strokeWidth={2} />
                              Add Comment
                            </button>
                          </div>
                        </div>
                      </section>
                    </Tabs.Content>

                    <Tabs.Content value="quality" className="space-y-5 focus:outline-none">
                      <section className="space-y-3">
                        <h3 className="text-sm font-semibold text-ink">Quality Checks</h3>
                        <div className="grid gap-3 md:grid-cols-2">
                          <div className="rounded-xl border border-edge bg-surface p-3">
                            <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">Readability</p>
                            <div className="mt-2 flex items-end justify-between gap-4">
                              <div>
                                <p className="text-2xl font-bold text-ink">Grade {quality.readingLevel}</p>
                                <p className="text-xs text-ink-muted">Avg. sentence length {quality.averageSentenceLength} words</p>
                              </div>
                              <Sparkles className="h-7 w-7 text-teal-500" strokeWidth={1.75} />
                            </div>
                          </div>
                          <div className="rounded-xl border border-edge bg-surface p-3">
                            <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">Word Count</p>
                            <p className="mt-2 text-2xl font-bold text-ink">{quality.wordCount.toLocaleString()}</p>
                            <p className="text-xs text-ink-muted">{quality.linkCount} links · {quality.images} images</p>
                          </div>
                        </div>

                        <div className="space-y-2 rounded-xl border border-edge bg-surface-2/60 p-3 text-xs text-ink-muted">
                          <div className="flex items-center justify-between gap-3">
                            <span>Broken internal links</span>
                            <span className={cn('font-semibold', quality.brokenLinks.length ? 'text-amber-500' : 'text-emerald-500')}>
                              {quality.brokenLinks.length}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <span>Heading order issues</span>
                            <span className={cn('font-semibold', quality.headingOrderIssue ? 'text-amber-500' : 'text-emerald-500')}>
                              {quality.headingOrderIssue ? 'Detected' : 'OK'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <span>Empty image alt text</span>
                            <span className={cn('font-semibold', quality.emptyAltText.length ? 'text-amber-500' : 'text-emerald-500')}>
                              {quality.emptyAltText.length}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <span>Terminology flags</span>
                            <span className={cn('font-semibold', quality.terminologyMatches.length ? 'text-amber-500' : 'text-emerald-500')}>
                              {quality.terminologyMatches.length}
                            </span>
                          </div>
                        </div>

                        <div className="rounded-xl border border-edge bg-surface-2/60 p-3">
                          <label className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                            SEO Metadata
                          </label>
                          <div className="mt-3 space-y-2">
                            <input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} className="w-full rounded-lg border border-edge bg-surface px-3 py-2 text-xs text-ink focus:border-blue-500/50 focus:outline-none" placeholder="Page title" />
                            <textarea value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} rows={3} className="w-full rounded-lg border border-edge bg-surface px-3 py-2 text-xs text-ink focus:border-blue-500/50 focus:outline-none" placeholder="Meta description" />
                            <div className="flex items-center justify-end gap-2">
                              <button type="button" onClick={saveSeo} className="inline-flex items-center gap-1.5 rounded-md bg-blue-500 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-600">
                                <PencilLine className="h-3.5 w-3.5" strokeWidth={2} />
                                Save SEO
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-xl border border-edge bg-surface-2/60 p-3">
                          <div className="flex items-center justify-between gap-3">
                            <label className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">Accessibility</label>
                            <button
                              type="button"
                              onClick={() => setLastAuditAt(new Date().toLocaleTimeString())}
                              className="rounded-full border border-edge bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink-muted transition hover:border-teal-500/40 hover:text-teal-500"
                            >
                              {lastAuditAt ? `Audited ${lastAuditAt}` : 'Run audit'}
                            </button>
                          </div>
                          <ul className="mt-3 space-y-2 text-xs text-ink-muted">
                            <li className={cn('flex items-center gap-2', !quality.headingOrderIssue ? 'text-emerald-500' : 'text-amber-500')}>
                              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} /> Heading order {quality.headingOrderIssue ? 'needs review' : 'passes'}
                            </li>
                            <li className={cn('flex items-center gap-2', !quality.emptyAltText.length ? 'text-emerald-500' : 'text-amber-500')}>
                              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} /> Image alt text {quality.emptyAltText.length ? 'missing on some assets' : 'complete'}
                            </li>
                            <li className="flex items-center gap-2 text-emerald-500">
                              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} /> Contrast inherits from design tokens
                            </li>
                          </ul>
                        </div>
                      </section>
                    </Tabs.Content>

                    <Tabs.Content value="release" className="space-y-5 focus:outline-none">
                      <section className="space-y-3">
                        <h3 className="text-sm font-semibold text-ink">Release Controls</h3>
                        <div className="grid gap-3 md:grid-cols-2">
                          <div className="rounded-xl border border-edge bg-surface p-3">
                            <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">Schedule Publish</p>
                            <input value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} type="datetime-local" className="mt-2 w-full rounded-lg border border-edge bg-surface-2 px-3 py-2 text-xs text-ink focus:border-teal-500/50 focus:outline-none" />
                            <button type="button" onClick={() => onSchedulePublish(scheduleDate)} disabled={!scheduleDate} className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-teal-500 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-40">
                              <Clock3 className="h-3.5 w-3.5" strokeWidth={2} /> Schedule
                            </button>
                            {scheduledAt && (
                              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold text-teal-500">
                                <Clock3 className="h-3 w-3" strokeWidth={2} />
                                Scheduled: {new Date(scheduledAt).toLocaleString()}
                              </p>
                            )}
                          </div>
                          <div className="rounded-xl border border-edge bg-surface p-3">
                            <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">GitHub Sync</p>
                            <p className={cn('mt-2 text-sm font-semibold', syncState === 'Synced' ? 'text-emerald-500' : syncState === 'Conflict' ? 'text-red-500' : 'text-amber-500')}>{syncState}</p>
                            <p className="text-xs text-ink-muted">Background push is simulated as an async worker queue.</p>
                            <button
                              type="button"
                              onClick={onSyncNow}
                              disabled={syncState === 'Synced'}
                              className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-edge bg-surface-2 px-3 py-2 text-xs font-medium text-ink-muted transition hover:border-teal-500/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} /> Sync Now
                            </button>
                          </div>
                        </div>

                        <div className="rounded-xl border border-edge bg-surface-2/60 p-3">
                          <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">Export / Import</p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {([
                              ['md', 'Markdown'],
                              ['html', 'HTML'],
                              ['pdf', 'PDF'],
                              ['zip', 'Archive'],
                            ] as const).map(([kind, label]) => (
                              <button key={kind} type="button" onClick={() => onExport(kind)} className="inline-flex items-center gap-1.5 rounded-md border border-edge bg-surface px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink">
                                <Download className="h-3.5 w-3.5" strokeWidth={2} /> {label}
                              </button>
                            ))}
                            <button type="button" onClick={triggerImport} className="inline-flex items-center gap-1.5 rounded-md border border-edge bg-surface px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink">
                              <Upload className="h-3.5 w-3.5" strokeWidth={2} /> Import
                            </button>
                          </div>
                        </div>

                        <div className="grid gap-3 md:grid-cols-2">
                          <div className="rounded-xl border border-edge bg-surface-2/60 p-3">
                            <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">Rollback</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {['v2.1.0', 'v2.0.0', 'main@HEAD'].map((version) => (
                                <button key={version} type="button" onClick={() => onRollback(version)} className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-surface px-3 py-1.5 text-xs font-medium text-ink-muted">
                                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
                                  {version}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="rounded-xl border border-edge bg-surface-2/60 p-3">
                            <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">Notifications</p>
                            <div className="mt-3 flex flex-wrap gap-2 text-xs">
                              {[
                                { label: 'Slack', icon: Bell },
                                { label: 'Email', icon: Mail },
                                { label: 'Webhook', icon: Send },
                              ].map(({ label, icon: Icon }) => (
                                <button key={label} type="button" onClick={() => onNotify(label)} className="inline-flex items-center gap-1.5 rounded-md border border-edge bg-surface px-3 py-2 text-ink-muted transition hover:border-teal-500/40 hover:text-ink">
                                  <Icon className="h-3.5 w-3.5" strokeWidth={2} /> {label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="rounded-xl border border-edge bg-surface-2/60 p-3">
                          <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">Audit Log</p>
                          <div className="mt-3 space-y-2">
                            {auditLog.map((item, index) => (
                              <div key={`${item.label}-${index}`} className="flex items-start gap-3 rounded-lg border border-edge bg-surface px-3 py-2 text-xs">
                                <ChevronRight className="mt-0.5 h-3.5 w-3.5 text-teal-500" strokeWidth={2} />
                                <div>
                                  <p className="text-ink">{item.label}</p>
                                  <p className="text-[10px] text-ink-muted">{item.time}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </section>
                    </Tabs.Content>

                    <Tabs.Content value="refactor" className="space-y-5 focus:outline-none">
                      <section className="space-y-3">
                        <h3 className="text-sm font-semibold text-ink">File Operations</h3>
                        <div className="grid gap-3 md:grid-cols-3">
                          <button type="button" onClick={onDuplicate} className="rounded-xl border border-edge bg-surface p-4 text-left hover:border-teal-500/40">
                            <Copy className="h-4.5 w-4.5 text-teal-500" strokeWidth={2} />
                            <p className="mt-2 text-sm font-semibold text-ink">Duplicate</p>
                            <p className="mt-1 text-xs text-ink-muted">Create a branch-safe copy with the same content.</p>
                          </button>
                          <div className="rounded-xl border border-edge bg-surface p-4">
                            <PencilLine className="h-4.5 w-4.5 text-blue-500" strokeWidth={2} />
                            <p className="mt-2 text-sm font-semibold text-ink">Rename</p>
                            <input value={renameTarget} onChange={(e) => setRenameTarget(e.target.value)} className="mt-2 w-full rounded-lg border border-edge bg-surface-2 px-3 py-2 text-xs text-ink" />
                            <button type="button" onClick={handleRename} className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-blue-500 px-3 py-2 text-xs font-semibold text-white">Apply</button>
                          </div>
                          <div className="rounded-xl border border-edge bg-surface p-4">
                            <MoveRight className="h-4.5 w-4.5 text-amber-500" strokeWidth={2} />
                            <p className="mt-2 text-sm font-semibold text-ink">Move</p>
                            <input value={moveTarget} onChange={(e) => setMoveTarget(e.target.value)} className="mt-2 w-full rounded-lg border border-edge bg-surface-2 px-3 py-2 text-xs text-ink" />
                            <button type="button" onClick={handleMove} className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-2 text-xs font-semibold text-white">Move</button>
                          </div>
                        </div>

                        <div className="rounded-xl border border-edge bg-surface-2/60 p-3">
                          <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">Quick References</p>
                          <div className="mt-3 flex flex-wrap gap-2 text-xs">
                            <button type="button" onClick={onOpenSearch} className="inline-flex items-center gap-1.5 rounded-md border border-edge bg-surface px-3 py-2 text-ink-muted hover:text-ink">
                              <Link2 className="h-3.5 w-3.5" strokeWidth={2} /> Link Picker
                            </button>
                            <button type="button" onClick={onOpenAssets} className="inline-flex items-center gap-1.5 rounded-md border border-edge bg-surface px-3 py-2 text-ink-muted hover:text-ink">
                              <Target className="h-3.5 w-3.5" strokeWidth={2} /> Asset Picker
                            </button>
                            <button type="button" onClick={onCompare} className="inline-flex items-center gap-1.5 rounded-md border border-edge bg-surface px-3 py-2 text-ink-muted transition hover:border-blue-500/40 hover:text-ink">
                              <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={2} /> Compare
                            </button>
                          </div>
                        </div>
                      </section>
                    </Tabs.Content>
                  </div>
                </Tabs.Root>
              </motion.aside>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}