/* ============================================================
 * MDX custom components — Fumadocs-inspired primitives.
 *
 * Registered in MDXRenderer so they can be used directly in MDX:
 *
 *   <Tabs><Tab value="ts">…</Tab></Tabs>
 *   <Steps><Step title="…">…</Step></Steps>
 *   <Cards><Card href="…" title="…" description="…" /></Cards>
 *   <FileTree>
 *     <FileTreeFolder name="src" defaultOpen>
 *       <FileTreeFile name="App.tsx" active />
 *     </FileTreeFolder>
 *   </FileTree>
 *   <Callout type="warning" title="…">…</Callout>
 *
 * Design tokens:
 *   Use --psj-* tokens (bg-surface, bg-surface-2, border-edge,
 *   text-ink, text-ink-muted) — never hard-coded slate/gray hex —
 *   so components auto-adapt to light and dark themes.
 * ============================================================ */

import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  File as FileIcon,
  FileCode2,
  FileImage,
  FileJson,
  FileText,
  Flame,
  Folder as FolderIcon,
  FolderOpen,
  Info,
  Lightbulb,
  Terminal as TerminalIcon,
} from 'lucide-react';
import { cn } from '../../utils/cn';

/* ============================================================
 * Tabs — tabbed content panels
 * ============================================================ */
export function Tabs({
  children,
  defaultValue,
}: {
  children: ReactNode;
  defaultValue?: string;
}) {
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<{
    value: string;
    label?: string;
    icon?: ReactNode;
  }>[];

  const [active, setActive] = useState<string>(defaultValue ?? items[0]?.props?.value ?? '');

  return (
    <div className="my-6 overflow-hidden rounded-xl border border-edge bg-surface shadow-sm">
      <div
        role="tablist"
        className="flex gap-0.5 overflow-x-auto border-b border-edge bg-surface-2/60 px-2 pt-2"
      >
        {items.map((item) => {
          const value = item.props.value;
          const label = item.props.label ?? value;
          const Icon = item.props.icon;
          const isActive = active === value;
          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActive(value)}
              className={cn(
                'relative flex items-center gap-1.5 rounded-t-md border-b-2 px-3 py-2 text-[12px] font-medium whitespace-nowrap transition-colors',
                isActive
                  ? 'border-teal-500 bg-surface text-teal-600 dark:text-teal-400'
                  : 'border-transparent text-ink-muted hover:text-ink',
              )}
            >
              {Icon}
              <span>{label}</span>
            </button>
          );
        })}
      </div>
      <div role="tabpanel" className="p-4 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
        {items.map((item) => (item.props.value === active ? <div key={item.props.value}>{item}</div> : null))}
      </div>
    </div>
  );
}

export function Tab({ children }: { value: string; label?: string; icon?: ReactNode; children: ReactNode }) {
  return <>{children}</>;
}

/* ============================================================
 * Steps — numbered tutorial steps with vertical connector
 * ============================================================ */
