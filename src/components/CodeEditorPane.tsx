import React, { useEffect, useMemo, useRef } from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import {
  bracketMatching,
  HighlightStyle,
  syntaxHighlighting,
} from '@codemirror/language';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import { json } from '@codemirror/lang-json';
import { yaml } from '@codemirror/lang-yaml';
import { xml } from '@codemirror/lang-xml';
import { tags } from '@lezer/highlight';
import {
  AlertCircle,
  ArrowDownAZ,
  CheckCircle2,
  Copy,
  Minimize2,
  Redo2,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { DataFormat, ParseErrorInfo, ThemeMode } from '../types/data';
import type { Translations } from '../lib/i18n';

interface CodeEditorPaneProps {
  t: Translations;
  value: string;
  format: DataFormat;
  theme: ThemeMode;
  error?: ParseErrorInfo;
  nodeCount: number;
  canUndo: boolean;
  canRedo: boolean;
  onChange: (nextValue: string) => void;
  onFormatCode: () => void;
  onMinifyCode: () => void;
  onSortKeys: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onCopy: () => void;
  onClear: () => void;
}

const LARGE_EDITOR_THRESHOLD = 400_000;

function getLangExtension(format: DataFormat, isLarge: boolean) {
  if (isLarge) return [];
  switch (format) {
    case 'json':
    case 'jsonl':
      return json();
    case 'yaml':
      return yaml();
    case 'xml':
      return xml();
    default:
      return [];
  }
}

function createEditorTheme(theme: ThemeMode) {
  const isDark = theme === 'dark';
  return EditorView.theme(
    {
      '&': {
        backgroundColor: 'transparent',
        color: isDark ? '#e2e8f0' : '#0f172a',
        height: '100%',
      },
      '.cm-gutters': {
        backgroundColor: isDark ? '#0f141f' : '#f8fafc',
        color: isDark ? '#475569' : '#94a3b8',
        borderRight: `1px solid ${isDark ? '#1e2638' : '#e2e8f0'}`,
      },
      '.cm-activeLineGutter': {
        backgroundColor: isDark ? '#171d2c' : '#eef2f6',
        color: isDark ? '#94a3b8' : '#334155',
      },
      '.cm-activeLine': {
        backgroundColor: isDark ? 'rgba(20, 184, 166, 0.06)' : 'rgba(13, 148, 136, 0.05)',
      },
      '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: isDark ? '#2dd4bf' : '#0d9488',
      },
      '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
        backgroundColor: isDark ? 'rgba(20, 184, 166, 0.25)' : 'rgba(13, 148, 136, 0.2)',
      },
    },
    { dark: isDark },
  );
}

function createHighlightStyle(theme: ThemeMode) {
  const isDark = theme === 'dark';
  return HighlightStyle.define([
    { tag: tags.propertyName, color: isDark ? '#38bdf8' : '#0284c7' },
    { tag: tags.string, color: isDark ? '#34d399' : '#047857' },
    { tag: tags.number, color: isDark ? '#fbbf24' : '#d97706' },
    { tag: tags.bool, color: isDark ? '#c084fc' : '#7c3aed' },
    { tag: tags.null, color: isDark ? '#94a3b8' : '#64748b' },
    { tag: tags.tagName, color: isDark ? '#2dd4bf' : '#0d9488' },
    { tag: tags.attributeName, color: isDark ? '#38bdf8' : '#0284c7' },
    { tag: tags.comment, color: isDark ? '#64748b' : '#94a3b8', fontStyle: 'italic' },
  ]);
}

