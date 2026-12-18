import React, { useMemo, useState } from 'react';
import { Download, FileCode2, Image as ImageIcon, X } from 'lucide-react';
import type {
  DataFormat,
  LaidOutEdge,
  LaidOutNode,
  LayoutDirection,
  ThemeMode,
} from '../types/data';
import type { Translations } from '../lib/i18n';
import {
  downloadTextFile,
  exportSvgAsRaster,
  generateDiagramSvg,
  type ExportBgOption,
} from '../lib/exportDiagram';
import { FORMAT_META, stringifyData } from '../lib/formats';

interface ExportModalProps {
  t: Translations;
  theme: ThemeMode;
  nodes: LaidOutNode[];
  edges: LaidOutEdge[];
  direction: LayoutDirection;
  data: unknown;
  currentFormat: DataFormat;
  onClose: () => void;
  onExported: () => void;
}

const FORMATS: DataFormat[] = ['json', 'yaml', 'xml', 'csv', 'toml', 'jsonl'];

export const ExportModal: React.FC<ExportModalProps> = ({
  t,
  theme,
  nodes,
  edges,
  direction,
  data,
  currentFormat,
  onClose,
  onExported,
}) => {
  const [tab, setTab] = useState<'visual' | 'convert'>('visual');
  const [imgFormat, setImgFormat] = useState<'svg' | 'png' | 'jpeg'>('png');
  const [bgOption, setBgOption] = useState<ExportBgOption>('theme');
  const [targetDataFmt, setTargetDataFmt] = useState<DataFormat>(
    currentFormat === 'json' ? 'yaml' : 'json',
  );

  const svgBundle = useMemo(
    () =>
      generateDiagramSvg(nodes, edges, {
        theme,
        bgOption,
        direction,
      }),
    [nodes, edges, theme, bgOption, direction],
  );

  const convertedText = useMemo(() => {
    if (data === undefined) return '';
    try {
      return stringifyData(data, targetDataFmt, { pretty: true });
    } catch (err) {
      return `/* ${err instanceof Error ? err.message : String(err)} */`;
    }
  }, [data, targetDataFmt]);

  const handleDownloadImage = async () => {
    if (imgFormat === 'svg') {
      downloadTextFile(svgBundle.svg, 'visvis-diagram.svg', 'image/svg+xml;charset=utf-8');
    } else {
      const jpegBg =
        bgOption === 'dark' || (bgOption === 'theme' && theme === 'dark')
          ? '#0b0e14'
          : '#f6f7f9';
      await exportSvgAsRaster(
        svgBundle.svg,
        svgBundle.width,
        svgBundle.height,
        imgFormat,
        `visvis-diagram.${imgFormat}`,
        2,
        jpegBg,
      );
    }
    onExported();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.exportModal.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div
          className="px-4 py-3 flex items-center justify-between border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold">{t.exportModal.title}</span>
            <div
              className="flex items-center p-0.5 rounded-lg border"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => setTab('visual')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: tab === 'visual' ? 'var(--bg-surface)' : 'transparent',
                  color: tab === 'visual' ? 'var(--accent-primary)' : 'var(--text-secondary)',
                }}
              >
                <ImageIcon size={13} />
                <span>{t.exportModal.visualTab}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('convert')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: tab === 'convert' ? 'var(--bg-surface)' : 'transparent',
                  color: tab === 'convert' ? 'var(--accent-primary)' : 'var(--text-secondary)',
                }}
              >
                <FileCode2 size={13} />
                <span>{t.exportModal.convertTab}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {tab === 'visual' ? (
          <div className="p-4 flex flex-col gap-4 overflow-y-auto text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {t.exportModal.format}
                </div>
                <div className="flex gap-1.5">
                  {(['svg', 'png', 'jpeg'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setImgFormat(fmt)}
                      className="flex-1 py-1.5 rounded-lg border font-mono uppercase font-semibold cursor-pointer"
                      style={{
                        backgroundColor:
                          imgFormat === fmt ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                        borderColor:
                          imgFormat === fmt ? 'var(--accent-primary)' : 'var(--border-subtle)',
                        color: imgFormat === fmt ? '#ffffff' : 'var(--text-primary)',
                      }}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {t.exportModal.background}
                </div>
                <select
                  value={bgOption}
                  onChange={(e) => setBgOption(e.target.value as ExportBgOption)}
                  className="w-full px-2.5 py-1.5 rounded-lg border text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <option value="theme">{t.exportModal.bgTheme}</option>
                  <option value="light">{t.exportModal.bgLight}</option>
                  <option value="dark">{t.exportModal.bgDark}</option>
                  {imgFormat !== 'jpeg' && (
                    <option value="transparent">{t.exportModal.bgTransparent}</option>
                  )}
                </select>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                {t.exportModal.preview} ({svgBundle.width}×{svgBundle.height}px)
              </div>
              <div
                className="rounded-xl border p-3 max-h-64 overflow-auto flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {nodes.length > 0 ? (
                  <img
                    src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgBundle.svg)}`}
                    alt="Diagram preview"
                    className="max-w-full max-h-56 object-contain rounded"
                  />
                ) : (
                  <span style={{ color: 'var(--text-muted)' }}>{t.exportModal.emptyCanvas}</span>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg border cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {t.actions.cancel}
              </button>
              <button
                type="button"
                disabled={nodes.length === 0}
                onClick={handleDownloadImage}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg font-semibold text-white cursor-pointer disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Download size={14} />
                <span>{t.exportModal.downloadImage}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 flex-1 min-h-0 flex flex-col gap-3 overflow-hidden text-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {FORMATS.map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setTargetDataFmt(fmt)}
                    className="px-2.5 py-1 rounded-lg border font-mono font-semibold cursor-pointer"
                    style={{
                      backgroundColor:
                        targetDataFmt === fmt ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                      borderColor:
                        targetDataFmt === fmt ? 'var(--accent-primary)' : 'var(--border-subtle)',
                      color: targetDataFmt === fmt ? '#ffffff' : 'var(--text-primary)',
                    }}
                  >
                    {FORMAT_META[fmt].label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={!convertedText}
                onClick={() => {
                  const meta = FORMAT_META[targetDataFmt];
                  downloadTextFile(convertedText, `visvis-converted.${meta.ext}`, meta.mime);
                  onExported();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold text-white cursor-pointer disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Download size={13} />
                <span>{t.exportModal.downloadConverted}</span>
              </button>
            </div>

            <pre
              className="flex-1 min-h-0 overflow-auto p-3 rounded-xl border font-mono text-xs"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {convertedText}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
