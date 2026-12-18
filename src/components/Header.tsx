import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Coffee,
  Download,
  FileCode2,
  FolderOpen,
  GitBranch,
  Globe,
  Image as ImageIcon,
  Languages,
  Link2,
  ListTree,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  Sun,
  Table2,
  Upload,
  Wrench,
} from 'lucide-react';
import type {
  DataFormat,
  Locale,
  ThemeMode,
  ViewMode,
} from '../types/data';
import { FORMAT_META } from '../lib/formats';
import type { Translations } from '../lib/i18n';
import { SAMPLES, type SampleDataset } from '../lib/samples';

interface HeaderProps {
  t: Translations;
  locale: Locale;
  onToggleLocale: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  format: DataFormat;
  onChangeFormat: (fmt: DataFormat) => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  editorOpen: boolean;
  onToggleEditor: () => void;
  onUploadFile: (file: File) => void;
  onOpenUrlModal: () => void;
  onLoadSample: (sample: SampleDataset) => void;
  onOpenToolsModal: () => void;
  onOpenExportModal: () => void;
  onQuickExportSvg: () => void;
  onQuickExportPng: () => void;
  onQuickExportJpeg: () => void;
  onDownloadSource: () => void;
  onShareLink: () => void;
  onOpenSupportModal: () => void;
}

const FORMATS: DataFormat[] = ['json', 'yaml', 'xml', 'csv', 'toml', 'jsonl'];

