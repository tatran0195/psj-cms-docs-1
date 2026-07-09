import React from 'react';
import {
  Bold,
  Code2,
  Columns,
  Eye,
  FileCode,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Italic,
  Link,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Table2,
  TerminalSquare,
  Undo2,
} from 'lucide-react';
import { cn } from '../../utils/cn';

interface FormattingRibbonProps {
  onInsert: (snippet: string) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  layoutMode?: 'split' | 'editor' | 'preview';
  onLayoutModeChange?: (mode: 'split' | 'editor' | 'preview') => void;
}

const ITEMS: { label: string; icon: React.ReactNode; snippet: string; title?: string }[] = [
  { label: 'H1', icon: <Heading1 className="h-3.5 w-3.5" strokeWidth={2} />, snippet: '# ', title: 'Heading 1' },
  { label: 'H2', icon: <Heading2 className="h-3.5 w-3.5" strokeWidth={2} />, snippet: '## ', title: 'Heading 2' },
  { label: 'H3', icon: <Heading3 className="h-3.5 w-3.5" strokeWidth={2} />, snippet: '### ', title: 'Heading 3' },
  { label: 'H4', icon: <Heading4 className="h-3.5 w-3.5" strokeWidth={2} />, snippet: '#### ', title: 'Heading 4' },
  { label: 'Bold', icon: <Bold className="h-3.5 w-3.5" strokeWidth={2} />, snippet: '****', title: 'Bold (Ctrl+B)' },
  { label: 'Italic', icon: <Italic className="h-3.5 w-3.5" strokeWidth={2} />, snippet: '__', title: 'Italic (Ctrl+I)' },
  { label: 'Strike', icon: <Minus className="h-3.5 w-3.5" strokeWidth={2} />, snippet: '~~', title: 'Strikethrough' },
  { label: 'List', icon: <List className="h-3.5 w-3.5" strokeWidth={2} />, snippet: '- ', title: 'Bullet List' },
  { label: 'Numbered', icon: <ListOrdered className="h-3.5 w-3.5" strokeWidth={2} />, snippet: '1. ', title: 'Numbered List' },
  { label: 'Code', icon: <Code2 className="h-3.5 w-3.5" strokeWidth={2} />, snippet: '``', title: 'Inline Code' },
  { label: 'Code Block', icon: <TerminalSquare className="h-3.5 w-3.5" strokeWidth={2} />, snippet: '```bash\n\n```', title: 'Code Block' },
  { label: 'Link', icon: <Link className="h-3.5 w-3.5" strokeWidth={2} />, snippet: '[...](...)', title: 'Insert Link (Ctrl+K)' },
  { label: 'Table', icon: <Table2 className="h-3.5 w-3.5" strokeWidth={2} />, snippet: '| Col 1 | Col 2 |\n| ------ | ------ |\n| Data | Data |', title: 'Insert Table' },
  { label: 'Quote', icon: <Quote className="h-3.5 w-3.5" strokeWidth={2} />, snippet: '> NOTE: ', title: 'Admonition Callout Box' },
];

export default function FormattingRibbon({
  onInsert,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  layoutMode = 'split',
  onLayoutModeChange,
}: FormattingRibbonProps) {
  return (
    <div
      role="toolbar"
      aria-label="Formatting controls"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-edge bg-surface p-1.5 w-full"
    >
      <div className="flex flex-wrap items-center gap-1">
        {/* Undo / Redo controls */}
        {onUndo && (
          <button
            type="button"
            title="Undo (Ctrl+Z)"
            onClick={onUndo}
            disabled={!canUndo}
            className="inline-grid h-7 w-7 place-items-center rounded-md text-ink-muted transition hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Undo"
          >
            <Undo2 className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        )}
        {onRedo && (
          <button
            type="button"
            title="Redo (Ctrl+Shift+Z / Ctrl+Y)"
            onClick={onRedo}
            disabled={!canRedo}
            className="inline-grid h-7 w-7 place-items-center rounded-md text-ink-muted transition hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Redo"
          >
            <Redo2 className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        )}

        {/* Divider */}
        {(onUndo || onRedo) && <span className="mx-1 h-4 w-px bg-edge" />}

        {/* Formatting buttons */}
        {ITEMS.map((item) => (
          <button
            key={item.label}
            type="button"
            title={item.title ?? item.label}
            onClick={() => onInsert(item.snippet)}
            className="inline-grid h-7 w-7 place-items-center rounded-md text-ink-muted transition hover:bg-surface-2 hover:text-ink"
            aria-label={`Insert ${item.label}`}
          >
            {item.icon}
          </button>
        ))}
      </div>

      {/* Layout switcher */}
      {onLayoutModeChange && (
        <div className="flex items-center gap-0.5 rounded-md border border-edge bg-surface-2 p-0.5">
          <button
            type="button"
            title="Split Screen (Editor + Live Preview)"
            onClick={() => onLayoutModeChange('split')}
            className={cn(
              'inline-flex h-6 items-center gap-1 rounded px-2 text-[11px] font-medium transition',
              layoutMode === 'split' ? 'bg-surface text-teal-600 shadow-xs dark:text-teal-400' : 'text-ink-muted hover:text-ink'
            )}
          >
            <Columns className="h-3 w-3" strokeWidth={2} />
            <span className="hidden md:inline">Split</span>
          </button>
          <button
            type="button"
            title="Editor Only"
            onClick={() => onLayoutModeChange('editor')}
            className={cn(
              'inline-flex h-6 items-center gap-1 rounded px-2 text-[11px] font-medium transition',
              layoutMode === 'editor' ? 'bg-surface text-teal-600 shadow-xs dark:text-teal-400' : 'text-ink-muted hover:text-ink'
            )}
          >
            <FileCode className="h-3 w-3" strokeWidth={2} />
            <span className="hidden md:inline">Source</span>
          </button>
          <button
            type="button"
            title="Preview Only"
            onClick={() => onLayoutModeChange('preview')}
            className={cn(
              'inline-flex h-6 items-center gap-1 rounded px-2 text-[11px] font-medium transition',
              layoutMode === 'preview' ? 'bg-surface text-teal-600 shadow-xs dark:text-teal-400' : 'text-ink-muted hover:text-ink'
            )}
          >
            <Eye className="h-3 w-3" strokeWidth={2} />
            <span className="hidden md:inline">Preview</span>
          </button>
        </div>
      )}
    </div>
  );
}
