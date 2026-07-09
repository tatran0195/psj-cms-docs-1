import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Save, RotateCcw, FileImage, Keyboard, CheckCircle2 } from 'lucide-react';
import FormattingRibbon from './FormattingRibbon';
import LiveMarkdownPreview from './LiveMarkdownPreview';
import { cn } from '../../utils/cn';

interface SplitScreenEditorProps {
  path: string;
  initialContent: string;
  locale?: string;
  onSave: (content: string, message: string) => void;
  onRevert: () => void;
  readOnly?: boolean;
}

export default function SplitScreenEditor({
  path,
  initialContent,
  locale,
  onSave,
  onRevert,
  readOnly = false,
}: SplitScreenEditorProps) {
  const [content, setContent] = useState(initialContent);

  /* Reload editor content when locale or path changes (user switches
     language while the editor is open — the left panel must show the
     raw markdown of the newly selected locale from the DB). */
  useEffect(() => {
    setContent(initialContent);
    setUndoStack([]);
    setRedoStack([]);
  }, [initialContent, locale, path]);
  const [message, setMessage] = useState('');
  const [layoutMode, setLayoutMode] = useState<'split' | 'editor' | 'preview'>('split');
  
  // Custom Undo / Redo stacks
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [shortcutFeedback, setShortcutFeedback] = useState<string | null>(null);

  const leftRef = useRef<HTMLTextAreaElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);

  /* Dual-pane scroll sync when in split mode */
  useEffect(() => {
    if (layoutMode !== 'split') return;
    const left = leftRef.current;
    const right = rightRef.current;
    if (!left || !right) return;

    const onScroll = () => {
      const denom = left.scrollHeight - left.clientHeight;
      if (denom <= 0) return;
      const ratio = left.scrollTop / denom;
      right.scrollTop = ratio * (right.scrollHeight - right.clientHeight);
    };
    left.addEventListener('scroll', onScroll);
    return () => left.removeEventListener('scroll', onScroll);
  }, [layoutMode]);

  /* Temporary shortcut feedback toast */
  const triggerFeedback = (label: string) => {
    setShortcutFeedback(label);
    setTimeout(() => setShortcutFeedback((curr) => (curr === label ? null : curr)), 1500);
  };

  /* Helper to update content while saving to undo history */
  const modifyContent = useCallback((newContent: string, actionLabel?: string) => {
    if (newContent === content) return;
    setUndoStack((prev) => [...prev.slice(-49), content]);
    setRedoStack([]);
    setContent(newContent);
    if (actionLabel) triggerFeedback(actionLabel);
  }, [content]);

  /* Undo execution */
  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    const newUndo = undoStack.slice(0, -1);
    setRedoStack((curr) => [content, ...curr]);
    setUndoStack(newUndo);
    setContent(prev);
    triggerFeedback('Undo (Ctrl+Z)');
  }, [content, undoStack]);

  /* Redo execution */
  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[0];
    const newRedo = redoStack.slice(1);
    setUndoStack((curr) => [...curr, content]);
    setRedoStack(newRedo);
    setContent(next);
    triggerFeedback('Redo (Ctrl+Y)');
  }, [content, redoStack]);

  /* Ribbon formatting insertion */
  const handleInsert = (snippet: string) => {
    const ta = leftRef.current;
    if (!ta) {
      modifyContent(content + snippet);
      return;
    }
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selectedText = content.slice(start, end);
    let inserted = snippet;

    // Smart wrapping for bold/italic/code if text is selected
    if (selectedText) {
      if (snippet === '****') inserted = `**${selectedText}**`;
      else if (snippet === '__') inserted = `_${selectedText}_`;
      else if (snippet === '~~') inserted = `~${selectedText}~`;
      else if (snippet === '``') inserted = `\`${selectedText}\``;
      else if (snippet === '[...](...)') inserted = `[${selectedText}](url)`;
      else inserted = snippet + selectedText;
    }

    const newContent = content.slice(0, start) + inserted + content.slice(end);
    modifyContent(newContent);

    setTimeout(() => {
      ta.focus();
      const newCursor = start + (selectedText ? inserted.length : Math.floor(snippet.length / 2));
      ta.setSelectionRange(newCursor, newCursor);
    }, 0);
  };

  /* Drag and drop image upload */
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      const md = `![${file.name}](${url})`;
      modifyContent(content + '\n\n' + md, 'Uploaded Image Blob');
    }
  };

  /* Keyboard Shortcuts inside textarea */
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const isCmdOrCtrl = e.metaKey || e.ctrlKey;

    if (readOnly) {
      e.preventDefault();
      return;
    }

    // Undo: Ctrl+Z
    if (isCmdOrCtrl && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) {
        handleRedo();
      } else {
        handleUndo();
      }
      return;
    }

    // Redo: Ctrl+Y or Ctrl+Shift+Z
    if (isCmdOrCtrl && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
      e.preventDefault();
      handleRedo();
      return;
    }

    // Save: Ctrl+S
    if (isCmdOrCtrl && e.key.toLowerCase() === 's') {
      e.preventDefault();
      const defaultMsg = message.trim() || `Update ${path.split('/').pop() ?? 'document'}`;
      if (!message.trim()) setMessage(defaultMsg);
      onSave(content, defaultMsg);
      return;
    }

    // Bold: Ctrl+B
    if (isCmdOrCtrl && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      handleInsert('****');
      triggerFeedback('Bold (Ctrl+B)');
      return;
    }

    // Italic: Ctrl+I
    if (isCmdOrCtrl && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      handleInsert('__');
      triggerFeedback('Italic (Ctrl+I)');
      return;
    }

    // Link: Ctrl+K
    if (isCmdOrCtrl && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      handleInsert('[...](...)');
      triggerFeedback('Link (Ctrl+K)');
      return;
    }

    // Cycle layout mode: Ctrl+E
    if (isCmdOrCtrl && e.key.toLowerCase() === 'e') {
      e.preventDefault();
      const modes: ('split' | 'editor' | 'preview')[] = ['split', 'editor', 'preview'];
      const nextIdx = (modes.indexOf(layoutMode) + 1) % modes.length;
      setLayoutMode(modes[nextIdx]);
      triggerFeedback(`Layout: ${modes[nextIdx].toUpperCase()}`);
      return;
    }

    // Tab key: Insert 2 spaces
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const ta = leftRef.current;
      if (!ta) return;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const newContent = content.slice(0, start) + '  ' + content.slice(end);
      setContent(newContent);
      setTimeout(() => {
        ta.selectionStart = ta.selectionEnd = start + 2;
      }, 0);
      return;
    }
  };

  return (
    <div className="flex h-full flex-col relative">
      {/* Top formatting ribbon bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge px-4 py-2 bg-surface/80 backdrop-blur-xs">
        <FormattingRibbon
          onInsert={handleInsert}
          onUndo={readOnly ? undefined : handleUndo}
          onRedo={readOnly ? undefined : handleRedo}
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          layoutMode={layoutMode}
          onLayoutModeChange={readOnly ? undefined : setLayoutMode}
        />
        <div className="flex items-center gap-2 text-[11px] text-ink-muted ml-auto">
          <span className="hidden sm:inline">Editing</span>
          <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-teal-600 dark:text-teal-400 font-medium">
            {path}
          </code>
        </div>
      </div>

      {/* Editor & Preview layout area */}
      <div
        className={cn(
          'flex-1 overflow-hidden',
          layoutMode === 'split' && 'grid grid-cols-1 lg:grid-cols-2',
          layoutMode === 'editor' && 'block',
          layoutMode === 'preview' && 'block'
        )}
      >
        {/* Source editor pane */}
        {(layoutMode === 'split' || layoutMode === 'editor') && (
          <div className={cn('relative h-full overflow-hidden', layoutMode === 'split' && 'border-r border-edge')}>
            <textarea
              ref={leftRef}
              value={content}
              onChange={(e) => modifyContent(e.target.value)}
              onKeyDown={handleKeyDown}
              onDrop={handleDrop}
              disabled={readOnly}
              placeholder="Start typing Markdown… (Use Ctrl+Z to undo, Ctrl+B for bold, Ctrl+S to save)"
              className={cn(
                'h-full w-full resize-none border-0 bg-surface-2 p-5 font-mono text-[13px] leading-relaxed outline-none',
                readOnly ? 'cursor-not-allowed text-ink-muted/70' : 'text-ink',
              )}
              spellCheck={false}
            />
            <div
              className="absolute top-3 right-3 flex items-center gap-1.5 rounded-md border border-edge bg-surface/90 px-2 py-1 font-mono text-[10px] text-ink-muted shadow-sm"
              aria-label="Drop image to upload"
            >
              <FileImage className="h-3 w-3 text-teal-500" strokeWidth={2} />
              Drag & drop image
            </div>
          </div>
        )}

        {/* Live preview pane */}
        {(layoutMode === 'split' || layoutMode === 'preview') && (
          <div ref={rightRef} className="h-full overflow-y-auto p-6 bg-app">
            <div className="mb-3 flex items-center justify-between border-b border-edge pb-2 text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
              <span>Live Synchronized Preview</span>
              <span className="font-mono text-[10px] text-teal-500 font-normal">React 19 / Shiki Hydration</span>
            </div>
            <div className="max-w-4xl">
              <LiveMarkdownPreview content={content} />
            </div>
          </div>
        )}
      </div>

      {/* Sticky footer commit & shortcut bar */}
      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-edge bg-surface px-4 py-3 shadow-lg">
        {/* Shortcut guide pill */}
        <div className="hidden items-center gap-1.5 rounded-full border border-edge bg-surface-2 px-3 py-1 text-[11px] text-ink-muted xl:flex shrink-0">
          <Keyboard className="h-3.5 w-3.5 text-teal-500" strokeWidth={1.75} />
          <span><strong className="text-ink font-mono">⌘Z</strong> Undo</span>
          <span>·</span>
          <span><strong className="text-ink font-mono">⌘Shift+Z</strong> Redo</span>
          <span>·</span>
          <span><strong className="text-ink font-mono">⌘S</strong> Save</span>
          <span>·</span>
          <span><strong className="text-ink font-mono">⌘E</strong> View</span>
        </div>

        {/* Commit message input */}
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Commit message (e.g., Update Docker installation steps)... press Ctrl+S to save"
          className="flex-1 min-w-[200px] rounded-lg border border-edge bg-surface-2 px-3.5 py-1.5 font-mono text-xs text-ink placeholder:text-ink-muted/60 focus:border-teal-500/60 focus:ring-2 focus:ring-teal-500/20 focus:outline-none transition"
        />

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRevert}
            disabled={readOnly}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-edge bg-surface px-3 text-xs font-medium text-ink-muted transition hover:border-amber-500/50 hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="hidden sm:inline">Revert</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const finalMsg = message.trim() || `Update ${path.split('/').pop() ?? 'document'}`;
              onSave(content, finalMsg);
            }}
            disabled={readOnly || !message.trim()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-gradient-to-r from-teal-500 to-blue-500 px-4 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 shadow-xs"
          >
            <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Save & Commit</span>
          </button>
        </div>
      </div>

      {/* Floating shortcut feedback popup */}
      {shortcutFeedback && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full border border-teal-500/40 bg-surface px-3.5 py-1.5 text-xs font-medium text-ink shadow-lg animate-fade-in backdrop-blur-sm">
          <CheckCircle2 className="h-3.5 w-3.5 text-teal-500" strokeWidth={2} />
          <span>{shortcutFeedback}</span>
        </div>
      )}
    </div>
  );
}
