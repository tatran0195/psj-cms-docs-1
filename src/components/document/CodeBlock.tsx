import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, WrapText } from 'lucide-react';
import { cn } from '../../utils/cn';
import { highlightCode, resolveLang, type ShikiToken } from '../../lib/shiki';

interface CodeBlockProps {
  code: string;
  language: string;
  filename?: string;
}

/* Shiki fontStyle bitmask */
const FONT_ITALIC = 1;
const FONT_BOLD = 2;
const FONT_UNDERLINE = 4;

/**
 * CodeBlock — Shiki-powered syntax highlighting (one-dark-pro).
 * Supported grammars: ts/tsx, js/jsx, py/python, bash/sh, sql, json, yaml.
 * Unsupported languages render as clean plain text with the same chrome.
 */
export default function CodeBlock({ code, language, filename }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [wrap, setWrap] = useState(false);
  const [tokens, setTokens] = useState<ShikiToken[][] | null>(null);

  const lines = useMemo(() => code.split('\n'), [code]);
  const showLineNumbers = lines.length > 1;
  const isSupported = resolveLang(language) !== null;

  /* Highlight asynchronously; keep plain text visible until tokens arrive. */
  useEffect(() => {
    let cancelled = false;
    setTokens(null);
    if (!isSupported) return;
    highlightCode(code, language)
      .then((result) => {
        if (!cancelled) setTokens(result);
      })
      .catch(() => {
        if (!cancelled) setTokens(null);
      });
    return () => {
      cancelled = true;
    };
  }, [code, language, isSupported]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      /* clipboard unavailable */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <figure className="group my-5 overflow-hidden rounded-xl border border-slate-800/80 bg-[#0b1120] shadow-sm">
      {/* Header bar */}
      <figcaption className="flex h-9 items-center gap-2 border-b border-slate-800/80 bg-slate-900/40 px-3.5">
        <span className="flex gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
        </span>
        <span className="ml-1 font-mono text-[11px] text-slate-400">
          {filename ?? (
            <span className="rounded bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-teal-400 uppercase">
              {language}
            </span>
          )}
        </span>
        {isSupported && !tokens && (
          <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal-500/60" title="Highlighting…" />
        )}
        <span className="ml-auto flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            type="button"
            onClick={() => setWrap((w) => !w)}
            aria-label={wrap ? 'Disable line wrap' : 'Enable line wrap'}
            aria-pressed={wrap}
            className={cn(
              'rounded-md p-1.5 transition',
              wrap ? 'bg-slate-800 text-teal-400' : 'text-slate-500 hover:bg-slate-800 hover:text-slate-300',
            )}
          >
            <WrapText className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={copy}
            aria-label={copied ? 'Code copied' : 'Copy code to clipboard'}
            className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" strokeWidth={2} />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" strokeWidth={2} /> Copy
              </>
            )}
          </button>
        </span>
      </figcaption>

      {/* Code body */}
      <pre className={cn('overflow-x-auto p-4 font-mono text-[12.5px] leading-[1.7]', wrap && 'whitespace-pre-wrap')}>
        <code>
          {(tokens ?? lines.map((l) => [{ content: l } as ShikiToken])).map((lineTokens, i) => (
            <div key={i} className="flex">
              {showLineNumbers && (
                <span className="w-8 shrink-0 pr-4 text-right text-slate-600/80 select-none">{i + 1}</span>
              )}
              <span className={cn('flex-1 text-slate-200', !wrap && 'whitespace-pre')}>
                {lineTokens.length === 0
                  ? ' '
                  : lineTokens.map((token, j) => (
                      <span
                        key={j}
                        style={{
                          color: token.color,
                          fontStyle: token.fontStyle && token.fontStyle & FONT_ITALIC ? 'italic' : undefined,
                          fontWeight: token.fontStyle && token.fontStyle & FONT_BOLD ? 600 : undefined,
                          textDecoration:
                            token.fontStyle && token.fontStyle & FONT_UNDERLINE ? 'underline' : undefined,
                        }}
                      >
                        {token.content}
                      </span>
                    ))}
              </span>
            </div>
          ))}
        </code>
      </pre>
    </figure>
  );
}