export function Steps({ children }: { children: ReactNode }) {
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<{
    title?: string;
    children?: ReactNode;
  }>[];

  return (
    <ol className="my-6 space-y-0 pl-1">
      {items.map((step, index) => {
        const isLast = index === items.length - 1;
        return (
          <li key={index} className="relative flex gap-4 pb-6 last:pb-0">
            {!isLast && (
              <span aria-hidden className="absolute top-8 bottom-0 left-[13px] w-px bg-gradient-to-b from-edge via-edge to-transparent" />
            )}
            <span
              aria-hidden
              className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-teal-500/30 bg-teal-500/15 font-mono text-[12px] font-bold text-teal-600 shadow-sm shadow-teal-500/10 dark:text-teal-400"
            >
              {index + 1}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              {step.props?.title && (
                <h4 className="mb-2 scroll-mt-20 text-[15px] font-semibold tracking-tight text-ink">
                  {step.props.title}
                </h4>
              )}
              <div className="text-[14px] leading-[1.75] text-ink/85 dark:text-ink/80 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                {step.props?.children ?? step}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function Step({ children }: { title?: string; children: ReactNode }) {
  return <>{children}</>;
}

/* ============================================================
 * Cards / Card — navigation card grid
 * ============================================================ */
export function Cards({ children }: { children: ReactNode }) {
  return <div className="my-6 grid gap-3 sm:grid-cols-2">{children}</div>;
}

export function Card({
  href,
  title,
  icon,
  description,
  children,
}: {
  href?: string;
  title?: string;
  icon?: ReactNode;
  description?: string;
  children?: ReactNode;
}) {
  const body = description ?? children;
  const isExternal = typeof href === 'string' && /^https?:\/\//.test(href);

  const inner = (
    <>
      <div className="flex items-start gap-3">
        {icon && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-teal-500 transition-colors group-hover/card:bg-teal-500/20">
            {icon}
          </div>
        )}
        <div className="min-w-0 flex-1">
          {title && (
            <div className="flex items-center gap-1.5">
              <span className="text-[14px] font-semibold tracking-tight text-ink">{title}</span>
              {href && (
                <ChevronRight
                  className="h-3.5 w-3.5 -translate-x-1 text-ink-muted opacity-0 transition-all group-hover/card:translate-x-0 group-hover/card:opacity-100"
                  strokeWidth={2}
                />
              )}
            </div>
          )}
          {body && (
            <div className="mt-1 text-[12.5px] leading-relaxed text-ink-muted [&>p]:m-0">{body}</div>
          )}
        </div>
      </div>
    </>
  );

  const className = cn(
    'group/card block h-full rounded-xl border border-edge bg-surface p-4 no-underline transition-all',
    href && 'hover:-translate-y-0.5 hover:border-teal-500/40 hover:shadow-md hover:shadow-teal-500/10',
  );

  if (href) {
    return (
      <a
        href={href}
        className={className}
        {...(isExternal ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
      >
        {inner}
      </a>
    );
  }
  return <div className={className}>{inner}</div>;
}

/* ============================================================
 * FileTree — nested file/folder visualization
 *
 * Rewritten so nested <FileTreeFolder> compose properly.
 * Uses a depth context so nested nodes render at the correct
 * indent without re-wrapping in their own container.
 * ============================================================ */
const FileTreeDepthContext = createContext(0);

/** Detect a file extension → icon (matches VS Code style at a glance). */
function iconForFile(name: string): ReactNode {
  const ext = name.toLowerCase().split('.').pop() ?? '';
  if (['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs'].includes(ext))
    return <FileCode2 className="h-3.5 w-3.5 text-teal-500" strokeWidth={1.75} />;
  if (['json', 'jsonc'].includes(ext))
    return <FileJson className="h-3.5 w-3.5 text-amber-500" strokeWidth={1.75} />;
  if (['md', 'mdx'].includes(ext))
    return <FileText className="h-3.5 w-3.5 text-blue-500" strokeWidth={1.75} />;
  if (['png', 'jpg', 'jpeg', 'svg', 'gif', 'webp'].includes(ext))
    return <FileImage className="h-3.5 w-3.5 text-purple-500" strokeWidth={1.75} />;
  return <FileIcon className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} />;
}

export function FileTree({ children }: { children: ReactNode }) {
  return (
    <div className="my-6 overflow-hidden rounded-xl border border-edge bg-surface shadow-sm">
      <div className="flex items-center gap-2 border-b border-edge bg-surface-2/60 px-3.5 py-2">
        <FolderIcon className="h-3.5 w-3.5 text-blue-500" strokeWidth={1.75} />
        <span className="font-mono text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
          File tree
        </span>
      </div>
      <FileTreeDepthContext.Provider value={0}>
        <div className="py-2 font-mono text-[12.5px]">{children}</div>
      </FileTreeDepthContext.Provider>
    </div>
  );
}

export function FileTreeFolder({
  name,
  children,
  defaultOpen = true,
}: {
  name: string;
  children?: ReactNode;
  defaultOpen?: boolean;
}) {
  const depth = useContext(FileTreeDepthContext);
  const [open, setOpen] = useState(defaultOpen);
  const hasChildren = Children.count(children) > 0;
  /* 14px per depth for visual nesting; +12px base gutter for alignment */
  const indent = { paddingLeft: `${depth * 14 + 12}px` };

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={!hasChildren}
        style={indent}
        aria-expanded={open}
        className={cn(
          'flex w-full items-center gap-1.5 py-1 pr-3 text-left transition-colors',
          hasChildren ? 'hover:bg-surface-2/60' : 'cursor-default',
        )}
      >
        <ChevronRight
          className={cn(
            'h-3 w-3 shrink-0 text-ink-muted/70 transition-transform',
            open && 'rotate-90',
            !hasChildren && 'invisible',
          )}
          strokeWidth={2}
        />
        {open ? (
          <FolderOpen className="h-3.5 w-3.5 shrink-0 text-blue-500" strokeWidth={1.75} />
        ) : (
          <FolderIcon className="h-3.5 w-3.5 shrink-0 text-blue-500/80" strokeWidth={1.75} />
        )}
        <span className="truncate font-medium text-ink">{name}</span>
      </button>
      {open && hasChildren && (
        <div className="relative">
          {/* Vertical guide line for nested items — depth * 14 + 18 aligns with folder icon center */}
          <span
            aria-hidden
            className="absolute top-0 bottom-1 w-px bg-edge/60"
            style={{ left: `${depth * 14 + 18}px` }}
          />
          <FileTreeDepthContext.Provider value={depth + 1}>{children}</FileTreeDepthContext.Provider>
        </div>
      )}
    </div>
  );
}

export function FileTreeFile({
  name,
  active,
  icon,
  href,
}: {
  name: string;
  active?: boolean;
  icon?: ReactNode;
  href?: string;
}) {
  const depth = useContext(FileTreeDepthContext);
  const indent = { paddingLeft: `${depth * 14 + 12}px` };
  const resolved = icon ?? iconForFile(name);

  const inner = (
    <div
      style={indent}
      className={cn(
        'flex items-center gap-1.5 py-1 pr-3 transition-colors',
        active
          ? 'bg-teal-500/10 text-teal-600 dark:text-teal-400'
          : 'text-ink-muted hover:bg-surface-2/60 hover:text-ink',
      )}
    >
      {/* Empty slot to align with folder chevron */}
      <span aria-hidden className="h-3 w-3 shrink-0" />
      <span className="shrink-0">{resolved}</span>
      <span className={cn('truncate', active && 'font-medium')}>{name}</span>
      {active && (
        <span
          aria-label="Active file"
          className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500 shadow-[0_0_6px_rgba(20,184,166,0.6)]"
        />
      )}
    </div>
  );

  return href ? (
    <a href={href} className="block no-underline">
      {inner}
    </a>
  ) : (
    inner
  );
}

/* ============================================================
 * Callout — richer admonition with type + optional title
 * ============================================================ */
export function Callout({
  type = 'note',
  title,
  children,
}: {
  type?: 'note' | 'tip' | 'warning' | 'error' | 'info' | 'success' | 'danger';
  title?: string;
  children: ReactNode;
}) {
  const config = {
    note: { Icon: Info, tone: 'blue', label: 'Note' },
    info: { Icon: Info, tone: 'blue', label: 'Info' },
    tip: { Icon: Lightbulb, tone: 'emerald', label: 'Tip' },
    success: { Icon: CheckCircle2, tone: 'emerald', label: 'Success' },
    warning: { Icon: AlertTriangle, tone: 'amber', label: 'Warning' },
    danger: { Icon: Flame, tone: 'red', label: 'Danger' },
    error: { Icon: AlertCircle, tone: 'red', label: 'Error' },
  }[type];

  const toneClasses = {
    blue: {
      box: 'border-blue-500/30 bg-blue-500/10',
      accent: 'text-blue-600 dark:text-blue-400',
      iconWrap: 'bg-blue-500/20 text-blue-600 dark:text-blue-400',
    },
    emerald: {
      box: 'border-emerald-500/30 bg-emerald-500/10',
      accent: 'text-emerald-600 dark:text-emerald-400',
      iconWrap: 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400',
    },
    amber: {
      box: 'border-amber-500/30 bg-amber-500/10',
      accent: 'text-amber-600 dark:text-amber-400',
      iconWrap: 'bg-amber-500/20 text-amber-600 dark:text-amber-400',
    },
    red: {
      box: 'border-red-500/30 bg-red-500/10',
      accent: 'text-red-600 dark:text-red-400',
      iconWrap: 'bg-red-500/20 text-red-600 dark:text-red-400',
    },
  }[config.tone as 'blue' | 'emerald' | 'amber' | 'red'];

  const { Icon } = config;

  return (
    <div className={cn('my-5 flex gap-3 rounded-xl border px-4 py-3.5 shadow-sm', toneClasses.box)}>
      <div
        aria-hidden
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
          toneClasses.iconWrap,
        )}
      >
        <Icon className="h-4 w-4" strokeWidth={2} />
      </div>
      <div className="min-w-0 flex-1 pt-0.5 text-[13.5px] leading-relaxed">
        <div className={cn('mb-1 text-[11px] font-bold tracking-wider uppercase', toneClasses.accent)}>
          {title ?? config.label}
        </div>
        <div className="text-ink/90 dark:text-ink/85 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&>p]:my-1">
          {children}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
 * Terminal — stylized shell output block
 * ============================================================ */
export function Terminal({
  children,
  title = 'terminal',
}: {
  children: ReactNode;
  title?: string;
}) {
  return (
    <figure className="my-6 overflow-hidden rounded-xl border border-slate-800/80 bg-[#0b1120] shadow-sm">
      <figcaption className="flex h-9 items-center gap-2 border-b border-slate-800/80 bg-slate-900/40 px-3.5">
        <span className="flex gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
        </span>
        <span className="ml-1 flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
          <TerminalIcon className="h-3 w-3" strokeWidth={2} />
          {title}
        </span>
      </figcaption>
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-[1.7] text-slate-200">
        <code>{children}</code>
      </pre>
    </figure>
  );
}

/* ============================================================
 * Accordion — collapsible FAQ-style block
 * ============================================================ */
export function Accordion({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="my-3 overflow-hidden rounded-xl border border-edge bg-surface transition-colors hover:border-edge/80">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-[14px] font-semibold text-ink transition-colors hover:bg-surface-2/60"
      >
        <span>{title}</span>
        <ChevronRight
          className={cn(
            'h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200',
            open && 'rotate-90',
          )}
          strokeWidth={2}
        />
      </button>
      {open && (
        <div className="border-t border-edge px-4 py-3.5 text-[14px] leading-[1.75] text-ink/85 dark:text-ink/80 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
          {children}
        </div>
      )}
    </div>
  );
}

/* ============================================================
 * TypeAlias — API-reference type definition display
 * ============================================================ */
export function TypeAlias({
  name,
  children,
  description,
}: {
  name: string;
  children: ReactNode;
  description?: string;
}) {
  return (
    <div className="my-6 overflow-hidden rounded-xl border border-edge bg-surface shadow-sm">
      <div className="flex items-center gap-2 border-b border-edge bg-surface-2/60 px-4 py-2.5">
        <FileCode2 className="h-3.5 w-3.5 text-teal-500" strokeWidth={1.75} />
        <span className="font-mono text-[12px] font-semibold text-ink">{name}</span>
        <span className="ml-auto rounded bg-teal-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-widest text-teal-600 uppercase dark:text-teal-400">
          type
        </span>
      </div>
      {description && (
        <p className="border-b border-edge px-4 py-2 text-[12.5px] text-ink-muted">{description}</p>
      )}
      <pre className="overflow-x-auto bg-[#0b1120] p-4 font-mono text-[12.5px] leading-[1.7] text-slate-200">
        <code>{children}</code>
      </pre>
    </div>
  );
}

/* ============================================================
 * AutoType — typing effect with blinking caret
 * ============================================================ */
export function AutoType({ text, speed = 50 }: { text: string; speed?: number }) {
  const [displayed, setDisplayed] = useState('');
  const idxRef = useRef(0);

  useEffect(() => {
    idxRef.current = 0;
    setDisplayed('');
    const id = setInterval(() => {
      if (idxRef.current >= text.length) {
        clearInterval(id);
        return;
      }
      idxRef.current += 1;
      setDisplayed(text.slice(0, idxRef.current));
    }, speed);
    return () => clearInterval(id);
  }, [text, speed]);

  return (
    <span className="font-mono text-[13px] text-ink">
      {displayed}
      <span
        aria-hidden
        className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-teal-500"
      />
    </span>
  );
}
