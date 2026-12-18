import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronRight,
  Download,
  Search,
} from 'lucide-react';
import type { PathSegment } from '../types/data';
import type { Translations } from '../lib/i18n';
import { stringifyData } from '../lib/formats';
import { downloadTextFile } from '../lib/exportDiagram';
import { getAtPath, isPlainObject, isPrimitive } from '../lib/pathUtils';

interface TableViewProps {
  t: Translations;
  data: unknown;
  focusPath: PathSegment[];
  onSetFocusPath: (path: PathSegment[]) => void;
  onEditPrimitive: (path: PathSegment[], rawInput: string) => void;
}

export const TableView: React.FC<TableViewProps> = ({
  t,
  data,
  focusPath,
  onSetFocusPath,
  onEditPrimitive,
}) => {
  const [filter, setFilter] = useState('');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const activeValue = useMemo(
    () => (focusPath.length > 0 ? getAtPath(data, focusPath) : data),
    [data, focusPath],
  );

  // Detect if activeValue is an array of objects (grid table) or object/scalar (key-value table)
  const isArrayOfObjects = useMemo(
    () =>
      Array.isArray(activeValue) &&
      activeValue.length > 0 &&
      activeValue.some((item) => isPlainObject(item)),
    [activeValue],
  );

  const columns = useMemo(() => {
    if (!isArrayOfObjects || !Array.isArray(activeValue)) return [];
    const colSet = new Set<string>();
    for (const row of activeValue) {
      if (isPlainObject(row)) {
        for (const k of Object.keys(row)) colSet.add(k);
      }
    }
    return Array.from(colSet);
  }, [activeValue, isArrayOfObjects]);

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (isArrayOfObjects && Array.isArray(activeValue)) {
      let indexed: { idx: number; row: Record<string, unknown> }[] = activeValue.map(
        (row, idx) => ({
          idx,
          row: isPlainObject(row) ? row : { value: row },
        }),
      );
      if (q) {
        indexed = indexed.filter(({ row }) =>
          Object.values(row).some((v) =>
            JSON.stringify(v ?? '')?.toLowerCase().includes(q),
          ),
        );
      }
      if (sortCol) {
        indexed.sort((a, b) => {
          const av = a.row[sortCol];
          const bv = b.row[sortCol];
          const cmp = String(av ?? '').localeCompare(String(bv ?? ''), undefined, {
            numeric: true,
          });
          return sortDir === 'asc' ? cmp : -cmp;
        });
      }
      return indexed;
    }
    return [];
  }, [activeValue, filter, isArrayOfObjects, sortCol, sortDir]);

  const kvRows = useMemo(() => {
    if (isArrayOfObjects) return [];
    const q = filter.trim().toLowerCase();
    let entries: { key: string; seg: PathSegment; value: unknown }[] = [];
    if (isPlainObject(activeValue)) {
      entries = Object.entries(activeValue).map(([k, v]) => ({
        key: k,
        seg: k,
        value: v,
      }));
    } else if (Array.isArray(activeValue)) {
      entries = activeValue.map((v, i) => ({
        key: `[${i}]`,
        seg: i,
        value: v,
      }));
    }
    if (q) {
      entries = entries.filter(
        (e) =>
          e.key.toLowerCase().includes(q) ||
          JSON.stringify(e.value ?? '')?.toLowerCase().includes(q),
      );
    }
    return entries;
  }, [activeValue, filter, isArrayOfObjects]);

  const toggleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir('asc');
    }
  };

  if (activeValue === undefined) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>
        {t.table.emptyTable}
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      {/* Top Bar */}
      <div
        className="h-11 shrink-0 px-3 flex items-center justify-between gap-2 border-b"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="flex items-center gap-2 px-2.5 py-1 rounded-lg border w-56 sm:w-72"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <Search size={13} style={{ color: 'var(--text-muted)' }} />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={t.table.searchRows}
              className="w-full text-xs bg-transparent focus:outline-none"
            />
          </div>

          {focusPath.length > 0 && (
            <div className="hidden md:flex items-center gap-1 text-xs font-mono">
              <button
                type="button"
                onClick={() => onSetFocusPath([])}
                className="hover:underline cursor-pointer font-semibold"
                style={{ color: 'var(--accent-primary)' }}
              >
                $
              </button>
              {focusPath.map((seg, i) => (
                <React.Fragment key={i}>
                  <ChevronRight size={12} style={{ color: 'var(--text-muted)' }} />
                  <button
                    type="button"
                    onClick={() => onSetFocusPath(focusPath.slice(0, i + 1))}
                    className="hover:underline cursor-pointer"
                  >
                    {typeof seg === 'number' ? `[${seg}]` : seg}
                  </button>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            const csv = stringifyData(activeValue, 'csv');
            downloadTextFile(csv, 'visvis-table.csv', 'text/csv;charset=utf-8');
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <Download size={13} style={{ color: 'var(--accent-primary)' }} />
          <span>{t.actions.exportCsv}</span>
        </button>
      </div>

      {/* Table Body */}
      <div className="flex-1 overflow-auto p-3">
        <div
          className="rounded-xl border overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {isArrayOfObjects ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr
                    className="border-b"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <th className="px-3 py-2 text-[11px] font-semibold w-12" style={{ color: 'var(--text-muted)' }}>
                      #
                    </th>
                    {columns.map((col) => (
                      <th key={col} className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => toggleSort(col)}
                          className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          <span>{col}</span>
                          {sortCol === col ? (
                            sortDir === 'asc' ? (
                              <ArrowUp size={12} style={{ color: 'var(--accent-primary)' }} />
                            ) : (
                              <ArrowDown size={12} style={{ color: 'var(--accent-primary)' }} />
                            )
                          ) : (
                            <ArrowUpDown size={11} style={{ color: 'var(--text-muted)' }} />
                          )}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ idx, row }) => (
                    <tr
                      key={idx}
                      className="border-b last:border-b-0 hover:bg-black/5 dark:hover:bg-white/5"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <td className="px-3 py-2" style={{ color: 'var(--text-muted)' }}>
                        {idx}
                      </td>
                      {columns.map((col) => {
                        const cellVal = row[col];
                        const cellPath = [...focusPath, idx, col];
                        const scalar = isPrimitive(cellVal);
                        return (
                          <td key={col} className="px-3 py-1.5 max-w-[260px]">
                            {cellVal === undefined ? (
                              <span style={{ color: 'var(--text-muted)' }}>—</span>
                            ) : scalar ? (
                              <input
                                defaultValue={
                                  cellVal === null
                                    ? 'null'
                                    : typeof cellVal === 'string'
                                      ? cellVal
                                      : String(cellVal)
                                }
                                onBlur={(e) => {
                                  const prev =
                                    cellVal === null
                                      ? 'null'
                                      : typeof cellVal === 'string'
                                        ? cellVal
                                        : String(cellVal);
                                  if (e.target.value !== prev) {
                                    onEditPrimitive(cellPath, e.target.value);
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    (e.target as HTMLInputElement).blur();
                                  }
                                }}
                                className="w-full bg-transparent px-1 py-0.5 rounded hover:bg-black/5 dark:hover:bg-white/5 focus:outline-none focus:ring-1 focus:ring-teal-500"
                                style={{
                                  color:
                                    typeof cellVal === 'number'
                                      ? 'var(--type-number)'
                                      : typeof cellVal === 'boolean'
                                        ? 'var(--type-boolean)'
                                        : cellVal === null
                                          ? 'var(--type-null)'
                                          : 'var(--type-string)',
                                }}
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() => onSetFocusPath(cellPath)}
                                className="px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer"
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  color: 'var(--accent-primary)',
                                }}
                                title={t.table.nestedHint}
                              >
                                {Array.isArray(cellVal)
                                  ? `Array [${cellVal.length}]`
                                  : `Object {${Object.keys(cellVal as object).length}}`}
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr
                  className="border-b"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <th className="px-3 py-2">{t.table.key}</th>
                  <th className="px-3 py-2 w-28">{t.table.type}</th>
                  <th className="px-3 py-2">{t.table.value}</th>
                </tr>
              </thead>
              <tbody>
                {kvRows.map((entry) => {
                  const rowPath = [...focusPath, entry.seg];
                  const scalar = isPrimitive(entry.value);
                  return (
                    <tr
                      key={entry.key}
                      className="border-b last:border-b-0 hover:bg-black/5 dark:hover:bg-white/5"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <td className="px-3 py-2 font-semibold" style={{ color: 'var(--type-key)' }}>
                        {entry.key}
                      </td>
                      <td className="px-3 py-2" style={{ color: 'var(--text-muted)' }}>
                        {Array.isArray(entry.value)
                          ? 'array'
                          : entry.value === null
                            ? 'null'
                            : typeof entry.value}
                      </td>
                      <td className="px-3 py-2">
                        {scalar ? (
                          <input
                            defaultValue={
                              entry.value === null
                                ? 'null'
                                : typeof entry.value === 'string'
                                  ? entry.value
                                  : String(entry.value)
                            }
                            onBlur={(e) => {
                              const prev =
                                entry.value === null
                                  ? 'null'
                                  : typeof entry.value === 'string'
                                    ? entry.value
                                    : String(entry.value);
                              if (e.target.value !== prev) {
                                onEditPrimitive(rowPath, e.target.value);
                              }
                            }}
                            className="w-full bg-transparent px-1 py-0.5 rounded focus:outline-none focus:ring-1 focus:ring-teal-500"
                            style={{ color: 'var(--type-string)' }}
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSetFocusPath(rowPath)}
                            className="px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-primary)',
                            }}
                          >
                            {Array.isArray(entry.value)
                              ? `Array [${entry.value.length}]`
                              : `Object {${Object.keys(entry.value as object).length}}`}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
