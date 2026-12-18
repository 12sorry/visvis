import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  DataFormat,
  LayoutDirection,
  Locale,
  PathSegment,
  ThemeMode,
  ViewMode,
} from './types/data';
import { detectInitialLocale, translations } from './lib/i18n';
import {
  detectFormat,
  FORMAT_META,
  parseData,
  sortKeysDeep,
  stringifyData,
} from './lib/formats';
import { SAMPLES, type SampleDataset } from './lib/samples';
import {
  addEntryAtPath,
  deleteAtPath,
  parsePrimitiveInput,
  renameKeyAtPath,
  setValueAtPath,
} from './lib/pathUtils';
import { buildGraph, computeAutoCollapsedIds } from './lib/graphBuilder';
import {
  downloadTextFile,
  exportSvgAsRaster,
  generateDiagramSvg,
} from './lib/exportDiagram';
import { decodeShareHash, encodeShareHash } from './lib/shareUrl';
import { Header } from './components/Header';
import { CodeEditorPane } from './components/CodeEditorPane';
import { GraphCanvas } from './components/GraphCanvas';
import { NodeInspector } from './components/NodeInspector';
import { TreeView } from './components/TreeView';
import { TableView } from './components/TableView';
import { ToolsModal } from './components/ToolsModal';
import { ImportUrlModal } from './components/ImportUrlModal';
import { ExportModal } from './components/ExportModal';
import { SupportModal } from './components/SupportModal';

const STORAGE_KEYS = {
  text: 'visvis.v1.text',
  format: 'visvis.v1.format',
  theme: 'visvis.v1.theme',
  locale: 'visvis.v1.locale',
  direction: 'visvis.v1.direction',
};

const DIRECTIONS: LayoutDirection[] = ['LR', 'TB', 'RL', 'BT'];

const MAX_LOCALSTORAGE_TEXT_CHARS = 1_500_000;

function safeSetLocalStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore QuotaExceededError or private browsing storage restrictions
  }
}

function getInitialTheme(): ThemeMode {
  const saved = localStorage.getItem(STORAGE_KEYS.theme);
  if (saved === 'light' || saved === 'dark') return saved;
  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'dark';
}

