import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useViewport,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Crosshair,
  Grid3X3,
  Map as MapIcon,
  Maximize2,
  Minus,
  Plus,
  RotateCw,
  Search,
  X,
} from 'lucide-react';
import type {
  LaidOutEdge,
  LaidOutNode,
  LayoutDirection,
  PathSegment,
  ThemeMode,
} from '../types/data';
import type { Translations } from '../lib/i18n';
import { encodeNodeId } from '../lib/pathUtils';
import { DataNode, type DataNodeCallbacks } from './DataNode';

interface GraphCanvasProps {
  t: Translations;
  theme: ThemeMode;
  nodes: LaidOutNode[];
  edges: LaidOutEdge[];
  direction: LayoutDirection;
  selectedNodeId: string | null;
  focusPath: PathSegment[];
  searchQuery: string;
  activeMatchIndex: number;
  autoCollapsedNotice: boolean;
  onSearchChange: (q: string) => void;
  onStepMatch: (delta: number, matchIds: string[]) => void;
  onRotateLayout: () => void;
  onToggleCollapse: (nodeId: string) => void;
  onExpandAll: () => void;
  onCollapseDeep: () => void;
  onSelectNode: (nodeId: string | null) => void;
  onEditPrimitive: (path: PathSegment[], rawInput: string) => void;
  onRenameKey: (parentPath: PathSegment[], oldKey: string, newKey: string) => void;
  onQuickAdd: (path: PathSegment[]) => void;
  onSetFocusPath: (path: PathSegment[]) => void;
}

const nodeTypes = { dataNode: DataNode };

