import React, { useMemo, useState } from 'react';
import { Code2, Copy, Download, Filter, Sparkles, X } from 'lucide-react';
import type { CodegenTarget } from '../types/data';
import type { Translations } from '../lib/i18n';
import { evaluateJsonPath } from '../lib/jsonpath';
import { generateCode } from '../lib/codegen';
import { downloadTextFile } from '../lib/exportDiagram';

interface ToolsModalProps {
  t: Translations;
  data: unknown;
  onClose: () => void;
  onHighlightNodes: (nodeIds: string[]) => void;
  onUseAsData: (resultData: unknown) => void;
  onCopyText: (text: string) => void;
}

const CODEGEN_TARGETS: { id: CodegenTarget; label: string; ext: string }[] = [
  { id: 'typescript', label: 'TypeScript', ext: 'ts' },
  { id: 'jsonschema', label: 'JSON Schema', ext: 'schema.json' },
  { id: 'go', label: 'Go Structs', ext: 'go' },
  { id: 'rust', label: 'Rust Serde', ext: 'rs' },
  { id: 'python', label: 'Python Dataclasses', ext: 'py' },
];

const QUERY_PRESETS = [
  '$',
  '$.*',
  '$..name',
  '$.services[*].name',
  '$.services[?(@.healthy == true)]',
];

export const ToolsModal: React.FC<ToolsModalProps> = ({
  t,
  data,
  onClose,
  onHighlightNodes,
  onUseAsData,
  onCopyText,
}) => {
  const [tab, setTab] = useState<'jsonpath' | 'codegen'>('jsonpath');
  const [query, setQuery] = useState('$..*');
  const [target, setTarget] = useState<CodegenTarget>('typescript');
  const [rootName, setRootName] = useState('RootData');

  const queryEval = useMemo(() => {
    if (data === undefined) return { ok: false as const, error: t.editor.empty, matches: [] };
    try {
      const matches = evaluateJsonPath(data, query);
      return { ok: true as const, matches };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : t.toolsModal.queryError,
        matches: [],
      };
    }
  }, [data, query, t.editor.empty, t.toolsModal.queryError]);

  const queryResultText = useMemo(() => {
    if (!queryEval.ok) return '';
    return JSON.stringify(
      queryEval.matches.map((m) => m.value),
      null,
      2,
    );
  }, [queryEval]);

  const generatedCode = useMemo(() => {
    if (data === undefined) return '// ' + t.editor.empty;
    return generateCode(data, target, rootName);
  }, [data, target, rootName, t.editor.empty]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.toolsModal.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
    >
      <div
        className="w-full max-w-3xl max-h-[85vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Header */}
        <div
          className="px-4 py-3 flex items-center justify-between border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold">{t.toolsModal.title}</span>
            <div
              className="flex items-center p-0.5 rounded-lg border"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => setTab('jsonpath')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: tab === 'jsonpath' ? 'var(--bg-surface)' : 'transparent',
                  color: tab === 'jsonpath' ? 'var(--accent-primary)' : 'var(--text-secondary)',
                }}
              >
                <Filter size={13} />
                <span>{t.toolsModal.jsonpathTab}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('codegen')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: tab === 'codegen' ? 'var(--bg-surface)' : 'transparent',
                  color: tab === 'codegen' ? 'var(--accent-primary)' : 'var(--text-secondary)',
                }}
              >
                <Code2 size={13} />
                <span>{t.toolsModal.codegenTab}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        {tab === 'jsonpath' ? (
          <div className="flex-1 min-h-0 flex flex-col p-4 gap-3 overflow-hidden">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.toolsModal.jsonpathPlaceholder}
              className="w-full px-3 py-2 rounded-xl border font-mono text-xs focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            />

            <div className="flex items-center flex-wrap gap-1.5">
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {t.toolsModal.presets}:
              </span>
              {QUERY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setQuery(preset)}
                  className="px-2 py-0.5 rounded-md border font-mono text-[11px] cursor-pointer hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs">
              <span style={{ color: queryEval.ok ? 'var(--type-string)' : 'var(--danger)' }}>
                {queryEval.ok
                  ? `${t.toolsModal.matches}: ${queryEval.matches.length}`
                  : queryEval.error}
              </span>

              {queryEval.ok && queryEval.matches.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onHighlightNodes(
                        Array.from(new Set(queryEval.matches.map((m) => m.nodeId))),
                      );
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent-primary)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    <Sparkles size={12} />
                    <span>{t.toolsModal.highlightInGraph}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUseAsData(queryEval.matches.map((m) => m.value));
                      onClose();
                    }}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    {t.toolsModal.useAsData}
                  </button>
                  <button
                    type="button"
                    onClick={() => onCopyText(queryResultText)}
                    className="p-1.5 rounded-lg border cursor-pointer"
                    style={{ borderColor: 'var(--border-subtle)' }}
                    title={t.actions.copy}
                  >
                    <Copy size={13} />
                  </button>
                </div>
              )}
            </div>

            <pre
              className="flex-1 min-h-0 overflow-auto p-3 rounded-xl border font-mono text-xs"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {queryEval.ok ? queryResultText : queryEval.error}
            </pre>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col p-4 gap-3 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {CODEGEN_TARGETS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTarget(item.id)}
                    className="px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor:
                        target === item.id ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                      borderColor:
                        target === item.id ? 'var(--accent-primary)' : 'var(--border-subtle)',
                      color: target === item.id ? '#ffffff' : 'var(--text-primary)',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  value={rootName}
                  onChange={(e) => setRootName(e.target.value)}
                  placeholder={t.toolsModal.rootTypeName}
                  className="w-32 px-2 py-1 rounded-lg border text-xs font-mono focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => onCopyText(generatedCode)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <Copy size={12} />
                  <span>{t.actions.copy}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const meta = CODEGEN_TARGETS.find((c) => c.id === target)!;
                    downloadTextFile(generatedCode, `${rootName || 'types'}.${meta.ext}`);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  <Download size={12} />
                  <span>{t.actions.downloadSource}</span>
                </button>
              </div>
            </div>

            <pre
              className="flex-1 min-h-0 overflow-auto p-3 rounded-xl border font-mono text-xs"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {generatedCode}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