export function App() {
  const [locale, setLocale] = useState<Locale>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.locale);
    return saved === 'ru' || saved === 'en' ? saved : detectInitialLocale();
  });
  const t = translations[locale];

  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [format, setFormat] = useState<DataFormat>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.format) as DataFormat | null;
    return saved && saved in FORMAT_META ? saved : 'json';
  });
  const [rawText, setRawText] = useState<string>(
    () => localStorage.getItem(STORAGE_KEYS.text) ?? SAMPLES[0].content,
  );
  const [history, setHistory] = useState<{ past: string[]; future: string[] }>({
    past: [],
    future: [],
  });

  const [viewMode, setViewMode] = useState<ViewMode>('graph');
  const [editorOpen, setEditorOpen] = useState(true);
  const [editorWidth, setEditorWidth] = useState(400);
  const [direction, setDirection] = useState<LayoutDirection>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.direction) as LayoutDirection | null;
    return saved && DIRECTIONS.includes(saved) ? saved : 'LR';
  });

  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [autoCollapsedNotice, setAutoCollapsedNotice] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [focusPath, setFocusPath] = useState<PathSegment[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [highlightedNodeIds, setHighlightedNodeIds] = useState<Set<string>>(new Set());

  const [toolsOpen, setToolsOpen] = useState(false);
  const [urlModalOpen, setUrlModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  // Apply theme to document root & persist preferences safely
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    safeSetLocalStorage(STORAGE_KEYS.theme, theme);
  }, [theme]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.locale, locale);
  }, [locale]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.format, format);
  }, [format]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.direction, direction);
  }, [direction]);

  useEffect(() => {
    if (rawText.length <= MAX_LOCALSTORAGE_TEXT_CHARS) {
      safeSetLocalStorage(STORAGE_KEYS.text, rawText);
    }
  }, [rawText]);

  // Hydrate from URL hash if present (#v1= or #v1z=)
  useEffect(() => {
    if (!window.location.hash) return;
    decodeShareHash(window.location.hash).then((payload) => {
      if (payload && payload.text) {
        setFormat(payload.format);
        setRawText(payload.text);
      }
    });
  }, []);

  // Adaptive debounced parsing so typing remains smooth even on multi-MB files
  const [debouncedText, setDebouncedText] = useState(rawText);
  useEffect(() => {
    const delay = rawText.length > 500_000 ? 450 : 140;
    const id = window.setTimeout(() => setDebouncedText(rawText), delay);
    return () => window.clearTimeout(id);
  }, [rawText]);

  const parsed = useMemo(
    () => parseData(debouncedText, format),
    [debouncedText, format],
  );

  // Keep last valid parsed data when user has a temporary syntax typo while typing
  const lastValidDataRef = useRef<unknown>(undefined);
  if (parsed.ok) {
    lastValidDataRef.current = parsed.data;
  }
  const activeData = parsed.ok ? parsed.data : lastValidDataRef.current;

  // Auto-collapse very large payloads when structure changes substantially
  const dataFingerprintRef = useRef<string>('');
  useEffect(() => {
    if (!parsed.ok || parsed.data === undefined) return;
    const len = debouncedText.length;
    const key = `${format}:${len > 15000 ? `large:${len}` : 'normal'}`;
    if (len > 25000 && dataFingerprintRef.current !== key) {
      const auto = computeAutoCollapsedIds(parsed.data, 120);
      if (auto.size > 0) {
        setCollapsedIds(auto);
        setAutoCollapsedNotice(true);
      }
    }
    dataFingerprintRef.current = key;
  }, [parsed.ok, parsed.data, debouncedText.length, format]);

  const commitTextChange = useCallback((nextText: string, recordHistory = true) => {
    setRawText((prev) => {
      if (prev === nextText) return prev;
      if (recordHistory) {
        const maxHistory = nextText.length > 300_000 ? 4 : 49;
        setHistory((h) => ({
          past: [...h.past.slice(-maxHistory), prev],
          future: [],
        }));
      }
      return nextText;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      setRawText((curr) => {
        h.future = [curr, ...h.future.slice(0, 49)];
        return previous;
      });
      return {
        past: h.past.slice(0, -1),
        future: h.future,
      };
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      setRawText((curr) => {
        h.past = [...h.past.slice(-49), curr];
        return next;
      });
      return {
        past: h.past,
        future: h.future.slice(1),
      };
    });
  }, []);

  const applyDataMutation = useCallback(
    (mutator: (curr: unknown) => unknown) => {
      if (activeData === undefined) return;
      const nextData = mutator(activeData);
      try {
        const nextText = stringifyData(nextData, format, { pretty: true });
        commitTextChange(nextText, true);
        showToast(t.toasts.updatedNode);
      } catch {
        // Fallback to JSON if target format cannot serialize mutation
        const jsonText = JSON.stringify(nextData, null, 2);
        setFormat('json');
        commitTextChange(jsonText, true);
      }
    },
    [activeData, format, commitTextChange, showToast, t.toasts.updatedNode],
  );

  const handleEditPrimitive = useCallback(
    (path: PathSegment[], rawInput: string) => {
      const typed = parsePrimitiveInput(rawInput);
      applyDataMutation((curr) => setValueAtPath(curr, path, typed));
    },
    [applyDataMutation],
  );

  const handleRenameKey = useCallback(
    (parentPath: PathSegment[], oldKey: string, newKey: string) => {
      applyDataMutation((curr) => renameKeyAtPath(curr, parentPath, oldKey, newKey));
    },
    [applyDataMutation],
  );

  const handleAddEntry = useCallback(
    (parentPath: PathSegment[], key: string | undefined, rawValue: string) => {
      const typed = parsePrimitiveInput(rawValue || 'value');
      applyDataMutation((curr) => addEntryAtPath(curr, parentPath, key, typed));
    },
    [applyDataMutation],
  );

  const handleQuickAdd = useCallback(
    (path: PathSegment[]) => {
      applyDataMutation((curr) => addEntryAtPath(curr, path, undefined, 'new_value'));
    },
    [applyDataMutation],
  );

  const handleDeletePath = useCallback(
    (path: PathSegment[]) => {
      applyDataMutation((curr) => deleteAtPath(curr, path));
      setSelectedNodeId(null);
    },
    [applyDataMutation],
  );

  // Build graph
  const graph = useMemo(() => {
    if (activeData === undefined) {
      return { nodes: [], edges: [], totalNodesInData: 0, autoCollapsedCount: 0 };
    }
    return buildGraph(activeData, {
      direction,
      collapsedIds,
      searchQuery,
      highlightedNodeIds,
      focusPath,
    });
  }, [activeData, direction, collapsedIds, searchQuery, highlightedNodeIds, focusPath]);

  const matchNodeIds = useMemo(
    () => graph.nodes.filter((n) => n.data.isSearchMatch).map((n) => n.id),
    [graph.nodes],
  );

  const activeMatchNodeId =
    matchNodeIds.length > 0
      ? matchNodeIds[((activeMatchIndex % matchNodeIds.length) + matchNodeIds.length) % matchNodeIds.length]
      : undefined;

  const nodesWithActiveMatch = useMemo(
    () =>
      graph.nodes.map((n) =>
        n.id === activeMatchNodeId
          ? { ...n, data: { ...n.data, isActiveSearchMatch: true } }
          : n,
      ),
    [graph.nodes, activeMatchNodeId],
  );

  const selectedNode = useMemo(
    () => nodesWithActiveMatch.find((n) => n.id === selectedNodeId) ?? null,
    [nodesWithActiveMatch, selectedNodeId],
  );

  const handleChangeFormat = (nextFormat: DataFormat) => {
    if (nextFormat === format) return;
    if (parsed.ok && parsed.data !== undefined) {
      try {
        const converted = stringifyData(parsed.data, nextFormat, { pretty: true });
        setFormat(nextFormat);
        commitTextChange(converted, true);
        showToast(`${t.editor.formatSwitchConverted} ${FORMAT_META[nextFormat].label}`);
        return;
      } catch {
        // Switch format directly if conversion fails
      }
    }
    setFormat(nextFormat);
  };

  const handleFormatCode = useCallback(() => {
    if (!parsed.ok || parsed.data === undefined) return;
    const formatted = stringifyData(parsed.data, format, { pretty: true });
    commitTextChange(formatted, true);
    showToast(t.toasts.formatted);
  }, [parsed, format, commitTextChange, showToast, t.toasts.formatted]);

  const handleMinifyCode = useCallback(() => {
    if (!parsed.ok || parsed.data === undefined) return;
    const minified = stringifyData(parsed.data, format, { pretty: false });
    commitTextChange(minified, true);
    showToast(t.toasts.minified);
  }, [parsed, format, commitTextChange, showToast, t.toasts.minified]);

  const handleSortKeys = useCallback(() => {
    if (!parsed.ok || parsed.data === undefined) return;
    const sorted = sortKeysDeep(parsed.data);
    const out = stringifyData(sorted, format, { pretty: true });
    commitTextChange(out, true);
    showToast(t.toasts.sorted);
  }, [parsed, format, commitTextChange, showToast, t.toasts.sorted]);

  const handleCopyText = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(t.toasts.copied);
      } catch {
        // Ignore clipboard errors in restricted contexts
      }
    },
    [showToast, t.toasts.copied],
  );

  const handleLoadRawContent = useCallback(
    (text: string, filename?: string) => {
      const detected = detectFormat(text, filename);
      setFormat(detected);
      // Pre-compute auto-collapse synchronously for large files so first render never stalls
      if (text.length > 25_000) {
        const quickParsed = parseData(text, detected);
        if (quickParsed.ok && quickParsed.data !== undefined) {
          const auto = computeAutoCollapsedIds(quickParsed.data, 120);
          setCollapsedIds(auto);
          setAutoCollapsedNotice(auto.size > 0);
        } else {
          setCollapsedIds(new Set());
          setAutoCollapsedNotice(false);
        }
      } else {
        setCollapsedIds(new Set());
        setAutoCollapsedNotice(false);
      }
      setFocusPath([]);
      setSelectedNodeId(null);
      setHighlightedNodeIds(new Set());
      setDebouncedText(text);
      commitTextChange(text, text.length <= 1_000_000);
    },
    [commitTextChange],
  );

  const handleUploadFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        handleLoadRawContent(reader.result, file.name);
        showToast(`${t.toasts.fileLoaded}: ${file.name}`);
      }
    };
    reader.readAsText(file);
  };

  const handleLoadSample = (sample: SampleDataset) => {
    setFormat(sample.format);
    setCollapsedIds(new Set());
    setAutoCollapsedNotice(false);
    setFocusPath([]);
    setSelectedNodeId(null);
    setHighlightedNodeIds(new Set());
    commitTextChange(sample.content, true);
  };

  const handleQuickExportSvg = () => {
    const { svg } = generateDiagramSvg(nodesWithActiveMatch, graph.edges, {
      theme,
      bgOption: 'theme',
      direction,
    });
    downloadTextFile(svg, 'visvis-diagram.svg', 'image/svg+xml;charset=utf-8');
    showToast(t.toasts.exported);
  };

  const handleQuickExportRaster = async (imgFmt: 'png' | 'jpeg') => {
    const { svg, width, height } = generateDiagramSvg(nodesWithActiveMatch, graph.edges, {
      theme,
      bgOption: 'theme',
      direction,
    });
    await exportSvgAsRaster(
      svg,
      width,
      height,
      imgFmt,
      `visvis-diagram.${imgFmt}`,
      2,
      theme === 'dark' ? '#0b0e14' : '#f6f7f9',
    );
    showToast(t.toasts.exported);
  };

  const handleShareLink = async () => {
    const hash = await encodeShareHash({ format, text: rawText });
    const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);
    await navigator.clipboard?.writeText(fullUrl).catch(() => {});
    showToast(t.toasts.shareCopied);
  };

  // Global keyboard shortcuts (Ctrl+Shift+F format, Ctrl+Z undo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        handleFormatCode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleFormatCode]);

  // Split pane drag resizing
  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = editorWidth;
    const onMove = (moveEvent: MouseEvent) => {
      const next = Math.min(700, Math.max(260, startW + (moveEvent.clientX - startX)));
      setEditorWidth(next);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFile(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        const file = e.dataTransfer.files?.[0];
        if (file) handleUploadFile(file);
      }}
    >
      <Header
        t={t}
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === 'ru' ? 'en' : 'ru'))}
        theme={theme}
        onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
        format={format}
        onChangeFormat={handleChangeFormat}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        editorOpen={editorOpen}
        onToggleEditor={() => setEditorOpen((v) => !v)}
        onUploadFile={handleUploadFile}
        onOpenUrlModal={() => setUrlModalOpen(true)}
        onLoadSample={handleLoadSample}
        onOpenToolsModal={() => setToolsOpen(true)}
        onOpenExportModal={() => setExportModalOpen(true)}
        onQuickExportSvg={handleQuickExportSvg}
        onQuickExportPng={() => handleQuickExportRaster('png')}
        onQuickExportJpeg={() => handleQuickExportRaster('jpeg')}
        onDownloadSource={() => {
          const meta = FORMAT_META[format];
          downloadTextFile(rawText, `visvis-data.${meta.ext}`, meta.mime);
        }}
        onShareLink={handleShareLink}
        onOpenSupportModal={() => setSupportModalOpen(true)}
      />

      <main className="flex-1 min-h-0 flex overflow-hidden relative">
        {editorOpen && (
          <>
            <div style={{ width: `${editorWidth}px` }} className="shrink-0 h-full min-w-0">
              <CodeEditorPane
                t={t}
                value={rawText}
                format={format}
                theme={theme}
                error={parsed.error}
                nodeCount={graph.totalNodesInData}
                canUndo={history.past.length > 0}
                canRedo={history.future.length > 0}
                onChange={(next) => commitTextChange(next, true)}
                onFormatCode={handleFormatCode}
                onMinifyCode={handleMinifyCode}
                onSortKeys={handleSortKeys}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onCopy={() => handleCopyText(rawText)}
                onClear={() => commitTextChange('', true)}
              />
            </div>
            <div
              onMouseDown={startResize}
              className="w-1 shrink-0 cursor-col-resize hover:bg-teal-500/50 transition-colors"
              style={{ backgroundColor: 'var(--border-subtle)' }}
            />
          </>
        )}

        {/* Primary Visualizer */}
        <div className="flex-1 min-w-0 min-h-0 flex overflow-hidden">
          {viewMode === 'graph' && (
            <GraphCanvas
              t={t}
              theme={theme}
              nodes={nodesWithActiveMatch}
              edges={graph.edges}
              direction={direction}
              selectedNodeId={selectedNodeId}
              focusPath={focusPath}
              searchQuery={searchQuery}
              activeMatchIndex={activeMatchIndex}
              autoCollapsedNotice={autoCollapsedNotice}
              onSearchChange={(q) => {
                setSearchQuery(q);
                setActiveMatchIndex(0);
                setHighlightedNodeIds(new Set());
              }}
              onStepMatch={(delta, ids) => {
                if (ids.length === 0) return;
                setActiveMatchIndex((i) => (i + delta + ids.length) % ids.length);
              }}
              onRotateLayout={() =>
                setDirection((d) => DIRECTIONS[(DIRECTIONS.indexOf(d) + 1) % DIRECTIONS.length])
              }
              onToggleCollapse={(nodeId) => {
                setAutoCollapsedNotice(false);
                setCollapsedIds((prev) => {
                  const next = new Set(prev);
                  if (next.has(nodeId)) next.delete(nodeId);
                  else next.add(nodeId);
                  return next;
                });
              }}
              onExpandAll={() => {
                setCollapsedIds(new Set());
                setAutoCollapsedNotice(false);
              }}
              onCollapseDeep={() => {
                if (activeData !== undefined) {
                  setCollapsedIds(computeAutoCollapsedIds(activeData, 12));
                }
              }}
              onSelectNode={setSelectedNodeId}
              onEditPrimitive={handleEditPrimitive}
              onRenameKey={handleRenameKey}
              onQuickAdd={handleQuickAdd}
              onSetFocusPath={setFocusPath}
            />
          )}

          {viewMode === 'tree' && (
            <TreeView
              t={t}
              data={activeData}
              onEditPrimitive={handleEditPrimitive}
              onAddEntry={handleAddEntry}
              onDeletePath={handleDeletePath}
              onCopyText={handleCopyText}
            />
          )}

          {viewMode === 'table' && (
            <TableView
              t={t}
              data={activeData}
              focusPath={focusPath}
              onSetFocusPath={setFocusPath}
              onEditPrimitive={handleEditPrimitive}
            />
          )}

          {viewMode === 'graph' && selectedNode && activeData !== undefined && (
            <NodeInspector
              t={t}
              data={activeData}
              selectedPath={selectedNode.data.path}
              onClose={() => setSelectedNodeId(null)}
              onFocusSubtree={(p) => {
                setFocusPath(p);
                setSelectedNodeId(null);
              }}
              onEditPrimitive={handleEditPrimitive}
              onAddEntry={handleAddEntry}
              onDeletePath={handleDeletePath}
              onCopyText={handleCopyText}
            />
          )}
        </div>
      </main>

      {/* Drag & Drop Overlay */}
      {isDraggingFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-teal-600/20 backdrop-blur-xs border-4 border-dashed border-teal-500 pointer-events-none">
          <div
            className="px-6 py-4 rounded-2xl shadow-2xl text-sm font-semibold"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
            }}
          >
            {t.editor.dropHint}
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className="fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-xl border shadow-xl text-xs font-medium"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--accent-primary)',
            color: 'var(--text-primary)',
          }}
        >
          {toast}
        </div>
      )}

      {/* Modals */}
      {toolsOpen && (
        <ToolsModal
          t={t}
          data={activeData}
          onClose={() => setToolsOpen(false)}
          onHighlightNodes={(ids) => {
            setViewMode('graph');
            setCollapsedIds(new Set());
            setHighlightedNodeIds(new Set(ids));
          }}
          onUseAsData={(resultData) => {
            const text = stringifyData(resultData, format, { pretty: true });
            commitTextChange(text, true);
          }}
          onCopyText={handleCopyText}
        />
      )}

      {urlModalOpen && (
        <ImportUrlModal
          t={t}
          onClose={() => setUrlModalOpen(false)}
          onLoaded={(text, filename) => {
            handleLoadRawContent(text, filename);
            showToast(t.toasts.urlLoaded);
          }}
        />
      )}

      {exportModalOpen && (
        <ExportModal
          t={t}
          theme={theme}
          nodes={nodesWithActiveMatch}
          edges={graph.edges}
          direction={direction}
          data={activeData}
          currentFormat={format}
          onClose={() => setExportModalOpen(false)}
          onExported={() => showToast(t.toasts.exported)}
        />
      )}

      {supportModalOpen && (
        <SupportModal
          t={t}
          onClose={() => setSupportModalOpen(false)}
          onCopyText={handleCopyText}
        />
      )}
    </div>
  );
}

export default App;
