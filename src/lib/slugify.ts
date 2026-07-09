/* ============================================================
 * GitHub-compatible slugify — matches GitHub's own URL-slug rules
 * so folder paths, file names, and generated URLs look identical.
 *
 * Rules (GitHub's actual behavior):
 *   - lowercase
 *   - spaces, dots, underscores → hyphens
 *   - strip non-alphanumeric characters EXCEPT hyphens
 *   - collapse consecutive hyphens
 *   - trim leading/trailing hyphens
 *   - empty result → 'untitled'
 *
 * Examples:
 *   "Getting Started"        → "getting-started"
 *   "API Reference (v2.0)"   → "api-reference-v20"
 *   "  Hello  World  "       → "hello-world"
 *   "Café  Docs"            → "caf-docs"
 *   "---  hello --- world"   → "hello-world"
 * ============================================================ */

export function slugify(input: string): string {
  const raw = String(input ?? '');
  const slug = raw
    .toLowerCase()
    // dots, spaces, underscores → hyphens
    .replace(/[.\s_]+/g, '-')
    // strip non-alphanumeric (keep hyphens)
    .replace(/[^a-z0-9-]/g, '')
    // collapse consecutive hyphens
    .replace(/-{2,}/g, '-')
    // trim leading/trailing hyphens
    .replace(/^-+|-+$/g, '');

  return slug || 'untitled';
}

/**
 * Like `slugify`, but preserves path segments — each `/`-separated
 * chunk is slugified independently so "API/Getting Started" stays
 * "api/getting-started" rather than flattening into one segment.
 */
export function slugifyPath(input: string): string {
  return input
    .split('/')
    .map((segment) => slugify(segment))
    .filter(Boolean)
    .join('/') || 'untitled';
}
