import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Outlet,
  useLocation,
  useMatches,
  useNavigate,
  useRouteLoaderData,
} from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tooltip from '@radix-ui/react-tooltip';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, X } from 'lucide-react';
import type { Branch, DocumentMeta, Environment, Locale } from '../../types';
import { BRANCHES, CURRENT_USER, DEFAULT_DOC_PATH, DOC_META, FLAT_PATHS, INITIAL_DOC_CONTENT, buildTree, getLocalizedContent } from '../../data/mock';
import { api, ApiError } from '../../lib/api';
import { getSection } from '../../lib/nav';
import type { DocumentDto } from '../../server/services';
import type { AuditRow, CommentRow } from '../../server/db';
import Topbar from './Topbar';
import Sidebar from './Sidebar';
import SearchModal from '../advanced/SearchModal';
import AssetsManagerModal from '../advanced/AssetsManagerModal';
import DiffViewer from '../advanced/DiffViewer';
import WorkspaceDrawer, { type WorkspaceAuditEntry, type WorkspaceComment } from '../advanced/WorkspaceDrawer';

/* ---------- route data contracts (framework mode) ---------- */
interface RootLoaderData {
  docs: DocumentDto[];
  audit: AuditRow[];
}
interface DocLoaderData {
  slug: string;
  document: DocumentDto | null;
  content: string | null;
  comments: CommentRow[];
}

