import { createHighlighterCore, type HighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';

/* ------------------------------------------------------------
 * Shiki singleton — fine-grained core bundle with the JavaScript
 * regex engine (no WASM needed, safe for the singlefile build).
 *
 * Default grammars: ts, js, py/python (per requirements), plus
 * the languages used across the docs (bash, sql, json, yaml).
 * ------------------------------------------------------------ */

let highlighterPromise: Promise<HighlighterCore> | null = null;

export const SHIKI_THEME = 'one-dark-pro';

/** Aliases → canonical shiki language ids. */
const LANG_ALIASES: Record<string, string> = {
  ts: 'typescript',
  typescript: 'typescript',
  tsx: 'typescript',
  js: 'javascript',
  javascript: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  py: 'python',
  python: 'python',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  bash: 'bash',
  console: 'bash',
  sql: 'sql',
  sqlite: 'sql',
  json: 'json',
  jsonc: 'json',
  yml: 'yaml',
  yaml: 'yaml',
};

const LOADED_LANGS = new Set(['typescript', 'javascript', 'python', 'bash', 'sql', 'json', 'yaml']);

export function resolveLang(lang: string): string | null {
  const canonical = LANG_ALIASES[lang.toLowerCase()];
  return canonical && LOADED_LANGS.has(canonical) ? canonical : null;
}

export function getHighlighter(): Promise<HighlighterCore> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighterCore({
      themes: [import('shiki/themes/one-dark-pro.mjs')],
      langs: [
        import('shiki/langs/typescript.mjs'),
        import('shiki/langs/javascript.mjs'),
        import('shiki/langs/python.mjs'),
        import('shiki/langs/bash.mjs'),
        import('shiki/langs/sql.mjs'),
        import('shiki/langs/json.mjs'),
        import('shiki/langs/yaml.mjs'),
      ],
      engine: createJavaScriptRegexEngine({ forgiving: true }),
    });
  }
  return highlighterPromise;
}

export interface ShikiToken {
  content: string;
  color?: string;
  fontStyle?: number;
}

/** Highlight code into per-line token arrays. Returns null for unsupported langs. */
export async function highlightCode(code: string, lang: string): Promise<ShikiToken[][] | null> {
  const canonical = resolveLang(lang);
  if (!canonical) return null;
  const highlighter = await getHighlighter();
  const { tokens } = highlighter.codeToTokens(code, {
    lang: canonical as never,
    theme: SHIKI_THEME,
  });
  return tokens.map((line) =>
    line.map((t) => ({ content: t.content, color: t.color, fontStyle: t.fontStyle })),
  );
}
