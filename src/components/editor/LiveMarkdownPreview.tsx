import MDXRenderer from '../document/MDXRenderer';

interface LiveMarkdownPreviewProps {
  content: string;
}

/**
 * Live editor preview — renders through the shared MDX.js pipeline
 * (remark-gfm, remark-frontmatter, rehype-slug, rehype-autolink-headings)
 * so the preview is pixel-identical to the published ArticleView.
 */
export default function LiveMarkdownPreview({ content }: LiveMarkdownPreviewProps) {
  if (!content || !content.trim()) {
    return (
      <div className="p-4 text-xs text-ink-muted italic">
        Nothing to preview... start drafting in the editor.
      </div>
    );
  }
  return <MDXRenderer content={content} />;
}
