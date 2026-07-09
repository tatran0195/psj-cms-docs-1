import React, { useEffect, useMemo, useState, type ComponentType } from 'react';
import * as runtime from 'react/jsx-runtime';
import { evaluate } from '@mdx-js/mdx';
import remarkGfm from 'remark-gfm';
import remarkFrontmatter from 'remark-frontmatter';
import rehypeSlug from 'rehype-slug';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';
import { AlertCircle, Info, Lightbulb, TriangleAlert } from 'lucide-react';
import CodeBlock from './CodeBlock';
import ZoomableImage from './ZoomableImage';
import MermaidDiagram from './MermaidDiagram';
import {
  Accordion,
  AutoType,
  Callout,
  Card,
  Cards,
  FileTree,
  FileTreeFile,
  FileTreeFolder,
  Steps,
  Step,
  Tabs,
  Tab,
  Terminal,
  TypeAlias,
} from './mdx-components';
import { cn } from '../../utils/cn';

/* ------------------------------------------------------------
 * MDX.js runtime renderer with remark-gfm, remark-frontmatter,
 * rehype-slug, and rehype-autolink-headings. Falls back to plain
 * markdown parsing (format: 'md') when strict MDX compile fails.
 * ------------------------------------------------------------ */

interface MDXRendererProps {
  content: string;
  className?: string;
}

type MDXComponent = ComponentType<{ components?: Record<string, unknown> }>;

/* -------- Admonition detection inside blockquotes -------- */
const ADMONITION_RE = /^\s*(NOTE|IMPORTANT|WARNING|TIP|\[!NOTE\]|\[!IMPORTANT\]|\[!WARNING\]|\[!TIP\])[:\s]/i;

function flattenText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  if (React.isValidElement(node)) {
    return flattenText((node.props as { children?: React.ReactNode }).children);
  }
  return '';
}

/** Recursively strip the leading "NOTE:" / "[!TIP]" marker from the first text node. */
function stripMarker(node: React.ReactNode, state: { done: boolean }): React.ReactNode {
  if (state.done) return node;
  if (typeof node === 'string') {
    if (ADMONITION_RE.test(node)) {
      state.done = true;
      return node.replace(ADMONITION_RE, '');
    }
    if (node.trim()) state.done = true;
    return node;
  }
  if (Array.isArray(node)) {
    return node.map((child, i) => (
      <React.Fragment key={i}>{stripMarker(child, state)}</React.Fragment>
    ));
  }
  if (React.isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode };
    return React.cloneElement(node, undefined, stripMarker(props.children, state));
  }
  return node;
}

function AdmonitionQuote({ children }: { children?: React.ReactNode }) {
  const text = flattenText(children);
  const match = ADMONITION_RE.exec(text);
  if (!match) {
    return (
      <blockquote className="my-4 border-l-4 border-teal-500 bg-surface-2/50 py-2 pr-3 pl-4 text-sm text-ink-muted italic [&_p]:my-1">
        {children}
      </blockquote>
    );
  }
  const type = match[1].replace(/[[\]!]/g, '').toUpperCase() as 'NOTE' | 'IMPORTANT' | 'WARNING' | 'TIP';
  const config = {
    NOTE: { icon: Info, box: 'border-blue-500/30 bg-blue-500/10', accent: 'text-blue-600 dark:text-blue-400' },
    IMPORTANT: { icon: AlertCircle, box: 'border-purple-500/30 bg-purple-500/10', accent: 'text-purple-600 dark:text-purple-400' },
    WARNING: { icon: TriangleAlert, box: 'border-amber-500/30 bg-amber-500/10', accent: 'text-amber-600 dark:text-amber-400' },
    TIP: { icon: Lightbulb, box: 'border-emerald-500/30 bg-emerald-500/10', accent: 'text-emerald-600 dark:text-emerald-400' },
  }[type];
  const Icon = config.icon;
  const stripped = stripMarker(children, { done: false });
  return (
    <div className={cn('my-4 flex items-start gap-2.5 rounded-lg border px-4 py-3 text-[13px] leading-relaxed', config.box)}>
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', config.accent)} strokeWidth={1.75} />
      <div className="min-w-0 [&_p]:my-0.5 [&_p]:text-[13px] [&_p]:leading-relaxed">
        <strong className={cn('mr-1', config.accent)}>{type}:</strong>
        <span className="text-ink/90 dark:text-ink/85 [&>p]:inline">{stripped}</span>
      </div>
    </div>
  );
}

/* -------- Code fence dispatcher: mermaid vs syntax block -------- */
function Pre({ children }: { children?: React.ReactNode }) {
  const child = React.Children.only(children) as React.ReactElement<{ className?: string; children?: React.ReactNode }>;
  const className = child?.props?.className ?? '';
  const language = /language-(\w+)/.exec(className)?.[1] ?? 'text';
  const code = flattenText(child?.props?.children).replace(/\n$/, '');
  if (language === 'mermaid') {
    return <MermaidDiagram title="Mermaid Diagram" chart={code} />;
  }
  return <CodeBlock code={code} language={language} />;
}