export const Header: React.FC<HeaderProps> = ({
  t,
  locale,
  onToggleLocale,
  theme,
  onToggleTheme,
  format,
  onChangeFormat,
  viewMode,
  onChangeViewMode,
  editorOpen,
  onToggleEditor,
  onUploadFile,
  onOpenUrlModal,
  onLoadSample,
  onOpenToolsModal,
  onOpenExportModal,
  onQuickExportSvg,
  onQuickExportPng,
  onQuickExportJpeg,
  onDownloadSource,
  onShareLink,
  onOpenSupportModal,
}) => {
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const importRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (importRef.current && !importRef.current.contains(e.target as Node)) {
        setImportOpen(false);
      }
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <header
      className="h-13 shrink-0 flex items-center justify-between gap-2 px-3 border-b select-none z-30"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Left: Brand + Editor Toggle + Format */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-2 pr-1">
          <svg
            width="28"
            height="28"
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="32" height="32" rx="8" fill="var(--accent-primary)" />
            <circle cx="9" cy="16" r="3.4" fill="#ffffff" />
            <rect x="19" y="7" width="7.5" height="6" rx="2" fill="#ffffff" />
            <rect
              x="19"
              y="19"
              width="7.5"
              height="6"
              rx="2"
              fill="#ffffff"
              fillOpacity="0.82"
            />
            <path
              d="M12.4 16 H15.5 C17 16 17 10 19 10 M15.5 16 C17 16 17 22 19 22"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <div className="hidden sm:flex flex-col leading-none">
            <span className="font-bold text-sm tracking-tight" style={{ color: 'var(--text-primary)' }}>
              {t.appName}
            </span>
            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              {t.tagline}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleEditor}
          title={editorOpen ? t.actions.hideEditor : t.actions.showEditor}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer hover:opacity-90"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          {editorOpen ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}
          <span className="hidden md:inline">
            {editorOpen ? t.actions.hideEditor : t.actions.showEditor}
          </span>
        </button>

        <div className="relative flex items-center">
          <FileCode2
            size={14}
            className="absolute left-2.5 pointer-events-none"
            style={{ color: 'var(--accent-primary)' }}
          />
          <select
            aria-label="Data format"
            value={format}
            onChange={(e) => onChangeFormat(e.target.value as DataFormat)}
            className="pl-7 pr-6 py-1.5 rounded-lg text-xs font-semibold border appearance-none cursor-pointer focus:outline-none"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {FORMATS.map((fmt) => (
              <option key={fmt} value={fmt}>
                {FORMAT_META[fmt].label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={13}
            className="absolute right-2 pointer-events-none"
            style={{ color: 'var(--text-muted)' }}
          />
        </div>
      </div>

      {/* Center: View Mode Switcher */}
      <div
        className="flex items-center p-0.5 rounded-lg border"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {(
          [
            { id: 'graph', icon: GitBranch, label: t.views.graph },
            { id: 'tree', icon: ListTree, label: t.views.tree },
            { id: 'table', icon: Table2, label: t.views.table },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = viewMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeViewMode(item.id)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
                boxShadow: active ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              <Icon size={14} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Right: Import, Tools, Export, Theme, Locale */}
      <div className="flex items-center gap-1.5">
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.yaml,.yml,.xml,.csv,.tsv,.toml,.jsonl,.ndjson,.txt"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadFile(file);
            e.target.value = '';
          }}
        />

        {/* Import Menu */}
        <div className="relative" ref={importRef}>
          <button
            type="button"
            onClick={() => {
              setImportOpen((v) => !v);
              setExportOpen(false);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <FolderOpen size={14} />
            <span className="hidden lg:inline">{t.actions.import}</span>
            <ChevronDown size={12} />
          </button>

          {importOpen && (
            <div
              className="absolute right-0 mt-1.5 w-60 rounded-xl border p-1.5 shadow-xl z-50"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setImportOpen(false);
                  fileInputRef.current?.click();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-left cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                style={{ color: 'var(--text-primary)' }}
              >
                <Upload size={14} style={{ color: 'var(--accent-primary)' }} />
                <span>{t.actions.uploadFile}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportOpen(false);
                  onOpenUrlModal();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-left cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                style={{ color: 'var(--text-primary)' }}
              >
                <Globe size={14} style={{ color: 'var(--accent-primary)' }} />
                <span>{t.actions.loadUrl}</span>
              </button>
              <div
                className="my-1 border-t"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
              <div
                className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1"
                style={{ color: 'var(--text-muted)' }}
              >
                <Sparkles size={11} />
                <span>{t.actions.samples}</span>
              </div>
              {SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    setImportOpen(false);
                    onLoadSample(sample);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <span>{t.samples[sample.id]}</span>
                  <span
                    className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded"
                    style={{ backgroundColor: 'var(--bg-elevated)' }}
                  >
                    {sample.format}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Tools Button */}
        <button
          type="button"
          onClick={onOpenToolsModal}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
          title={t.actions.tools}
        >
          <Wrench size={14} style={{ color: 'var(--accent-primary)' }} />
          <span className="hidden lg:inline">{t.actions.tools}</span>
        </button>

        {/* Export Menu */}
        <div className="relative" ref={exportRef}>
          <button
            type="button"
            onClick={() => {
              setExportOpen((v) => !v);
              setImportOpen(false);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-opacity hover:opacity-95 text-white"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Download size={14} />
            <span className="hidden md:inline">{t.actions.export}</span>
            <ChevronDown size={12} />
          </button>

          {exportOpen && (
            <div
              className="absolute right-0 mt-1.5 w-56 rounded-xl border p-1.5 shadow-xl z-50"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onQuickExportSvg();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-left cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                style={{ color: 'var(--text-primary)' }}
              >
                <ImageIcon size={14} style={{ color: 'var(--accent-primary)' }} />
                <span>{t.actions.exportSvg}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onQuickExportPng();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-left cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                style={{ color: 'var(--text-primary)' }}
              >
                <ImageIcon size={14} style={{ color: 'var(--accent-primary)' }} />
                <span>{t.actions.exportPng}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onQuickExportJpeg();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-left cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                style={{ color: 'var(--text-primary)' }}
              >
                <ImageIcon size={14} style={{ color: 'var(--accent-primary)' }} />
                <span>{t.actions.exportJpeg}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onOpenExportModal();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-left cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 font-medium"
                style={{ color: 'var(--accent-primary)' }}
              >
                <Download size={14} />
                <span>{t.exportModal.title}...</span>
              </button>
              <div
                className="my-1 border-t"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onDownloadSource();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-left cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                style={{ color: 'var(--text-primary)' }}
              >
                <FileCode2 size={14} />
                <span>{t.actions.downloadSource}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onShareLink();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-left cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                style={{ color: 'var(--text-primary)' }}
              >
                <Link2 size={14} />
                <span>{t.actions.shareLink}</span>
              </button>
            </div>
          )}
        </div>

        {/* Support / Tip Coffee */}
        <button
          type="button"
          onClick={onOpenSupportModal}
          title={t.support.buttonTitle}
          aria-label={t.support.buttonTitle}
          className="p-1.5 rounded-lg border cursor-pointer transition-colors hover:opacity-90"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <Coffee size={15} />
        </button>

        {/* Locale Toggle */}
        <button
          type="button"
          onClick={onToggleLocale}
          title="RU / EN"
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <Languages size={13} />
          <span className="uppercase">{locale}</span>
        </button>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
          className="p-1.5 rounded-lg border cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>
    </header>
  );
};
