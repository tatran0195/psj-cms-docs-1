import { useEffect } from 'react';
import * as Select from '@radix-ui/react-select';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tooltip from '@radix-ui/react-tooltip';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookMarked,
  BookOpen,
  Check,
  ChevronDown,
  Code,
  Cpu,
  GitBranch,
  Globe,
  Menu,
  Moon,
  Rocket,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { AuthUser, Branch, Environment, Locale } from '../../types';
import { cn } from '../../utils/cn';

interface TopbarProps {
  branches: Branch[];
  activeBranch: string;
  onBranchChange: (branch: string) => void;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  environment: Environment;
  onEnvironmentChange: (environment: Environment) => void;
  user: AuthUser | null;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenMobileSidebar: () => void;
  onOpenWorkspace: () => void;
  onPublish: (changelog: string) => void;
  activeSection: string | null;
  onSectionChange: (section: string) => void;
}

const LOCALES: { value: Locale; label: string; flag: string }[] = [
  { value: 'en', label: 'English', flag: '🇺🇸' },
  { value: 'ja', label: '日本語', flag: '🇯🇵' },
];

const ENVIRONMENTS: { value: Environment; label: string; tone: string }[] = [
  { value: 'local-dev', label: 'Local DEV', tone: 'bg-emerald-500' },
  { value: 'staging', label: 'Staging', tone: 'bg-blue-500' },
  { value: 'offline-release', label: 'Offline Release Mode', tone: 'bg-teal-500' },
];