/* -------- Heading factory: anchor-safe with # hover indicator -------- */
/**
 * rehype-autolink-headings (behavior: wrap) wraps heading text in an <a>.
 * These heading styles force the inner anchor to inherit color/decoration
 * so headings never look like blue underlined links, and reveal a subtle
 * `#` marker on hover for copyable deep links.
 */
const HEADING_ANCHOR_RESET =
  '[&>a]:!text-inherit [&>a]:!no-underline [&>a]:!font-inherit ' +
  "after:ml-2 after:font-normal after:text-teal-500/0 after:transition-colors after:content-['#'] hover:after:text-teal-500/60";

const MDX_COMPONENTS: Record<string, unknown> = {
  h1: (p: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h1 {...p} className={cn('mt-6 mb-4 scroll-mt-20 text-[1.75rem] leading-tight font-bold tracking-tight text-ink', HEADING_ANCHOR_RESET)} />
  ),
  h2: (p: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h2 {...p} className={cn('mt-10 mb-3 scroll-mt-20 border-b border-edge pb-2 text-[1.35rem] leading-snug font-semibold tracking-tight text-ink', HEADING_ANCHOR_RESET)} />
  ),
  h3: (p: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h3 {...p} className={cn('mt-7 mb-2 scroll-mt-20 text-[1.1rem] font-semibold text-ink', HEADING_ANCHOR_RESET)} />
  ),
  h4: (p: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h4 {...p} className={cn('mt-5 mb-1.5 scroll-mt-20 text-base font-semibold text-ink', HEADING_ANCHOR_RESET)} />
  ),
  h5: (p: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h5 {...p} className={cn('mt-4 mb-1 scroll-mt-20 text-sm font-semibold text-ink', HEADING_ANCHOR_RESET)} />
  ),
  h6: (p: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h6 {...p} className="mt-4 mb-1 scroll-mt-20 text-xs font-semibold tracking-wider text-ink-muted uppercase" />
  ),
  p: (p: React.HTMLAttributes<HTMLParagraphElement>) => (
    <p {...p} className="my-3.5 text-[15px] leading-[1.8] text-ink/85 dark:text-ink/80" />
  ),
  a: (p: React.AnchorHTMLAttributes<HTMLAnchorElement>) => {
    const isExternal = typeof p.href === 'string' && /^https?:\/\//.test(p.href);
    return (
      <a
        {...p}
        {...(isExternal ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
        className="font-medium text-teal-600 decoration-teal-500/40 underline-offset-[3px] transition hover:underline dark:text-teal-400"
      >
        {p.children}
        {isExternal && <span aria-hidden className="ml-0.5 inline-block text-[0.7em] align-super">↗</span>}
      </a>
    );
  },
  strong: (p: React.HTMLAttributes<HTMLElement>) => <strong {...p} className="font-semibold text-ink" />,
  em: (p: React.HTMLAttributes<HTMLElement>) => <em {...p} className="text-ink italic" />,
  del: (p: React.HTMLAttributes<HTMLElement>) => <del {...p} className="text-ink-muted line-through" />,
  ul: (p: React.HTMLAttributes<HTMLUListElement>) => (
    <ul {...p} className="my-4 space-y-2 pl-1 text-[15px] leading-[1.75] text-ink/85 dark:text-ink/80 [&>li]:relative [&>li]:pl-6 [&>li]:before:absolute [&>li]:before:left-1.5 [&>li]:before:top-[0.72em] [&>li]:before:h-1.5 [&>li]:before:w-1.5 [&>li]:before:rounded-full [&>li]:before:bg-teal-500/60 [&_ul>li]:before:bg-teal-500/30" />
  ),
  ol: (p: React.HTMLAttributes<HTMLOListElement>) => (
    <ol {...p} className="my-4 list-decimal space-y-2 pl-7 text-[15px] leading-[1.75] text-ink/85 marker:font-mono marker:text-[13px] marker:font-semibold marker:text-teal-500/80 dark:text-ink/80" />
  ),
  li: (p: React.HTMLAttributes<HTMLLIElement>) => <li {...p} className="[&>p]:my-1" />,
  hr: () => (
    <div className="my-10 flex items-center gap-2" role="separator">
      <span className="h-px flex-1 bg-edge" />
      <span className="h-1 w-1 rounded-full bg-edge" />
      <span className="h-px flex-1 bg-edge" />
    </div>
  ),
  code: (p: React.HTMLAttributes<HTMLElement>) => (
    <code {...p} className="rounded-md border border-edge/70 bg-surface-2 px-1.5 py-0.5 font-mono text-[0.82em] font-medium text-teal-600 dark:text-teal-400" />
  ),
  pre: Pre,
  blockquote: AdmonitionQuote,
  img: (p: React.ImgHTMLAttributes<HTMLImageElement>) => (
    <ZoomableImage src={String(p.src ?? '')} alt={p.alt ?? 'Document image'} caption={p.alt || undefined} />
  ),
  table: (p: React.TableHTMLAttributes<HTMLTableElement>) => (
    <div className="my-5 overflow-x-auto rounded-xl border border-edge shadow-sm">
      <table {...p} className="w-full border-collapse text-left text-sm" />
    </div>
  ),
  thead: (p: React.HTMLAttributes<HTMLTableSectionElement>) => (
    <thead {...p} className="bg-surface-2/80 text-ink" />
  ),
  tbody: (p: React.HTMLAttributes<HTMLTableSectionElement>) => (
    <tbody {...p} className="divide-y divide-edge bg-surface" />
  ),
  tr: (p: React.HTMLAttributes<HTMLTableRowElement>) => <tr {...p} className="transition-colors hover:bg-surface-2/40" />,
  th: (p: React.ThHTMLAttributes<HTMLTableCellElement>) => (
    <th {...p} className="border-b border-edge px-4 py-2.5 text-[11px] font-semibold tracking-wide text-ink-muted uppercase" />
  ),
  td: (p: React.TdHTMLAttributes<HTMLTableCellElement>) => (
    <td {...p} className="px-4 py-2.5 text-[13px] leading-relaxed text-ink/85 dark:text-ink/80" />
  ),
  input: (p: React.InputHTMLAttributes<HTMLInputElement>) =>
    p.type === 'checkbox' ? (
      <input {...p} className="mr-1.5 h-3.5 w-3.5 rounded accent-teal-500" readOnly />
    ) : (
      <input {...p} />
    ),
  kbd: (p: React.HTMLAttributes<HTMLElement>) => (
    <kbd {...p} className="rounded border border-edge bg-surface-2 px-1.5 py-0.5 font-mono text-[0.8em] font-semibold text-ink shadow-[0_1.5px_0_var(--psj-border)]" />
  ),
  /* ---------- Fumadocs-inspired custom MDX primitives ---------- */
  Tabs,
  Tab,
  Steps,
  Step,
  Card,
  Cards,
  FileTree,
  FileTreeFile,
  FileTreeFolder,
  Callout,
  Terminal,
  Accordion,
  TypeAlias,
  AutoType,
};

const REMARK_PLUGINS = [remarkGfm, remarkFrontmatter];
const REHYPE_PLUGINS = [rehypeSlug, [rehypeAutolinkHeadings, { behavior: 'wrap' }]];

export default function MDXRenderer({ content, className }: MDXRendererProps) {
  const [Compiled, setCompiled] = useState<MDXComponent | null>(null);
  const [error, setError] = useState<string | null>(null);

  /*
   * Debounce rapid editor keystrokes, but compile IMMEDIATELY when the
   * document itself changes drastically (navigation) so page switches
   * feel instant instead of waiting out the debounce window.
   */
  const [debounced, setDebounced] = useState(content);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(content), 150);
    return () => clearTimeout(t);
  }, [content]);

  useEffect(() => {
    let cancelled = false;

    async function compile(format: 'mdx' | 'md') {
      const mod = await evaluate(debounced, {
        ...(runtime as object),
        format,
        development: false,
        remarkPlugins: REMARK_PLUGINS as never,
        rehypePlugins: REHYPE_PLUGINS as never,
      } as unknown as Parameters<typeof evaluate>[1]);
      return mod.default as MDXComponent;
    }

    (async () => {
      try {
        const Component = await compile('mdx');
        if (!cancelled) {
          setCompiled(() => Component);
          setError(null);
        }
      } catch {
        /* Strict MDX failed (raw {, < etc.) — retry as plain markdown */
        try {
          const Component = await compile('md');
          if (!cancelled) {
            setCompiled(() => Component);
            setError(null);
          }
        } catch (err) {
          if (!cancelled) setError(err instanceof Error ? err.message : 'MDX compile error');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [debounced]);

  const body = useMemo(() => {
    /*
     * Keep the last successfully compiled document mounted while the next
     * one compiles — this removes the skeleton "flash" between navigations
     * and while typing in the live editor. The skeleton only appears on the
     * very first mount, and compile errors overlay WITHOUT unmounting the
     * previous good render.
     */
    if (!Compiled && !error) {
      return (
        <div className="animate-pulse space-y-4 py-2" aria-label="Rendering content">
          <div className="h-7 w-2/3 rounded-md bg-surface-2" />
          <div className="space-y-2.5">
            <div className="h-4 w-full rounded bg-surface-2" />
            <div className="h-4 w-11/12 rounded bg-surface-2" />
            <div className="h-4 w-4/5 rounded bg-surface-2" />
          </div>
          <div className="h-32 w-full rounded-xl bg-surface-2" />
          <div className="space-y-2.5">
            <div className="h-4 w-full rounded bg-surface-2" />
            <div className="h-4 w-3/4 rounded bg-surface-2" />
          </div>
        </div>
      );
    }
    return (
      <>
        {error && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-4" role="alert">
            <p className="text-xs font-semibold text-red-500">MDX compile error — showing last valid render</p>
            <pre className="mt-2 font-mono text-[11px] whitespace-pre-wrap text-red-400">{error}</pre>
          </div>
        )}
        {Compiled && <Compiled components={MDX_COMPONENTS} />}
      </>
    );
  }, [Compiled, error]);

  return <div className={cn('mdx-content', className)}>{body}</div>;
}
