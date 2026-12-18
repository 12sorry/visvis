import React, { useState } from 'react';
import { Globe, X } from 'lucide-react';
import type { Translations } from '../lib/i18n';

interface ImportUrlModalProps {
  t: Translations;
  onClose: () => void;
  onLoaded: (text: string, filename?: string) => void;
}

export const ImportUrlModal: React.FC<ImportUrlModalProps> = ({
  t,
  onClose,
  onLoaded,
}) => {
  const [url, setUrl] = useState('https://jsonplaceholder.typicode.com/users');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFetch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    let parsed: URL;
    try {
      parsed = new URL(url.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Protocol must be http or https');
      }
    } catch {
      setError(t.toasts.invalidUrl);
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch(parsed.toString());
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} ${resp.statusText}`);
      }
      const text = await resp.text();
      onLoaded(text, parsed.pathname);
      onClose();
    } catch (err) {
      setError(
        `${t.urlModal.fetchError}: ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.urlModal.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
    >
      <div
        className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div
          className="px-4 py-3 flex items-center justify-between border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2">
            <Globe size={16} style={{ color: 'var(--accent-primary)' }} />
            <span className="text-sm font-bold">{t.urlModal.title}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleFetch} className="p-4 space-y-3 text-xs">
          <p style={{ color: 'var(--text-secondary)' }}>{t.urlModal.subtitle}</p>
          <input
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={t.urlModal.urlPlaceholder}
            className="w-full px-3 py-2 rounded-xl border font-mono text-xs focus:outline-none"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
            }}
          />
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {t.urlModal.corsHint}
          </p>
          {error && (
            <div className="p-2.5 rounded-lg text-xs" style={{ color: 'var(--danger)', backgroundColor: 'rgba(225,29,72,0.1)' }}>
              {error}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {t.actions.cancel}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-3.5 py-1.5 rounded-lg font-semibold text-white cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              {loading ? t.urlModal.loading : t.urlModal.fetchButton}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