/* ---------- outlet context consumed by child routes ---------- */
export interface ShellContext {
  activePath: string;
  activeBranch: string;
  locale: Locale;
  environment: Environment;
  readOnly: boolean;
  currentMeta: DocumentMeta;
  currentContent: string;
  paths: string[];
  baseRevisionId: string | null;
  gotoDoc: (path: string) => void;
  gotoEdit: (path: string) => void;
  handleSelect: (path: string) => void;
  applyLocalSave: (content: string, message: string) => void;
  notify: (message: string) => void;
}

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  /* useLoaderData() reads the current matched route's data.
     useRouteLoaderData('root') reads the root loader specifically — 
     necessary because child route components (DocRoute) also call
     useLoaderData() for their own doc loader, not the root loader. */
  const matches = useMatches();
  const rawRootData =
    (useRouteLoaderData('root') as RootLoaderData | undefined) ??
    (matches.find((m) => m.id === 'root' || m.id === 'routes/root')?.data as RootLoaderData | undefined);
  const rootData: RootLoaderData = rawRootData ?? { docs: [], audit: [] };

  /* URL is the source of truth for the active document + mode + locale + version.
     Pattern: /{mode}/{locale}/{version}/{...slug}
     Examples:
       /docs/en/main/guides/getting-started/setup.md
       /edit/ja/v2.0.0/api-reference/http/loaders.md
       /docs/en/main/guides  (fallback to default doc)
       /                     (fallback to default everything)
  */
  const urlParts = useMemo(() => {
    const pathname = location.pathname;
    // Match: /(docs|edit)/(locale)/(version)/(slug...)
    const match = /^\/(docs|edit)\/([a-z]{2})\/([^/]+)\/(.+)$/.exec(pathname);
    if (match) {
      return {
        mode: match[1] as 'docs' | 'edit',
        locale: match[2] as Locale,
        version: match[3],
        slug: decodeURIComponent(match[4]),
      };
    }
    // Fallback: /(docs|edit)/(slug...) — legacy URLs without locale/version
    const legacy = /^\/(docs|edit)\/(.+)$/.exec(pathname);
    if (legacy) {
      return {
        mode: legacy[1] as 'docs' | 'edit',
        locale: 'en' as Locale,
        version: 'main',
        slug: decodeURIComponent(legacy[2]),
      };
    }
    return { mode: 'docs' as const, locale: 'en' as Locale, version: 'main', slug: DEFAULT_DOC_PATH };
  }, [location.pathname]);

  const isEdit = urlParts.mode === 'edit';
  const activePath = urlParts.slug || DEFAULT_DOC_PATH;

  const [isDark, setIsDark] = useState(true);
  const [environment, setEnvironment] = useState<Environment>('local-dev');
  const [branches, setBranches] = useState<Branch[]>(BRANCHES);
  const [activeBranch, setActiveBranch] = useState(urlParts.version);
  const [locale, setLocale] = useState<Locale>(urlParts.locale);
  const [activeSection, setActiveSection] = useState<string | null>(activePath.split('/')[0] || null);
  const activeSectionFromPath = useMemo(() => activePath.split('/')[0] || null, [activePath]);

  /** Build a URL with locale + version baked in. */
  const buildUrl = useCallback(
    (mode: 'docs' | 'edit', slug: string, loc?: Locale, ver?: string) =>
      `/${mode}/${loc ?? locale}/${ver ?? activeBranch}/${slug}`,
    [locale, activeBranch],
  );

  const gotoDoc = useCallback((p: string) => navigate(buildUrl('docs', p)), [navigate, buildUrl]);
  const gotoEdit = useCallback((p: string) => navigate(buildUrl('edit', p)), [navigate, buildUrl]);

  /* Keep state synchronized with the URL so browser back/forward and
     pasted links update locale/version/section correctly. */
  useEffect(() => {
    setLocale(urlParts.locale);
    setActiveBranch(urlParts.version);
    setActiveSection(activeSectionFromPath);
  }, [urlParts.locale, urlParts.version, activeSectionFromPath]);

  /** Topbar category click → navigate to the first page of that section
     while preserving locale and version. */
  const handleSectionChange = useCallback(
    (sectionFolder: string) => {
      const section = getSection(sectionFolder);
      setActiveSection(sectionFolder);
      const target = section?.pages[0]?.slug ?? DEFAULT_DOC_PATH;
      navigate(buildUrl(isEdit ? 'edit' : 'docs', target, locale, activeBranch));
    },
    [activeBranch, buildUrl, isEdit, locale, navigate],
  );
  const [paths, setPaths] = useState<string[]>(() => {
    if (rootData.docs.length === 0) return FLAT_PATHS;
    const slugs = rootData.docs.filter((d) => d.kind === 'file').map((d) => d.slug);
    const keeps = rootData.docs.filter((d) => d.kind === 'folder').map((d) => `${d.slug}/.gitkeep`);
    return [...slugs, ...keeps];
  });
  const [docContents, setDocContents] = useState<Record<string, string>>(INITIAL_DOC_CONTENT);
  const [docOverrides, setDocOverrides] = useState<Record<string, Partial<DocumentMeta>>>({});
  const [commentsByPath, setCommentsByPath] = useState<Record<string, WorkspaceComment[]>>({
    [DEFAULT_DOC_PATH]: [
      { author: 'qa-minh.tran', body: 'The installation steps are clear. Please add an import note for offline releases.', heading: 'Installation', createdAt: '2026-02-14 10:12' },
      { author: 'writer-yuki', body: 'Consider calling out the WAL requirement earlier in the intro.', heading: 'Prerequisites', createdAt: '2026-02-14 10:25' },
    ],
  });
  const [approvalByPath, setApprovalByPath] = useState<Record<string, 'Draft' | 'In Review' | 'Approved' | 'Rejected'>>({
    [DEFAULT_DOC_PATH]: 'Draft',
  });
  const [syncState, setSyncState] = useState<'Synced' | 'Pending Push' | 'Conflict'>('Synced');
  const [auditLog, setAuditLog] = useState<WorkspaceAuditEntry[]>([
    { label: 'Seeded docs index loaded from cms.db', time: '2026-02-14 09:31' },
    { label: 'Draft branch main mounted', time: '2026-02-14 09:32' },
  ]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [assetsOpen, setAssetsOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(280);
  const isResizing = useRef(false);

  const handleMouseMove = useCallback((mouseMoveEvent: MouseEvent) => {
    if (isResizing.current) {
      const newWidth = mouseMoveEvent.clientX;
      if (newWidth > 180 && newWidth < 600) {
        setSidebarWidth(newWidth);
      }
    }
  }, []);

  const stopResizing = useCallback(() => {
    isResizing.current = false;
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', stopResizing);
    document.body.style.cursor = 'default';
    document.body.style.userSelect = 'auto';
  }, [handleMouseMove]);

  const startResizing = useCallback((_e: React.MouseEvent) => {
    isResizing.current = true;
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', stopResizing);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, [handleMouseMove, stopResizing]);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [diffOpen, setDiffOpen] = useState(false);
  const [scheduledAt, setScheduledAt] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const readOnly = (environment as Environment) === 'offline-release';
  const tree = useMemo(() => buildTree(paths), [paths]);
  const currentMeta = useMemo<DocumentMeta>(() => {
    const base = DOC_META[activePath] ?? {
      title: activePath.split('/').pop() ?? 'Untitled',
      description: 'Documentation page',
      author: CURRENT_USER.username,
      updated_at: new Date().toISOString(),
      reading_time: '4 min read',
      word_count: 0,
      version: activeBranch,
      locale,
    };
    return { ...base, ...(docOverrides[activePath] ?? {}) };
  }, [activePath, activeBranch, docOverrides, locale]);

  /** Content key includes locale so each locale has its own draft buffer. */
  const contentKey = `${locale}:${activePath}`;
  const currentContent = useMemo(() => {
    return docContents[contentKey] ?? getLocalizedContent(locale, activePath);
  }, [contentKey, docContents, locale, activePath]);

  /** When locale or branch changes, navigate to the same doc under the new locale/version URL. */
  const handleLocaleChange = useCallback(
    (newLocale: Locale) => {
      setLocale(newLocale);
      navigate(buildUrl(isEdit ? 'edit' : 'docs', activePath, newLocale, activeBranch));
      setToast(`Switched to ${newLocale === 'en' ? 'English' : '日本語'}`);
    },
    [navigate, buildUrl, isEdit, activePath, activeBranch],
  );

  const handleBranchChange = useCallback(
    (newBranch: string) => {
      setActiveBranch(newBranch);
      navigate(buildUrl(isEdit ? 'edit' : 'docs', activePath, locale, newBranch));
    },
    [navigate, buildUrl, isEdit, activePath, locale],
  );

  /* ---------- backend integration (framework-mode loaders) ---------- */
  const [revisionByPath, setRevisionByPath] = useState<Record<string, string | null>>(() =>
    Object.fromEntries(rootData.docs.map((d) => [d.slug, d.currentRevisionId])),
  );

  /* Hydrate audit + approval state from the root loader (ran before render). */
  useEffect(() => {
    if (rootData.docs.length > 0) {
      setApprovalByPath((prev) => ({
        ...prev,
        ...Object.fromEntries(rootData.docs.map((d) => [d.slug, d.status])),
      }));
    }
    if (rootData.audit.length > 0) {
      setAuditLog(
        rootData.audit.map((a) => ({
          label: `${a.action} · ${a.detail}`.slice(0, 90),
          time: new Date(a.createdAt).toLocaleString(),
        })),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Fire an API call behind an optimistic UI update; roll back + toast on failure. */
  const guard = useCallback((op: Promise<unknown>, rollback?: () => void) => {
    op.catch((err) => {
      rollback?.();
      setToast(err instanceof ApiError ? `${err.code}: ${err.message}` : 'Operation failed');
    });
  }, []);

  /* Sync caches from the child route loader (docs/* or edit/*) — the
     framework-mode replacement for the old per-navigation fetch effect. */
  /* The plugin generates IDs from filenames:
       routes/docs.$.tsx  → "routes/docs.$"
       routes/edit.$.tsx  → "routes/edit.$"
     Fallback to legacy IDs used by the custom router. */
  const docMatch = matches.find(
    (m) =>
      m.id === 'routes/docs.$' ||
      m.id === 'routes/edit.$' ||
      m.id === 'docs.$' ||
      m.id === 'edit.$',
  );
  const docData = (docMatch?.data ?? null) as DocLoaderData | null;

  useEffect(() => {
    if (!docData?.document || docData.content == null) return;
    const slug = docData.slug;
    const localized = locale === 'en' ? docData.content! : getLocalizedContent(locale, slug) || docData.content!;
    setDocContents((prev) => ({
      ...prev,
      [`${locale}:${slug}`]: localized,
    }));
    setRevisionByPath((prev) => ({ ...prev, [slug]: docData.document!.currentRevisionId }));
    setApprovalByPath((prev) => ({ ...prev, [slug]: docData.document!.status }));
    setCommentsByPath((prev) => ({
      ...prev,
      [`${locale}:${slug}`]: docData.comments.map((cm) => ({
        author: cm.authorId,
        body: cm.body,
        heading: cm.heading ?? undefined,
        createdAt: new Date(cm.createdAt).toLocaleString(),
      })),
    }));
  }, [docData, locale]);

  /* Offline release mode is read-only — force back to the view route. */
  useEffect(() => {
    if (environment === 'offline-release' && isEdit) {
      navigate(`/docs/${activePath}`, { replace: true });
    }
  }, [environment, isEdit, activePath, navigate]);

  /* Theme class sync */
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  /* Global ⌘K / Ctrl+K shortcut */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  /* Auto-dismiss toast */
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const handleCreateFolder = useCallback(
    (path: string, _isRoot: boolean) => {
      const folderPath = path + '/.gitkeep';
      setPaths((prev) => (prev.some((p) => p.startsWith(path + '/')) ? prev : [...prev, folderPath]));
      setAuditLog((prev) => [{ label: `Created folder ${path}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
      setToast(`Created folder ${path}`);
      setSyncState('Pending Push');
    },
    [],
  );

  const handleCreateFile = useCallback(
    (path: string, initialContent: string) => {
      // If path ends with .gitkeep, it's a folder placeholder
      if (path.endsWith('.gitkeep')) {
        const folderPath = path.replace(/\/.gitkeep$/, '');
        setPaths((prev) => {
          if (prev.some(p => p.startsWith(folderPath + '/'))) return prev;
          return [...prev, path];
        });
        setSyncState('Pending Push');
        setAuditLog((prev) => [{ label: `Created folder ${folderPath}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
        setToast(`Created folder in draft branch`);
        guard(
          api.createDocument({ slug: folderPath, kind: 'folder' }),
          () => setPaths((prev) => prev.filter((p) => p !== path)),
        );
        return;
      }
      setPaths((prev) => (prev.includes(path) ? prev : [...prev, path]));
      if (initialContent) {
        setDocContents((prev) => ({ ...prev, [`${locale}:${path}`]: initialContent }));
      }
      gotoEdit(path);
      setSyncState('Pending Push');
      setAuditLog((prev) => [{ label: `Created file ${path}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
      setToast(`Created ${locale}/${path} with selected template`);
      guard(
        api
          .createDocument({ slug: path, kind: 'file', content: initialContent })
          .then((doc) => setRevisionByPath((prev) => ({ ...prev, [path]: doc.currentRevisionId }))),
        () => setPaths((prev) => prev.filter((p) => p !== path)),
      );
    },
    [locale, guard],
  );

  const handleDeleteFile = useCallback(
    (path: string) => {
      const prevPaths = paths;
      setPaths((prev) => prev.filter((p) => p !== path));
      gotoDoc(activePath === path ? DEFAULT_DOC_PATH : activePath);
      setSyncState('Pending Push');
      setAuditLog((prev) => [{ label: `Deleted ${path}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
      setToast(`Tombstoned ${path} — recoverable until next GC`);
      guard(api.deleteDocument(path), () => setPaths(prevPaths));
    },
    [paths, guard],
  );

  const relocateDocument = useCallback(
    (fromPath: string, toPath: string) => {
      setPaths((prev) => prev.map((p) => (p === fromPath ? toPath : p)));
      setDocContents((prev) => {
        const next = { ...prev };
        if (next[fromPath] !== undefined) {
          next[toPath] = next[fromPath];
          delete next[fromPath];
        }
        return next;
      });
      setDocOverrides((prev) => {
        const next = { ...prev };
        if (next[fromPath]) {
          next[toPath] = next[fromPath];
          delete next[fromPath];
        }
        return next;
      });
      setCommentsByPath((prev) => {
        const next = { ...prev };
        if (next[fromPath]) {
          next[toPath] = next[fromPath];
          delete next[fromPath];
        }
        return next;
      });
      setApprovalByPath((prev) => {
        const next = { ...prev };
        if (next[fromPath]) {
          next[toPath] = next[fromPath];
          delete next[fromPath];
        }
        return next;
      });
      gotoEdit(toPath);
      setSyncState('Pending Push');
      setAuditLog((prev) => [{ label: `Relocated ${fromPath} -> ${toPath}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
      setToast(`Moved ${fromPath} -> ${toPath}`);
      guard(api.moveDocument(fromPath, toPath));
    },
    [guard, gotoEdit],
  );

  const handleDuplicate = useCallback(() => {
    const base = activePath.replace(/\.mdx?$/i, '');
    let candidate = `${base}-copy.md`;
    let i = 2;
    while (paths.includes(candidate)) {
      candidate = `${base}-copy-${i}.md`;
      i += 1;
    }
    setPaths((prev) => [...prev, candidate]);
    setDocContents((prev) => ({ ...prev, [`${locale}:${candidate}`]: docContents[contentKey] ?? currentContent ?? '' }));
    setDocOverrides((prev) => ({ ...prev, [candidate]: { ...(docOverrides[activePath] ?? {}) } }));
    setCommentsByPath((prev) => ({ ...prev, [`${locale}:${candidate}`]: prev[contentKey] ?? [] }));
    setApprovalByPath((prev) => ({ ...prev, [candidate]: prev[activePath] ?? 'Draft' }));
    gotoEdit(candidate);
    setSyncState('Pending Push');
    setAuditLog((prev) => [{ label: `Duplicated ${activePath} -> ${candidate}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
    setToast(`Duplicated to ${candidate}`);
    guard(api.copyDocument(activePath, candidate), () => setPaths((prev) => prev.filter((p) => p !== candidate)));
  }, [activePath, docContents, docOverrides, paths, guard, gotoEdit, locale, contentKey, currentContent]);

  const handleRename = useCallback((nextPath: string) => {
    relocateDocument(activePath, nextPath);
  }, [activePath, relocateDocument]);

  const handleMove = useCallback((nextPath: string) => {
    relocateDocument(activePath, nextPath);
  }, [activePath, relocateDocument]);

  const handleAddComment = useCallback((body: string) => {
    setCommentsByPath((prev) => ({
      ...prev,
      [contentKey]: [
        ...(prev[contentKey] ?? []),
        { author: CURRENT_USER.username, body, createdAt: new Date().toLocaleString(), heading: 'Current section' },
      ],
    }));
    setSyncState('Pending Push');
    setAuditLog((prev) => [{ label: `Added comment on ${activePath}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
    setToast('Comment added');
    guard(api.addComment(activePath, body, 'Current section'));
  }, [activePath, guard]);

  const handleSetApproval = useCallback((state: 'Draft' | 'In Review' | 'Approved' | 'Rejected') => {
    const previous = approvalByPath[activePath] ?? 'Draft';
    setApprovalByPath((prev) => ({ ...prev, [activePath]: state }));
    setSyncState('Pending Push');
    setAuditLog((prev) => [{ label: `Approval set to ${state} for ${activePath}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
    setToast(`Approval state: ${state}`);
    guard(
      api.patchDocument(activePath, { status: state }),
      () => setApprovalByPath((prev) => ({ ...prev, [activePath]: previous })),
    );
  }, [activePath, approvalByPath, guard]);

  const handleUpdateMeta = useCallback((partial: Partial<DocumentMeta>) => {
    setDocOverrides((prev) => ({
      ...prev,
      [activePath]: { ...(prev[activePath] ?? {}), ...partial },
    }));
    setSyncState('Pending Push');
    setAuditLog((prev) => [{ label: `SEO metadata updated for ${activePath}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
    setToast('SEO metadata updated');
    if (partial.title) guard(api.patchDocument(activePath, { title: partial.title }));
  }, [activePath, guard]);

  const handleRollback = useCallback((version: string) => {
    /* Real rollback: new immutable revision reusing the previous revision's blob. */
    guard(
      (async () => {
        const history = await api.history(activePath);
        const target = history.find((r) => !r.isHead);
        if (!target) {
          setToast('No earlier revision to roll back to');
          return;
        }
        const result = await api.rollback(activePath, target.id);
        const { content } = await api.getContent(activePath);
        setDocContents((prev) => ({ ...prev, [activePath]: content }));
        setRevisionByPath((prev) => ({ ...prev, [activePath]: result.revisionId }));
        setSyncState('Pending Push');
        setToast(`Rolled back ${activePath} (${version}) → new revision ${result.revisionId.slice(0, 11)}`);
        setAuditLog((prev) => [{ label: `Rollback applied on ${activePath}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
      })(),
    );
  }, [activePath, guard]);

  const handleSchedulePublish = useCallback((dateIso: string) => {
    if (!dateIso) {
      setToast('No schedule selected');
      return;
    }
    setScheduledAt(dateIso);
    setToast(`Scheduled publish for ${new Date(dateIso).toLocaleString()}`);
    setAuditLog((prev) => [{ label: `Scheduled publish ${dateIso}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
  }, []);

  const handleSyncNow = useCallback(() => {
    setSyncState('Synced');
    setToast('Background GitHub push completed — branch synced');
    setAuditLog((prev) => [{ label: 'Manual GitHub sync completed', time: new Date().toLocaleString() }, ...prev].slice(0, 8));
  }, []);

  const handleNotify = useCallback((channel: string) => {
    setToast(`Notification dispatched to ${channel}`);
    setAuditLog((prev) => [{ label: `Notification sent via ${channel}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
  }, []);

  const handleImportFile = useCallback((filename: string, content: string) => {
    const clean = filename.replace(/\.(markdown|txt)$/i, '.md');
    const target = `imports/${clean.endsWith('.md') ? clean : `${clean}.md`}`;
    const finalContent = content || `# ${clean}\n\nImported document.`;
    setPaths((prev) => (prev.includes(target) ? prev : [...prev, target]));
    setDocContents((prev) => ({ ...prev, [`${locale}:${target}`]: finalContent }));
    gotoEdit(target);
    setToolsOpen(false);
    setSyncState('Pending Push');
    setToast(`Imported ${filename} → ${target}`);
    setAuditLog((prev) => [{ label: `Imported file ${target}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
    guard(
      api.createDocument({ slug: target, kind: 'file', content: finalContent }),
      () => setPaths((prev) => prev.filter((p) => p !== target)),
    );
  }, [guard]);

  const downloadText = (filename: string, text: string, type = 'text/plain') => {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExport = useCallback((kind: 'md' | 'html' | 'pdf' | 'zip') => {
    const base = activePath.split('/').pop()?.replace(/\.mdx?$/i, '') ?? 'document';
    if (kind === 'md') downloadText(`${base}.md`, docContents[activePath] ?? '');
    else if (kind === 'html') downloadText(`${base}.html`, `<article>${(docContents[activePath] ?? '').replace(/</g, '&lt;')}</article>`, 'text/html');
    else downloadText(`${base}.${kind}`, `Export placeholder for ${kind.toUpperCase()} generated from ${activePath}`);
    setToast(`Exported ${kind.toUpperCase()}`);
  }, [activePath, docContents]);

  const handlePublish = useCallback(
    (changelog: string) => {
      setBranches((prev) =>
        prev.map((b) => (b.name === activeBranch ? { ...b, is_draft: false } : b)),
      );
      setSyncState('Synced');
      setAuditLog((prev) => [{ label: `Published branch ${activeBranch}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
      setToast(`Published "${activeBranch}" · ${changelog.split('\n')[0].slice(0, 48)}`);
    },
    [activeBranch],
  );

  const handleSelect = useCallback((path: string) => {
    if (!/\.(md|mdx)$/i.test(path)) return;
    gotoDoc(path);
    setMobileNavOpen(false);
  }, [gotoDoc]);

  return (
    <Tooltip.Provider delayDuration={250}>
      <div className="flex h-screen flex-col bg-app text-ink">
        <Topbar
          branches={branches}
          activeBranch={activeBranch}
          onBranchChange={handleBranchChange}
          locale={locale}
          onLocaleChange={handleLocaleChange}
          environment={environment}
          onEnvironmentChange={setEnvironment}
          user={CURRENT_USER}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenMobileSidebar={() => setMobileNavOpen(true)}
          onOpenWorkspace={() => setToolsOpen(true)}
          onPublish={handlePublish}
          activeSection={activeSection}
          onSectionChange={handleSectionChange}
        />

        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Desktop sidebar */}
          <aside 
            className="hidden border-r border-edge bg-surface-2/50 lg:flex flex-col relative shrink-0"
            style={{ width: sidebarWidth }}
          >
            <Sidebar
              tree={tree}
              activeSection={activeSection}
              activePath={activePath}
              locale={locale}
              readOnly={readOnly}
              onSelect={handleSelect}
              onCreateFile={handleCreateFile}
              onCreateFolder={handleCreateFolder}
              onDeleteFile={handleDeleteFile}
              onSectionChange={handleSectionChange}
            />
            
            {/* Resizer Handle */}
            <div
              onMouseDown={startResizing}
              className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-teal-500/50 transition-colors z-50"
            />
          </aside>

          {/* Mobile drawer */}
          <Dialog.Root open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
            <AnimatePresence>
              {mobileNavOpen && (
                <Dialog.Portal forceMount>
                  <Dialog.Overlay asChild>
                    <motion.div
                      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    />
                  </Dialog.Overlay>
                  <Dialog.Content asChild aria-describedby={undefined}>
                    <motion.div
                      className="fixed inset-y-0 left-0 z-50 w-72 border-r border-edge bg-surface lg:hidden"
                      initial={{ x: '-100%' }}
                      animate={{ x: 0 }}
                      exit={{ x: '-100%' }}
                      transition={{ duration: 0.22, ease: 'easeOut' }}
                    >
                      <Dialog.Title className="sr-only">Navigation menu</Dialog.Title>
                      <Dialog.Close
                        aria-label="Close navigation menu"
                        className="absolute top-3 right-3 z-10 rounded-md p-1 text-ink-muted transition hover:bg-surface-2 hover:text-ink"
                      >
                        <X className="h-4 w-4" strokeWidth={2} />
                      </Dialog.Close>
                      <Sidebar
                        tree={tree}
                        activeSection={activeSection}
                        activePath={activePath}
                        locale={locale}
                        readOnly={readOnly}
                        onSelect={handleSelect}
                        onCreateFile={handleCreateFile}
                        onCreateFolder={handleCreateFolder}
                        onDeleteFile={handleDeleteFile}
                        onSectionChange={handleSectionChange}
                      />
                    </motion.div>
                  </Dialog.Content>
                </Dialog.Portal>
              )}
            </AnimatePresence>
          </Dialog.Root>

          {/* Main pane — child routes (docs/* view, edit/* editor) render here */}
          <main className="min-w-0 flex-1 overflow-y-auto" id="main-content">
            <Outlet
              context={
                {
                  activePath,
                  activeBranch,
                  locale,
                  environment,
                  readOnly,
                  currentMeta,
                  currentContent: currentContent ?? `# ${activePath}\n\nStart drafting your documentation here...`,
                  paths,
                  baseRevisionId: revisionByPath[activePath] ?? null,
                  gotoDoc,
                  gotoEdit,
                  handleSelect,
                  applyLocalSave: (newContent: string, message: string) => {
                    setDocContents((prev) => ({ ...prev, [contentKey]: newContent }));
                    setSyncState('Pending Push');
                    setAuditLog((prev) => [{ label: `Saved ${activePath}`, time: new Date().toLocaleString() }, ...prev].slice(0, 8));
                    setToast(`Saved "${message}" · WAL delta committed to cms.db`);
                  },
                  notify: setToast,
                } satisfies ShellContext
              }
            />
          </main>
        </div>

        {/* FTS5 Search Modal */}
        <SearchModal
          open={searchOpen}
          onOpenChange={setSearchOpen}
          paths={paths}
          onSelect={handleSelect}
          locale={locale}
          version={activeBranch}
        />

        {/* Assets Manager Modal */}
        <AssetsManagerModal open={assetsOpen} onOpenChange={setAssetsOpen} paths={paths} />

        {/* Workspace / quality / release drawer */}
        <WorkspaceDrawer
          open={toolsOpen}
          onOpenChange={setToolsOpen}
          path={activePath}
          content={docContents[activePath] ?? ''}
          meta={currentMeta}
          allPaths={paths}
          branch={activeBranch}
          approvalState={approvalByPath[activePath] ?? 'Draft'}
          syncState={syncState}
          scheduledAt={scheduledAt}
          comments={commentsByPath[contentKey] ?? []}
          auditLog={auditLog}
          onAddComment={handleAddComment}
          onSetApproval={handleSetApproval}
          onUpdateMeta={handleUpdateMeta}
          onDuplicate={handleDuplicate}
          onRename={handleRename}
          onMove={handleMove}
          onRollback={handleRollback}
          onSchedulePublish={handleSchedulePublish}
          onExport={handleExport}
          onImportFile={handleImportFile}
          onSyncNow={handleSyncNow}
          onNotify={handleNotify}
          onCompare={() => {
            setToolsOpen(false);
            setDiffOpen(true);
          }}
          onOpenSearch={() => {
            setToolsOpen(false);
            setSearchOpen(true);
          }}
          onOpenAssets={() => {
            setToolsOpen(false);
            setAssetsOpen(true);
          }}
        />

        {/* Standalone Diff Viewer (opened from Workspace Compare) */}
        <DiffViewer open={diffOpen} onOpenChange={setDiffOpen} />

        {/* Toast feedback */}
        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              aria-live="polite"
              className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-teal-500/40 bg-surface px-4 py-2.5 text-xs font-medium text-ink shadow-xl shadow-teal-500/10"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
            >
              <CheckCircle2 className="h-4 w-4 text-teal-500" strokeWidth={2} />
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Tooltip.Provider>
  );
}

/* Child route components live in file-based route modules
 * (see app/fs-routes.ts for the filename → path convention):
 *   app/routes/docs.$.tsx  (GET  /docs/*)
 *   app/routes/edit.$.tsx  (GET|POST /edit/*)
 *   app/routes/_index.tsx  (index → redirect to default doc)
 *   app/routes/$.tsx       (catch-all → redirect to default doc)
 */