function EnvironmentSwitcher({ environment, onChange }: { environment: Environment; onChange: (value: Environment) => void }) {
  if (environment === 'offline-release') {
    return (
      <Select.Root value={environment} onValueChange={(v) => onChange(v as Environment)}>
        <Select.Trigger
          aria-label="Switch environment"
          className="hidden h-8 items-center gap-2 rounded-md border border-teal-500/40 bg-teal-500/10 px-2.5 text-xs font-semibold text-teal-500 sm:inline-flex dark:text-teal-400"
        >
          <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />
          <Select.Value />
          <Select.Icon>
            <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content position="popper" sideOffset={6} className="z-50 min-w-[220px] overflow-hidden rounded-lg border border-edge bg-surface shadow-xl">
            <Select.Viewport className="p-1">
              {ENVIRONMENTS.map((env) => (
                <Select.Item key={env.value} value={env.value} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs text-ink outline-none select-none data-[highlighted]:bg-teal-500/10">
                  <span className={cn('h-2 w-2 rounded-full', env.tone)} />
                  <Select.ItemText>{env.label}</Select.ItemText>
                  <Select.ItemIndicator className="ml-auto"><Check className="h-3.5 w-3.5 text-teal-500" strokeWidth={2} /></Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    );
  }
  return (
    <Select.Root value={environment} onValueChange={(v) => onChange(v as Environment)}>
      <Select.Trigger
        aria-label="Switch environment"
        className={cn(
          'hidden h-8 items-center gap-2 rounded-md border px-2.5 text-xs font-semibold sm:inline-flex',
          environment === 'staging'
            ? 'border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400'
            : 'border-edge bg-surface-2 text-ink-muted',
        )}
      >
        <span className={cn('h-2 w-2 rounded-full', environment === 'staging' ? 'bg-blue-500' : 'bg-emerald-500')} />
        <Select.Value />
        <Select.Icon><ChevronDown className="h-3.5 w-3.5" strokeWidth={2} /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={6} className="z-50 min-w-[220px] overflow-hidden rounded-lg border border-edge bg-surface shadow-xl">
          <Select.Viewport className="p-1">
            {ENVIRONMENTS.map((env) => (
              <Select.Item key={env.value} value={env.value} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs text-ink outline-none select-none data-[highlighted]:bg-teal-500/10">
                <span className={cn('h-2 w-2 rounded-full', env.tone)} />
                <Select.ItemText>{env.label}</Select.ItemText>
                <Select.ItemIndicator className="ml-auto"><Check className="h-3.5 w-3.5 text-teal-500" strokeWidth={2} /></Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

function PublishDialog({
  activeBranch,
  onPublish,
}: {
  activeBranch: string;
  onPublish: (changelog: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [changelog, setChangelog] = useState('');

  const handlePublish = () => {
    onPublish(changelog);
    setChangelog('');
    setOpen(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <Dialog.Trigger asChild>
            <button
              type="button"
              aria-label="Publish branch"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-gradient-to-r from-teal-500 to-blue-500 px-3 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
            >
              <Rocket className="h-3.5 w-3.5" strokeWidth={2} />
              <span className="hidden md:inline">Publish</span>
            </button>
          </Dialog.Trigger>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            side="bottom"
            className="z-50 rounded-md border border-edge bg-surface px-2.5 py-1.5 text-xs text-ink shadow-lg"
          >
            Publish “{activeBranch}” as a release
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>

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
                className="fixed top-1/2 left-1/2 z-50 w-[min(92vw,480px)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-edge bg-surface p-6 shadow-2xl"
                initial={{ opacity: 0, scale: 0.95, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 8 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500/20 to-blue-500/20 text-teal-500">
                      <Rocket className="h-5 w-5" strokeWidth={1.75} />
                    </div>
                    <div>
                      <Dialog.Title className="text-base font-semibold text-ink">
                        Publish Branch
                      </Dialog.Title>
                      <p className="text-xs text-ink-muted">
                        Snapshot <span className="font-mono text-teal-500">{activeBranch}</span> into an
                        immutable release version.
                      </p>
                    </div>
                  </div>
                  <Dialog.Close
                    aria-label="Close"
                    className="rounded-md p-1 text-ink-muted transition hover:bg-surface-2 hover:text-ink"
                  >
                    <X className="h-4 w-4" strokeWidth={2} />
                  </Dialog.Close>
                </div>

                <label htmlFor="release-changelog" className="mt-5 block text-xs font-medium text-ink-muted">
                  Release changelog
                </label>
                <textarea
                  id="release-changelog"
                  value={changelog}
                  onChange={(e) => setChangelog(e.target.value)}
                  rows={4}
                  placeholder={'✨ Added SQLite FTS5 categorized search\n🐛 Fixed sidebar tree ordering on locale switch'}
                  className="mt-1.5 w-full resize-none rounded-lg border border-edge bg-surface-2 px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-muted/60 focus:border-teal-500/60 focus:ring-2 focus:ring-teal-500/20 focus:outline-none"
                />

                <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-600 dark:text-amber-400">
                  Publishing runs SHA-256 garbage collection: draft deltas and orphan blobs are scrubbed
                  before the release database is sealed.
                </div>

                <div className="mt-5 flex justify-end gap-2">
                  <Dialog.Close className="h-9 rounded-md border border-edge px-4 text-xs font-medium text-ink-muted transition hover:bg-surface-2 hover:text-ink">
                    Cancel
                  </Dialog.Close>
                  <button
                    type="button"
                    onClick={handlePublish}
                    disabled={!changelog.trim()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-gradient-to-r from-teal-500 to-blue-500 px-4 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Rocket className="h-3.5 w-3.5" strokeWidth={2} />
                    Publish Release
                  </button>
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

export default function Topbar({
  branches,
  activeBranch,
  onBranchChange,
  locale,
  onLocaleChange,
  environment,
  onEnvironmentChange,
  user,
  isDark,
  onToggleTheme,
  onOpenSearch,
  onOpenMobileSidebar,
  onOpenWorkspace,
  onPublish,
  activeSection,
  onSectionChange,
}: TopbarProps) {
  const [isMac, setIsMac] = useState(true);

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform ?? navigator.userAgent));
  }, []);

  const active = branches.find((b) => b.name === activeBranch);

  const SECTIONS = [
    { id: 'guides', label: 'Guides', icon: BookOpen },
    { id: 'api-reference', label: 'API Reference', icon: Code },
    { id: 'architecture', label: 'Architecture', icon: Cpu },
    { id: 'release-notes', label: 'Release Notes', icon: Sparkles },
  ];

  const [showSections, setShowSections] = useState(false);

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-edge bg-app/80 px-4 backdrop-blur-lg lg:px-6">
      {/* Mobile hamburger */}
      <button
        type="button"
        aria-label="Open navigation menu"
        onClick={onOpenMobileSidebar}
        className="rounded-md p-1.5 text-ink-muted transition hover:bg-surface-2 hover:text-ink lg:hidden"
      >
        <Menu className="h-5 w-5" strokeWidth={1.75} />
      </button>

      {/* Brand */}
      <a href="#" className="flex items-center gap-2.5" aria-label="PSJ Docs Platform home">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500 to-blue-600 shadow-sm shadow-teal-500/20">
          <BookMarked className="h-4.5 w-4.5 text-white" strokeWidth={1.75} />
        </div>
        <span className="hidden text-sm font-semibold tracking-tight text-ink md:block">
          PSJ Docs <span className="text-ink-muted">Platform</span>
        </span>
      </a>

      {/* Center Navigation */}
      <nav className="hidden lg:flex flex-1 items-center justify-center gap-1 mx-4">
        {SECTIONS.map((section) => {
          const Icon = section.icon;
          const isActive = activeSection === section.id;
          return (
            <button
              key={section.id}
              onClick={() => onSectionChange(section.id)}
              className={cn(
                "relative flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap",
                isActive ? "text-teal-500" : "text-ink-muted hover:text-ink"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{section.label}</span>
              {isActive && (
                <span className="absolute -bottom-[1px] left-0 h-0.5 w-full bg-teal-500" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Mobile sections dropdown */}
      <div className="lg:hidden relative ml-auto mr-2">
        <button
          onClick={() => setShowSections((v) => !v)}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-edge bg-surface px-2.5 text-xs font-medium text-ink-muted transition hover:border-teal-500/50 hover:text-ink"
        >
          Sections
          <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <AnimatePresence>
          {showSections && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="absolute right-0 mt-2 w-44 overflow-hidden rounded-lg border border-edge bg-surface shadow-xl"
            >
              {SECTIONS.map((section) => {
                const Icon = section.icon;
                const isActive = activeSection === section.id;
                return (
                  <button
                    key={section.id}
                    onClick={() => {
                      onSectionChange(section.id);
                      setShowSections(false);
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 px-3 py-2 text-left text-xs",
                      isActive ? "bg-teal-500/10 text-teal-600 dark:text-teal-400" : "text-ink hover:bg-surface-2",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {section.label}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <EnvironmentSwitcher environment={environment} onChange={onEnvironmentChange} />

      {/* Branch switcher + Publish */}
      <div className="ml-1 flex items-center gap-1.5">
        <Select.Root value={activeBranch} onValueChange={onBranchChange}>
          <Select.Trigger
            aria-label="Switch documentation branch"
            className="inline-flex h-8 items-center gap-2 rounded-md border border-edge bg-surface px-2.5 text-xs font-medium text-ink transition hover:border-teal-500/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
          >
            <GitBranch className="h-3.5 w-3.5 text-teal-500" strokeWidth={2} />
            <Select.Value />
            {active?.is_draft && (
              <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1 py-px text-[9px] font-bold tracking-wide text-amber-600 uppercase dark:text-amber-400">
                Draft
              </span>
            )}
            <Select.Icon>
              <ChevronDown className="h-3.5 w-3.5 text-ink-muted" strokeWidth={2} />
            </Select.Icon>
          </Select.Trigger>
          <Select.Portal>
            <Select.Content
              position="popper"
              sideOffset={6}
              className="z-50 min-w-[220px] overflow-hidden rounded-lg border border-edge bg-surface shadow-xl"
            >
              <Select.Viewport className="p-1">
                <div className="px-2 py-1.5 text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                  Document Branches
                </div>
                {branches.map((branch) => (
                  <Select.Item
                    key={branch.name}
                    value={branch.name}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs text-ink outline-none select-none data-[highlighted]:bg-teal-500/10 data-[highlighted]:text-teal-600 dark:data-[highlighted]:text-teal-400"
                  >
                    <GitBranch className="h-3.5 w-3.5 shrink-0 text-ink-muted" strokeWidth={2} />
                    <Select.ItemText>{branch.name}</Select.ItemText>
                    <span className="ml-auto font-mono text-[10px] text-ink-muted">
                      {branch.head_version}
                    </span>
                    {branch.is_draft && (
                      <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1 py-px text-[9px] font-bold text-amber-600 uppercase dark:text-amber-400">
                        Draft
                      </span>
                    )}
                    <Select.ItemIndicator>
                      <Check className="h-3.5 w-3.5 text-teal-500" strokeWidth={2} />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>

        {environment !== 'offline-release' && (
          <PublishDialog activeBranch={activeBranch} onPublish={onPublish} />
        )}
      </div>

      {/* Search trigger */}
      <button
        type="button"
        onClick={onOpenSearch}
        aria-label="Search documentation"
        className="group mx-auto hidden h-8 w-full max-w-xs items-center gap-2 rounded-md border border-edge bg-surface px-3 text-xs text-ink-muted transition hover:border-teal-500/50 hover:text-ink sm:flex lg:max-w-sm"
      >
        <Search className="h-3.5 w-3.5" strokeWidth={2} />
        <span>Search documentation…</span>
        <span className="ml-auto flex items-center gap-1">
          <kbd className="kbd">{isMac ? '⌘' : 'Ctrl'}</kbd>
          <kbd className="kbd">K</kbd>
        </span>
      </button>
      <button
        type="button"
        onClick={onOpenSearch}
        aria-label="Search documentation"
        className="ml-auto rounded-md p-1.5 text-ink-muted transition hover:bg-surface-2 hover:text-ink sm:hidden"
      >
        <Search className="h-4.5 w-4.5" strokeWidth={1.75} />
      </button>

      <div className="flex items-center gap-1.5">
        {/* Locale switcher */}
        <Select.Root value={locale} onValueChange={(v) => onLocaleChange(v as Locale)}>
          <Select.Trigger
            aria-label="Switch language"
            className="hidden h-8 items-center gap-1.5 rounded-md border border-edge bg-surface px-2 text-xs font-medium text-ink transition hover:border-teal-500/50 md:inline-flex"
          >
            <Globe className="h-3.5 w-3.5 text-ink-muted" strokeWidth={2} />
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content
              position="popper"
              sideOffset={6}
              className="z-50 min-w-[150px] overflow-hidden rounded-lg border border-edge bg-surface shadow-xl"
            >
              <Select.Viewport className="p-1">
                {LOCALES.map((l) => (
                  <Select.Item
                    key={l.value}
                    value={l.value}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs text-ink outline-none select-none data-[highlighted]:bg-teal-500/10"
                  >
                    <span aria-hidden>{l.flag}</span>
                    <Select.ItemText>{l.label}</Select.ItemText>
                    <Select.ItemIndicator className="ml-auto">
                      <Check className="h-3.5 w-3.5 text-teal-500" strokeWidth={2} />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>

        {/* Theme toggle */}
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <button
              type="button"
              onClick={onOpenWorkspace}
              aria-label="Open docs workspace"
              className="rounded-md p-1.5 text-ink-muted transition hover:bg-surface-2 hover:text-ink"
            >
              <SlidersHorizontal className="h-4.5 w-4.5" strokeWidth={1.75} />
            </button>
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content
              side="bottom"
              className="z-50 rounded-md border border-edge bg-surface px-2.5 py-1.5 text-xs text-ink shadow-lg"
            >
              Workspace tools
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>

        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-md p-1.5 text-ink-muted transition hover:bg-surface-2 hover:text-ink"
            >
              {isDark ? (
                <Sun className="h-4.5 w-4.5" strokeWidth={1.75} />
              ) : (
                <Moon className="h-4.5 w-4.5" strokeWidth={1.75} />
              )}
            </button>
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content
              side="bottom"
              className="z-50 rounded-md border border-edge bg-surface px-2.5 py-1.5 text-xs text-ink shadow-lg"
            >
              Toggle theme
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>

        {/* Auth */}
        {user ? (
          <div className="flex items-center gap-2 rounded-full border border-edge bg-surface py-1 pr-2.5 pl-1">
            <img
              src={user.avatarUrl}
              alt={`${user.username} avatar`}
              className="h-6 w-6 rounded-full ring-1 ring-edge"
            />
            <span className="hidden text-xs font-medium text-ink xl:block">{user.username}</span>
            <span
              className={cn(
                'rounded-full px-1.5 py-px text-[9px] font-bold tracking-wide uppercase',
                user.role === 'Admin'
                  ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                  : 'bg-surface-2 text-ink-muted',
              )}
            >
              {user.role}
            </span>
          </div>
        ) : (
          <button
            type="button"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-ink px-3 text-xs font-semibold text-app transition hover:opacity-90"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 fill-current" aria-hidden>
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.42 7.42 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
            </svg>
            Sign in with GitHub
          </button>
        )}
      </div>
    </header>
  );
}
