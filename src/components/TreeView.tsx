import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { PathSegment } from '../types/data';
import type { Translations } from '../lib/i18n';
import {
  encodeNodeId,
  formatJsonPath,
  getPrimitiveType,
  isPlainObject,
  isPrimitive,
} from '../lib/pathUtils';

interface TreeViewProps {
  t: Translations;
  data: unknown;
  onEditPrimitive: (path: PathSegment[], rawInput: string) => void;
  onAddEntry: (parentPath: PathSegment[], key: string | undefined, rawValue: string) => void;
  onDeletePath: (path: PathSegment[]) => void;
  onCopyText: (text: string) => void;
}

interface TreeRowProps {
  label: string;
  value: unknown;
  path: PathSegment[];
  depth: number;
  search: string;
  collapsedSet: Set<string>;
  onToggle: (id: string) => void;
  onEditPrimitive: (path: PathSegment[], rawInput: string) => void;
  onAddEntry: (parentPath: PathSegment[], key: string | undefined, rawValue: string) => void;
  onDeletePath: (path: PathSegment[]) => void;
  onCopyText: (text: string) => void;
}

function subtreeMatches(label: string, val: unknown, q: string): boolean {
  if (!q) return true;
  if (label.toLowerCase().includes(q)) return true;
  if (isPrimitive(val)) {
    return String(val ?? 'null').toLowerCase().includes(q);
  }
  if (Array.isArray(val)) {
    return val.some((item, idx) => subtreeMatches(`[${idx}]`, item, q));
  }
  if (isPlainObject(val)) {
    return Object.entries(val).some(([k, v]) => subtreeMatches(k, v, q));
  }
  return false;
}

const TREE_PAGE_SIZE = 80;

