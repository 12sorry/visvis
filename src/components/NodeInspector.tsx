import React, { useState } from 'react';
import {
  Copy,
  Focus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { PathSegment } from '../types/data';
import type { Translations } from '../lib/i18n';
import {
  formatJsonPath,
  formatJsonPointer,
  getAtPath,
  getPrimitiveType,
  isPlainObject,
  isPrimitive,
} from '../lib/pathUtils';

interface NodeInspectorProps {
  t: Translations;
  data: unknown;
  selectedPath: PathSegment[];
  onClose: () => void;
  onFocusSubtree: (path: PathSegment[]) => void;
  onEditPrimitive: (path: PathSegment[], rawInput: string) => void;
  onAddEntry: (parentPath: PathSegment[], key: string | undefined, rawValue: string) => void;
  onDeletePath: (path: PathSegment[]) => void;
  onCopyText: (text: string) => void;
}

export const NodeInspector: React.FC<NodeInspectorProps> = ({
  t,
  data,
  selectedPath,
  onClose,
  onFocusSubtree,
  onEditPrimitive,
  onAddEntry,
  onDeletePath,
  onCopyText,
}) => {
  const nodeValue = getAtPath(data, selectedPath);
  const [newKey, setNewKey] = useState('');
  const [newVal, setNewVal] = useState('');

  if (nodeValue === undefined) return null;

  const isObj = isPlainObject(nodeValue);
  const isArr = Array.isArray(nodeValue);
  const jsonPath = formatJsonPath(selectedPath);
  const jsonPointer = formatJsonPointer(selectedPath) || '/';
  const rawSnippet = JSON.stringify(nodeValue, null, 2) ?? String(nodeValue);

  const entries: { key: string; seg: PathSegment; val: unknown }[] = isObj
    ? Object.entries(nodeValue).map(([k, v]) => ({ key: k, seg: k, val: v }))
    : isArr
      ? nodeValue.map((v, i) => ({ key: `[${i}]`, seg: i, val: v }))
      : [];

  return (
    <aside
      className="w-72 lg:w-80 shrink-0 h-full border-l flex flex-col z-20"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Header */}
      <div
        className="h-10 px-3 flex items-center justify-between border-b shrink-0"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
          {t.inspector.title}
        </span>
        <div className="flex items-center gap-1">
          {selectedPath.length > 0 && (isObj || isArr) && (
            <button
              type="button"
              onClick={() => onFocusSubtree(selectedPath)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
              title={t.actions.focusSubtree}
            >
              <Focus size={12} />
              <span>{t.actions.focusSubtree}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
        {/* Path & Pointer */}
        <div className="space-y-2">
          <div>
            <div className="text-[10px] font-semibold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
              {t.inspector.path}
            </div>
            <div
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border font-mono text-[11px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <span className="truncate">{jsonPath}</span>
              <button
                type="button"
                onClick={() => onCopyText(jsonPath)}
                className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
                title={t.actions.copyPath}
              >
                <Copy size={12} />
              </button>
            </div>
          </div>

          <div>
            <div className="text-[10px] font-semibold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
              {t.inspector.pointer}
            </div>
            <div
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border font-mono text-[11px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <span className="truncate">{jsonPointer}</span>
              <button
                type="button"
                onClick={() => onCopyText(jsonPointer)}
                className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
                title={t.actions.copyPointer}
              >
                <Copy size={12} />
              </button>
            </div>
          </div>
        </div>

        {/* Add Property / Item */}
        {(isObj || isArr) && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onAddEntry(selectedPath, isObj ? newKey : undefined, newVal);
              setNewKey('');
              setNewVal('');
            }}
            className="p-2.5 rounded-xl border space-y-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              {isObj ? t.node.addField : t.node.addItem}
            </div>
            {isObj && (
              <input
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder={t.node.newKeyPlaceholder}
                className="w-full px-2 py-1.5 rounded-lg border text-xs font-mono bg-transparent focus:outline-none"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              />
            )}
            <div className="flex gap-1.5">
              <input
                value={newVal}
                onChange={(e) => setNewVal(e.target.value)}
                placeholder={t.node.newValuePlaceholder}
                className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border text-xs font-mono focus:outline-none"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer shrink-0"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Plus size={13} />
                <span>{t.actions.add}</span>
              </button>
            </div>
          </form>
        )}

        {/* Properties List */}
        {(isObj || isArr) && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
              {t.inspector.properties} ({entries.length})
            </div>
            <div className="space-y-1.5">
              {entries.map((entry) => {
                const entryPath = [...selectedPath, entry.seg];
                const scalar = isPrimitive(entry.val);
                return (
                  <div
                    key={entryPath.join('/')}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <span
                      className="font-mono text-[11px] font-medium truncate max-w-[110px]"
                      style={{ color: 'var(--type-key)' }}
                      title={entry.key}
                    >
                      {entry.key}
                    </span>

                    {scalar ? (
                      <input
                        defaultValue={
                          entry.val === null
                            ? 'null'
                            : typeof entry.val === 'string'
                              ? entry.val
                              : String(entry.val)
                        }
                        onBlur={(e) => {
                          const currentText =
                            entry.val === null
                              ? 'null'
                              : typeof entry.val === 'string'
                                ? entry.val
                                : String(entry.val);
                          if (e.target.value !== currentText) {
                            onEditPrimitive(entryPath, e.target.value);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            (e.target as HTMLInputElement).blur();
                          }
                        }}
                        className="flex-1 min-w-0 text-right px-1.5 py-0.5 rounded border text-[11px] font-mono focus:outline-none"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color:
                            getPrimitiveType(entry.val) === 'number'
                              ? 'var(--type-number)'
                              : getPrimitiveType(entry.val) === 'boolean'
                                ? 'var(--type-boolean)'
                                : getPrimitiveType(entry.val) === 'null'
                                  ? 'var(--type-null)'
                                  : 'var(--type-string)',
                        }}
                      />
                    ) : (
                      <span
                        className="text-[11px] font-mono px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {Array.isArray(entry.val)
                          ? `[${entry.val.length}]`
                          : `{${Object.keys(entry.val as object).length}}`}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeletePath(entryPath)}
                      className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
                      style={{ color: 'var(--danger)' }}
                      title={t.actions.delete}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Raw JSON snippet */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
              {t.inspector.rawSnippet}
            </span>
            <button
              type="button"
              onClick={() => onCopyText(rawSnippet)}
              className="inline-flex items-center gap-1 text-[11px] cursor-pointer hover:underline"
              style={{ color: 'var(--accent-primary)' }}
            >
              <Copy size={11} />
              <span>{t.actions.copyJson}</span>
            </button>
          </div>
          <pre
            className="p-2.5 rounded-xl border font-mono text-[11px] overflow-x-auto max-h-56"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            {rawSnippet}
          </pre>
        </div>
      </div>
    </aside>
  );
};