export const CodeEditorPane: React.FC<CodeEditorPaneProps> = ({
  t,
  value,
  format,
  theme,
  error,
  nodeCount,
  canUndo,
  canRedo,
  onChange,
  onFormatCode,
  onMinifyCode,
  onSortKeys,
  onUndo,
  onRedo,
  onCopy,
  onClear,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const langComp = useRef(new Compartment());
  const themeComp = useRef(new Compartment());
  const highlightComp = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!hostRef.current) return;

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        bracketMatching(),
        highlightSelectionMatches(),
        keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
        langComp.current.of(getLangExtension(format, value.length > LARGE_EDITOR_THRESHOLD)),
        themeComp.current.of(createEditorTheme(theme)),
        highlightComp.current.of(syntaxHighlighting(createHighlightStyle(theme))),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  // Sync external text changes without resetting cursor when identical
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  const isLargeFile = value.length > LARGE_EDITOR_THRESHOLD;
  useEffect(() => {
    viewRef.current?.dispatch({
      effects: langComp.current.reconfigure(getLangExtension(format, isLargeFile)),
    });
  }, [format, isLargeFile]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: [
        themeComp.current.reconfigure(createEditorTheme(theme)),
        highlightComp.current.reconfigure(
          syntaxHighlighting(createHighlightStyle(theme)),
        ),
      ],
    });
  }, [theme]);

  const jumpToError = () => {
    const view = viewRef.current;
    if (!view || !error?.line) return;
    const lineNum = Math.min(Math.max(1, error.line), view.state.doc.lines);
    const lineInfo = view.state.doc.line(lineNum);
    const colOffset = Math.max(0, Math.min((error.column ?? 1) - 1, lineInfo.length));
    const pos = lineInfo.from + colOffset;
    view.dispatch({
      selection: { anchor: pos },
      effects: EditorView.scrollIntoView(pos, { y: 'center' }),
    });
    view.focus();
  };

  const sizeFormatted = useMemo(() => {
    const bytes = new Blob([value]).size;
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  }, [value]);

  return (
    <aside
      className="h-full flex flex-col border-r min-w-0"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Editor Toolbar */}
      <div
        className="h-10 shrink-0 px-2.5 flex items-center justify-between gap-1 border-b"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onFormatCode}
            title={`${t.actions.format} (Ctrl+Shift+F)`}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
            style={{ color: 'var(--text-primary)' }}
          >
            <Sparkles size={13} style={{ color: 'var(--accent-primary)' }} />
            <span>{t.actions.format}</span>
          </button>
          <button
            type="button"
            onClick={onMinifyCode}
            title={t.actions.minify}
            className="p-1.5 rounded-md cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Minimize2 size={13} />
          </button>
          <button
            type="button"
            onClick={onSortKeys}
            title={t.actions.sortKeys}
            className="p-1.5 rounded-md cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ArrowDownAZ size={14} />
          </button>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title={`${t.actions.undo} (Ctrl+Z)`}
            className="p-1.5 rounded-md cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed hover:bg-black/5 dark:hover:bg-white/5"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Undo2 size={13} />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title={t.actions.redo}
            className="p-1.5 rounded-md cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed hover:bg-black/5 dark:hover:bg-white/5"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Redo2 size={13} />
          </button>
          <button
            type="button"
            onClick={onCopy}
            title={t.actions.copy}
            className="p-1.5 rounded-md cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Copy size={13} />
          </button>
          <button
            type="button"
            onClick={onClear}
            title={t.actions.clear}
            className="p-1.5 rounded-md cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
            style={{ color: 'var(--danger)' }}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* CodeMirror Host */}
      <div ref={hostRef} className="flex-1 min-h-0 overflow-hidden" />

      {/* Status & Error Bar */}
      <div
        className="shrink-0 px-3 py-1.5 border-t text-[11px] flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {!value.trim() ? (
          <span style={{ color: 'var(--text-muted)' }}>{t.editor.empty}</span>
        ) : error ? (
          <button
            type="button"
            onClick={jumpToError}
            className="flex items-center gap-1.5 truncate text-left cursor-pointer hover:underline"
            style={{ color: 'var(--danger)' }}
            title={error.message}
          >
            <AlertCircle size={13} className="shrink-0" />
            <span className="truncate font-medium">
              {error.line ? `${t.editor.line} ${error.line}: ` : ''}
              {error.message}
            </span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5" style={{ color: 'var(--type-string)' }}>
            <CheckCircle2 size={13} />
            <span className="font-medium">{t.editor.valid}</span>
          </div>
        )}

        <div
          className="flex items-center gap-2.5 shrink-0 font-mono"
          style={{ color: 'var(--text-muted)' }}
        >
          <span>
            {nodeCount} {t.editor.nodesCount}
          </span>
          <span>{sizeFormatted}</span>
        </div>
      </div>
    </aside>
  );
};