const TreeRow: React.FC<TreeRowProps> = ({
  label,
  value,
  path,
  depth,
  search,
  collapsedSet,
  onToggle,
  onEditPrimitive,
  onAddEntry,
  onDeletePath,
  onCopyText,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(TREE_PAGE_SIZE);
  const id = encodeNodeId(path);
  const scalar = isPrimitive(value);
  const isArr = Array.isArray(value);
  const isObj = isPlainObject(value);
  const isCollapsed = collapsedSet.has(id) && !search;

  const matchesSelf =
    search.length > 0 &&
    (label.toLowerCase().includes(search) ||
      (scalar && String(value ?? 'null').toLowerCase().includes(search)));

  if (search && !subtreeMatches(label, value, search)) {
    return null;
  }

  const children: { key: string; seg: PathSegment; val: unknown }[] = isArr
    ? value.map((v, i) => ({ key: `[${i}]`, seg: i, val: v }))
    : isObj
      ? Object.entries(value).map(([k, v]) => ({ key: k, seg: k, val: v }))
      : [];

  const pType = scalar ? getPrimitiveType(value) : null;
  const valColor =
    pType === 'number'
      ? 'var(--type-number)'
      : pType === 'boolean'
        ? 'var(--type-boolean)'
        : pType === 'null'
          ? 'var(--type-null)'
          : 'var(--type-string)';

  return (
    <div>
      <div
        className="group flex items-center gap-1.5 py-1 px-2 rounded-lg text-xs font-mono hover:bg-black/5 dark:hover:bg-white/5"
        style={{
          paddingLeft: `${depth * 18 + 8}px`,
          backgroundColor: matchesSelf ? 'rgba(245, 158, 11, 0.14)' : undefined,
        }}
      >
        {!scalar && children.length > 0 ? (
          <button
            type="button"
            onClick={() => onToggle(id)}
            className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
            style={{ color: 'var(--text-muted)' }}
          >
            {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
          </button>
        ) : (
          <span className="w-4 shrink-0" />
        )}

        <span className="font-semibold shrink-0" style={{ color: 'var(--type-key)' }}>
          {label}
        </span>
        <span style={{ color: 'var(--text-muted)' }}>:</span>

        {scalar ? (
          editing ? (
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => {
                onEditPrimitive(path, draft);
                setEditing(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onEditPrimitive(path, draft);
                  setEditing(false);
                } else if (e.key === 'Escape') {
                  setEditing(false);
                }
              }}
              className="px-1.5 py-0.5 rounded border text-xs bg-transparent focus:outline-none min-w-[120px]"
              style={{ borderColor: 'var(--accent-primary)' }}
            />
          ) : (
            <span
              onDoubleClick={() => {
                setDraft(
                  value === null
                    ? 'null'
                    : typeof value === 'string'
                      ? value
                      : String(value),
                );
                setEditing(true);
              }}
              className="truncate cursor-text"
              style={{ color: valColor }}
              title="Double-click to edit"
            >
              {value === null
                ? 'null'
                : typeof value === 'string'
                  ? `"${value}"`
                  : String(value)}
            </span>
          )
        ) : (
          <span
            className="text-[11px] px-1.5 py-0.5 rounded"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              color: isArr ? 'var(--type-array)' : 'var(--type-object)',
            }}
          >
            {isArr ? `Array [${children.length}]` : `Object {${children.length}}`}
          </span>
        )}

        {/* Row quick actions */}
        <div className="ml-auto opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-opacity">
          <button
            type="button"
            onClick={() => onCopyText(formatJsonPath(path))}
            className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
            title="Copy JSONPath"
          >
            <Copy size={12} />
          </button>
          {!scalar && (
            <button
              type="button"
              onClick={() => onAddEntry(path, isObj ? undefined : undefined, 'value')}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              style={{ color: 'var(--accent-primary)' }}
              title="Add child"
            >
              <Plus size={12} />
            </button>
          )}
          {path.length > 0 && (
            <button
              type="button"
              onClick={() => onDeletePath(path)}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              style={{ color: 'var(--danger)' }}
              title="Delete"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>

      {!scalar && !isCollapsed && (
        <div>
          {children.slice(0, visibleLimit).map((child) => (
            <TreeRow
              key={[...path, child.seg].join('/')}
              label={child.key}
              value={child.val}
              path={[...path, child.seg]}
              depth={depth + 1}
              search={search}
              collapsedSet={collapsedSet}
              onToggle={onToggle}
              onEditPrimitive={onEditPrimitive}
              onAddEntry={onAddEntry}
              onDeletePath={onDeletePath}
              onCopyText={onCopyText}
            />
          ))}
          {children.length > visibleLimit && (
            <button
              type="button"
              onClick={() => setVisibleLimit((n) => n + TREE_PAGE_SIZE)}
              className="my-1 px-2.5 py-1 rounded-md text-[11px] font-mono font-medium cursor-pointer"
              style={{
                marginLeft: `${(depth + 1) * 18 + 8}px`,
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              +{Math.min(TREE_PAGE_SIZE, children.length - visibleLimit)} / {children.length - visibleLimit} more...
            </button>
          )}
        </div>
      )}
    </div>
  );
};

function collectAllContainerIds(
  val: unknown,
  path: PathSegment[] = [],
  limit = 2000,
  out: string[] = [],
): string[] {
  if (isPrimitive(val) || out.length >= limit) return out;
  if (path.length > 0) out.push(encodeNodeId(path));
  if (Array.isArray(val)) {
    for (let idx = 0; idx < val.length && out.length < limit; idx++) {
      collectAllContainerIds(val[idx], [...path, idx], limit, out);
    }
  } else if (isPlainObject(val)) {
    for (const [k, v] of Object.entries(val)) {
      if (out.length >= limit) break;
      collectAllContainerIds(v, [...path, k], limit, out);
    }
  }
  return out;
}

function collectInitialCollapsedForLargeTree(val: unknown): Set<string> {
  const collapsed = new Set<string>();
  if (isPlainObject(val)) {
    for (const [k, v] of Object.entries(val)) {
      if (!isPrimitive(v)) {
        const size = Array.isArray(v)
          ? v.length
          : isPlainObject(v)
            ? Object.keys(v).length
            : 0;
        if (size > 20) collapsed.add(encodeNodeId([k]));
      }
    }
  } else if (Array.isArray(val) && val.length > 20) {
    val.slice(0, 200).forEach((item, idx) => {
      if (!isPrimitive(item)) collapsed.add(encodeNodeId([idx]));
    });
  }
  return collapsed;
}

export const TreeView: React.FC<TreeViewProps> = ({
  t,
  data,
  onEditPrimitive,
  onAddEntry,
  onDeletePath,
  onCopyText,
}) => {
  const [search, setSearch] = useState('');
  const [collapsedSet, setCollapsedSet] = useState<Set<string>>(() =>
    collectInitialCollapsedForLargeTree(data),
  );

  const allIds = useMemo(() => collectAllContainerIds(data), [data]);

  const handleToggle = (id: string) => {
    setCollapsedSet((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (data === undefined) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>
        {t.editor.empty}
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <div
        className="h-11 shrink-0 px-3 flex items-center justify-between gap-2 border-b"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="flex items-center gap-2 px-2.5 py-1 rounded-lg border flex-1 max-w-md"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <Search size={13} style={{ color: 'var(--text-muted)' }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.search.placeholder}
            className="w-full text-xs bg-transparent focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCollapsedSet(new Set())}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <ChevronsUpDown size={13} />
            <span>{t.actions.expandAll}</span>
          </button>
          <button
            type="button"
            onClick={() => setCollapsedSet(new Set(allIds))}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <ChevronsDownUp size={13} />
            <span>{t.actions.collapseDeep}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-3">
        <div
          className="rounded-xl border p-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <TreeRow
            label="$"
            value={data}
            path={[]}
            depth={0}
            search={search.trim().toLowerCase()}
            collapsedSet={collapsedSet}
            onToggle={handleToggle}
            onEditPrimitive={onEditPrimitive}
            onAddEntry={onAddEntry}
            onDeletePath={onDeletePath}
            onCopyText={onCopyText}
          />
        </div>
      </div>
    </div>
  );
};
