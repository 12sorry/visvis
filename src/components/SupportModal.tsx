import React, { useState } from 'react';
import { Check, Coffee, Copy, ExternalLink, X } from 'lucide-react';
import type { Translations } from '../lib/i18n';

export const TON_WALLET_ADDRESS =
  'UQAFefBxRnSNoYmd0XFpb9dbM6_N0cBgQPbPGYqRzbuEpviO';

interface SupportModalProps {
  t: Translations;
  onClose: () => void;
  onCopyText: (text: string) => void;
}

export const SupportModal: React.FC<SupportModalProps> = ({
  t,
  onClose,
  onCopyText,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    onCopyText(TON_WALLET_ADDRESS);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.support.modalTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-4 py-3 flex items-center justify-between border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2">
            <Coffee size={16} style={{ color: 'var(--accent-primary)' }} />
            <span className="text-sm font-bold">{t.support.modalTitle}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X size={15} />
          </button>
        </div>

        <div className="p-4 space-y-3.5 text-xs">
          <p className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {t.support.description}
          </p>

          <div
            className="p-3 rounded-xl border space-y-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                {t.support.addressLabel}
              </span>
              <span
                className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-primary)',
                }}
              >
                {t.support.networkLabel}
              </span>
            </div>

            <div
              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border font-mono text-[11px]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <span className="break-all select-all">{TON_WALLET_ADDRESS}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="p-1.5 rounded-md border cursor-pointer shrink-0 transition-colors"
                style={{
                  backgroundColor: copied ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: copied ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: copied ? 'var(--accent-primary)' : 'var(--text-primary)',
                }}
                title={t.actions.copy}
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>

            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {t.support.networkWarning}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <a
              href={`ton://transfer/${TON_WALLET_ADDRESS}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold text-white transition-opacity hover:opacity-95"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <ExternalLink size={13} />
              <span>{t.support.openWallet}</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {t.actions.close}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