const GraphCanvasInner: React.FC<GraphCanvasProps> = ({
  t,
  theme,
  nodes,
  edges,
  direction,
  selectedNodeId,
  focusPath,
  searchQuery,
  activeMatchIndex,
  autoCollapsedNotice,
  onSearchChange,
  onStepMatch,
  onRotateLayout,
  onToggleCollapse,
  onExpandAll,
  onCollapseDeep,
  onSelectNode,
  onEditPrimitive,
  onRenameKey,
  onQuickAdd,
  onSetFocusPath,
}) => {
  const { fitView, setCenter, zoomIn, zoomOut } = useReactFlow();
  const { zoom } = useViewport();
  const [showGrid, setShowGrid] = useState(true);
  const [showMinimap, setShowMinimap] = useState(true);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const prevNodeCountRef = useRef(0);

  // Ctrl+F / Cmd+F focuses search bar
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && !e.shiftKey) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const callbacks = useMemo<DataNodeCallbacks>(
    () => ({
      direction,
      onToggleCollapse,
      onEditPrimitive,
      onRenameKey,
      onQuickAdd,
      onSelectNode: (id) => onSelectNode(id),
    }),
    [
      direction,
      onToggleCollapse,
      onEditPrimitive,
      onRenameKey,
      onQuickAdd,
      onSelectNode,
    ],
  );

  const flowNodes: Node[] = useMemo(
    () =>
      nodes.map((n) => ({
        id: n.id,
        type: 'dataNode',
        position: n.position,
        selected: n.id === selectedNodeId,
        data: {
          ...n.data,
          callbacks,
        },
      })),
    [nodes, selectedNodeId, callbacks],
  );

  const flowEdges = useMemo(
    () =>
      edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        type: 'smoothstep',
        animated: Boolean(e.data?.isHighlighted),
        style: {
          stroke: e.data?.isHighlighted
            ? 'var(--edge-active)'
            : 'var(--edge-stroke)',
          strokeWidth: e.data?.isHighlighted ? 2.2 : 1.5,
        },
      })),
    [edges],
  );

  const matchNodeIds = useMemo(
    () => nodes.filter((n) => n.data.isSearchMatch).map((n) => n.id),
    [nodes],
  );

  const centerOnNode = useCallback(
    (nodeId: string) => {
      const target = nodes.find((n) => n.id === nodeId);
      if (!target) return;
      setCenter(
        target.position.x + target.width / 2,
        target.position.y + target.height / 2,
        { zoom: Math.max(zoom, 0.9), duration: 280 },
      );
    },
    [nodes, setCenter, zoom],
  );

  // Fit view on initial load or layout direction change
  useEffect(() => {
    if (nodes.length > 0 && prevNodeCountRef.current === 0) {
      requestAnimationFrame(() => {
        fitView({ padding: 0.16, duration: 260 });
      });
    }
    prevNodeCountRef.current = nodes.length;
  }, [nodes.length, fitView]);

  const prevDirectionRef = useRef(direction);
  useEffect(() => {
    if (prevDirectionRef.current !== direction && nodes.length > 0) {
      prevDirectionRef.current = direction;
      requestAnimationFrame(() => {
        fitView({ padding: 0.16, duration: 240 });
      });
    }
  }, [direction, nodes.length, fitView]);

  // Center on active search match when stepping
  useEffect(() => {
    if (matchNodeIds.length > 0 && searchQuery.trim().length > 0) {
      const safeIdx =
        ((activeMatchIndex % matchNodeIds.length) + matchNodeIds.length) %
        matchNodeIds.length;
      centerOnNode(matchNodeIds[safeIdx]);
    }
  }, [activeMatchIndex, matchNodeIds.length]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId],
  );

  return (
    <div className="relative flex-1 min-w-0 min-h-0 h-full overflow-hidden">
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        minZoom={0.1}
        maxZoom={2.5}
        nodesDraggable={false}
        nodesConnectable={false}
        zoomOnDoubleClick={false}
        elementsSelectable
        onPaneClick={() => onSelectNode(null)}
        proOptions={{ hideAttribution: true }}
        fitView
        fitViewOptions={{ padding: 0.16 }}
      >
        {showGrid && (
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1.25}
            color="var(--grid-dot)"
          />
        )}
        {showMinimap && (
          <MiniMap
            pannable
            zoomable
            nodeColor={(n) => {
              const kind = (n.data as { kind?: string })?.kind;
              if (kind === 'array') return theme === 'dark' ? '#fb923c' : '#ea580c';
              return theme === 'dark' ? '#14b8a6' : '#0d9488';
            }}
            maskColor={
              theme === 'dark' ? 'rgba(11, 14, 20, 0.7)' : 'rgba(246, 247, 249, 0.7)'
            }
          />
        )}
      </ReactFlow>

      {/* Top Floating Search & Breadcrumb HUD */}
      <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none z-20">
        <div
          className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border shadow-lg max-w-full min-w-0"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <Search size={14} className="shrink-0" style={{ color: 'var(--text-muted)' }} />
          <input
            ref={searchInputRef}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matchNodeIds.length > 0) {
                onStepMatch(e.shiftKey ? -1 : 1, matchNodeIds);
              }
            }}
            placeholder={t.search.placeholder}
            className="w-28 sm:w-48 min-w-0 flex-1 text-xs bg-transparent focus:outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          {searchQuery && (
            <>
              <span
                className="text-[11px] font-mono px-1.5 py-0.5 rounded"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  color:
                    matchNodeIds.length > 0 ? 'var(--accent-primary)' : 'var(--danger)',
                }}
              >
                {matchNodeIds.length > 0
                  ? `${(activeMatchIndex % matchNodeIds.length) + 1}/${matchNodeIds.length}`
                  : t.search.noMatches}
              </span>
              <button
                type="button"
                onClick={() => onStepMatch(-1, matchNodeIds)}
                disabled={matchNodeIds.length === 0}
                title={t.search.prev}
                className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer disabled:opacity-30"
              >
                <ChevronLeft size={13} />
              </button>
              <button
                type="button"
                onClick={() => onStepMatch(1, matchNodeIds)}
                disabled={matchNodeIds.length === 0}
                title={t.search.next}
                className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer disabled:opacity-30"
              >
                <ChevronDown size={13} className="-rotate-90" />
              </button>
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X size={13} />
              </button>
            </>
          )}
        </div>

        {/* Right side: Focus Subtree exit / Auto-collapse info / Breadcrumb */}
        <div className="flex items-center gap-2 flex-wrap">
          {focusPath.length > 0 && (
            <button
              type="button"
              onClick={() => onSetFocusPath([])}
              className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border shadow-lg cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                borderColor: 'var(--accent-primary)',
                color: '#ffffff',
              }}
            >
              <X size={13} />
              <span>{t.actions.exitFocus}</span>
            </button>
          )}

          {autoCollapsedNotice && (
            <div
              className="pointer-events-auto px-2.5 py-1.5 rounded-xl border text-[11px] font-medium shadow"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--warning)',
              }}
            >
              {t.node.autoCollapsedNotice}
            </div>
          )}

          {selectedNode && (
            <div
              className="pointer-events-auto hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-mono shadow-lg max-w-md overflow-x-auto"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  const id = encodeNodeId([]);
                  onSelectNode(id);
                  centerOnNode(id);
                }}
                className="hover:underline cursor-pointer font-semibold"
                style={{ color: 'var(--accent-primary)' }}
              >
                $
              </button>
              {selectedNode.data.path.map((seg, idx) => {
                const subPath = selectedNode.data.path.slice(0, idx + 1);
                const subId = encodeNodeId(subPath);
                return (
                  <React.Fragment key={subId}>
                    <ChevronRight size={11} style={{ color: 'var(--text-muted)' }} />
                    <button
                      type="button"
                      onClick={() => {
                        onSelectNode(subId);
                        centerOnNode(subId);
                      }}
                      className="hover:underline cursor-pointer truncate max-w-[100px]"
                    >
                      {typeof seg === 'number' ? `[${seg}]` : seg}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Floating Canvas Controls Dock */}
      <div
        className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] flex flex-wrap items-center gap-1 px-2 py-1.5 rounded-xl border shadow-xl z-20"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        <button
          type="button"
          onClick={() => zoomOut({ duration: 150 })}
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          title="Zoom out"
        >
          <Minus size={14} />
        </button>
        <span className="text-[11px] font-mono w-10 text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomIn({ duration: 150 })}
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          title="Zoom in"
        >
          <Plus size={14} />
        </button>

        <div className="w-px h-4 mx-0.5" style={{ backgroundColor: 'var(--border-subtle)' }} />

        <button
          type="button"
          onClick={() => fitView({ padding: 0.16, duration: 240 })}
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          title={t.actions.fitView}
        >
          <Maximize2 size={14} />
        </button>
        <button
          type="button"
          onClick={() => {
            const rootId = nodes[0]?.id;
            if (rootId) centerOnNode(rootId);
          }}
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          title={t.actions.centerRoot}
        >
          <Crosshair size={14} />
        </button>
        <button
          type="button"
          onClick={onRotateLayout}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-[11px] font-mono font-semibold"
          title={t.actions.rotateLayout}
        >
          <RotateCw size={13} />
          <span>{direction}</span>
        </button>

        <div className="w-px h-4 mx-0.5" style={{ backgroundColor: 'var(--border-subtle)' }} />

        <button
          type="button"
          onClick={onExpandAll}
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          title={t.actions.expandAll}
        >
          <ChevronsUpDown size={14} />
        </button>
        <button
          type="button"
          onClick={onCollapseDeep}
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          title={t.actions.collapseDeep}
        >
          <ChevronsDownUp size={14} />
        </button>

        <div className="w-px h-4 mx-0.5" style={{ backgroundColor: 'var(--border-subtle)' }} />

        <button
          type="button"
          onClick={() => setShowGrid((v) => !v)}
          className="p-1.5 rounded-lg cursor-pointer"
          style={{
            color: showGrid ? 'var(--accent-primary)' : 'var(--text-muted)',
            backgroundColor: showGrid ? 'var(--accent-soft)' : 'transparent',
          }}
          title={t.actions.toggleGrid}
        >
          <Grid3X3 size={14} />
        </button>
        <button
          type="button"
          onClick={() => setShowMinimap((v) => !v)}
          className="p-1.5 rounded-lg cursor-pointer"
          style={{
            color: showMinimap ? 'var(--accent-primary)' : 'var(--text-muted)',
            backgroundColor: showMinimap ? 'var(--accent-soft)' : 'transparent',
          }}
          title={t.actions.toggleMinimap}
        >
          <MapIcon size={14} />
        </button>
      </div>
    </div>
  );
};

export const GraphCanvas: React.FC<GraphCanvasProps> = (props) => (
  <ReactFlowProvider>
    <GraphCanvasInner {...props} />
  </ReactFlowProvider>
);
