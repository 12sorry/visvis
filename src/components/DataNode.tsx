import React, { useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Plus,
} from 'lucide-react';
import type {
  LayoutDirection,
  PathSegment,
  VisNodeData,
} from '../types/data';

export interface DataNodeCallbacks {
  direction: LayoutDirection;
  onToggleCollapse: (nodeId: string) => void;
  onEditPrimitive: (path: PathSegment[], rawInput: string) => void;
  onRenameKey: (parentPath: PathSegment[], oldKey: string, newKey: string) => void;
  onQuickAdd: (path: PathSegment[]) => void;
  onSelectNode: (nodeId: string) => void;
}

type EditingTarget =
  | { kind: 'value'; path: PathSegment[]; initial: string }
  | { kind: 'key'; parentPath: PathSegment[]; oldKey: string }
  | null;

function getHandlePositions(direction: LayoutDirection) {
  switch (direction) {
    case 'TB':
      return { target: Position.Top, source: Position.Bottom };
    case 'RL':
      return { target: Position.Right, source: Position.Left };
    case 'BT':
      return { target: Position.Bottom, source: Position.Top };
    case 'LR':
    default:
      return { target: Position.Left, source: Position.Right };
  }
}

export const DataNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as VisNodeData & { callbacks?: DataNodeCallbacks };
  const callbacks = nodeData.callbacks;
  const direction = callbacks?.direction ?? 'LR';
  const handles = getHandlePositions(direction);

  const [editing, setEditing] = useState<EditingTarget>(null);
  const [draft, setDraft] = useState('');

  const commitEdit = () => {
    if (!editing || !callbacks) {
      setEditing(null);
      return;
    }
    if (editing.kind === 'value') {
      callbacks.onEditPrimitive(editing.path, draft);
    } else if (editing.kind === 'key') {
      const nextKey = draft.trim();
      if (nextKey && nextKey !== editing.oldKey) {
        callbacks.onRenameKey(editing.parentPath, editing.oldKey, nextKey);
      }
    }
    setEditing(null);
  };

  const borderColor = nodeData.isActiveSearchMatch
    ? '#f59e0b'
    : selected
      ? 'var(--accent-primary)'
      : nodeData.isSearchMatch
        ? '#eab308'
        : 'var(--border-strong)';

  const badgeColor =
    nodeData.kind === 'array'
      ? 'var(--type-array)'
      : nodeData.kind === 'object'
        ? 'var(--type-object)'
        : 'var(--type-string)';

  return (
    <div
      onClick={() => callbacks?.onSelectNode(nodeData.id)}
      className="rounded-xl border transition-shadow select-none overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor,
        borderWidth: selected || nodeData.isActiveSearchMatch ? '2px' : '1px',
        boxShadow: nodeData.isActiveSearchMatch
          ? '0 0 0 4px rgba(245, 158, 11, 0.25), var(--node-shadow)'
          : 'var(--node-shadow)',
        minWidth: '220px',
        maxWidth: '360px',
      }}
    >
      {!nodeData.isRoot && !nodeData.isFocusedRoot && (
        <Handle
          type="target"
          position={handles.target}
          className="!w-2 !h-2 !border-0"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        />
      )}

      {/* Card Header */}
      <div
        className="h-9 px-2.5 flex items-center justify-between gap-2 border-b"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: badgeColor }}
          />
          <span
            className="text-xs font-semibold truncate"
            style={{ color: 'var(--text-primary)' }}
            title={nodeData.label}
          >
            {nodeData.label}
          </span>
          <span
            className="text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-muted)',
            }}
          >
            {nodeData.kind === 'array'
              ? `[${nodeData.childCount}]`
              : nodeData.kind === 'object'
                ? `{${nodeData.childCount}}`
                : nodeData.kind}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0 nodrag">
          {(nodeData.kind === 'object' || nodeData.kind === 'array') && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                callbacks?.onQuickAdd(nodeData.path);
              }}
              title="+"
              className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <Plus size={13} />
            </button>
          )}
          {nodeData.hasChildren && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                callbacks?.onToggleCollapse(nodeData.id);
              }}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold cursor-pointer hover:bg-black/10 dark:hover:bg-white/10"
              style={{
                backgroundColor: nodeData.collapsed
                  ? 'var(--accent-soft)'
                  : 'transparent',
                color: nodeData.collapsed
                  ? 'var(--accent-primary)'
                  : 'var(--text-secondary)',
              }}
            >
              {nodeData.collapsed ? (
                <>
                  <ChevronRight size={12} />
                  <span>+{nodeData.descendantCount}</span>
                </>
              ) : (
                <ChevronDown size={12} />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Card Body: Inline Primitive Rows */}
      <div className="py-1 px-2 text-xs font-mono">
        {nodeData.rows.length > 0 ? (
          nodeData.rows.map((row) => {
            const isEditingKey =
              editing?.kind === 'key' && editing.oldKey === row.rawKey;
            const isEditingVal =
              editing?.kind === 'value' &&
              editing.path.join('/') === row.path.join('/');

            const valueColor =
              row.type === 'number'
                ? 'var(--type-number)'
                : row.type === 'boolean'
                  ? 'var(--type-boolean)'
                  : row.type === 'null'
                    ? 'var(--type-null)'
                    : 'var(--type-string)';

            return (
              <div
                key={row.path.join('/')}
                className="h-[25px] flex items-center justify-between gap-2 px-1 rounded hover:bg-black/5 dark:hover:bg-white/5"
              >
                {/* Key */}
                {isEditingKey ? (
                  <input
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={commitEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitEdit();
                      if (e.key === 'Escape') setEditing(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="nodrag w-24 px-1 py-0 text-[11px] rounded border bg-transparent focus:outline-none"
                    style={{
                      borderColor: 'var(--accent-primary)',
                      color: 'var(--type-key)',
                    }}
                  />
                ) : (
                  <span
                    onDoubleClick={(e) => {
                      if (typeof row.rawKey !== 'string') return;
                      e.preventDefault();
                      e.stopPropagation();
                      setDraft(row.rawKey);
                      setEditing({
                        kind: 'key',
                        parentPath: nodeData.path,
                        oldKey: row.rawKey,
                      });
                    }}
                    className="nodrag nopan truncate max-w-[130px] cursor-text"
                    style={{ color: 'var(--type-key)' }}
                    title={row.key}
                  >
                    {row.key}:
                  </span>
                )}

                {/* Value */}
                {isEditingVal ? (
                  <input
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={commitEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitEdit();
                      if (e.key === 'Escape') setEditing(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="nodrag nopan flex-1 min-w-[70px] text-right px-1 py-0 text-[11px] rounded border bg-transparent focus:outline-none"
                    style={{
                      borderColor: 'var(--accent-primary)',
                      color: 'var(--text-primary)',
                    }}
                  />
                ) : (
                  <div
                    onDoubleClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDraft(
                        row.value === null
                          ? 'null'
                          : typeof row.value === 'string'
                            ? row.value
                            : String(row.value),
                      );
                      setEditing({
                        kind: 'value',
                        path: row.path,
                        initial: row.displayValue,
                      });
                    }}
                    className="nodrag nopan flex items-center gap-1.5 min-w-0 justify-end cursor-text"
                    title={row.displayValue}
                  >
                    {row.isColor && (
                      <span
                        className="w-2.5 h-2.5 rounded-sm border shrink-0"
                        style={{
                          backgroundColor: row.displayValue,
                          borderColor: 'var(--border-strong)',
                        }}
                      />
                    )}
                    <span className="truncate max-w-[170px]" style={{ color: valueColor }}>
                      {row.displayValue === '' ? '""' : row.displayValue}
                    </span>
                    {row.isUrl && (
                      <a
                        href={row.displayValue}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="nodrag shrink-0 opacity-70 hover:opacity-100"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                )}
              </div>
            );
          })
        ) : nodeData.rawPrimitive !== undefined ? (
          <div className="h-[25px] flex items-center px-1">
            <span className="truncate" style={{ color: 'var(--type-string)' }}>
              {nodeData.rawPrimitive}
            </span>
          </div>
        ) : (
          <div className="h-[25px] flex items-center px-1" style={{ color: 'var(--text-muted)' }}>
            {nodeData.collapsed
              ? `... +${nodeData.descendantCount}`
              : nodeData.kind === 'array'
                ? '[]'
                : '{}'}
          </div>
        )}
        {nodeData.truncatedChildrenCount && nodeData.truncatedChildrenCount > 0 ? (
          <div
            className="mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono text-center"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            +{nodeData.truncatedChildrenCount} more
          </div>
        ) : null}
      </div>

      {nodeData.hasChildren && !nodeData.collapsed && (
        <Handle
          type="source"
          position={handles.source}
          className="!w-2 !h-2 !border-0"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        />
      )}
    </div>
  );
};
