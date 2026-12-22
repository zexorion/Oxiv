'use client';

import React, { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { SiBuymeacoffee } from 'react-icons/si';
import { useI18n } from '@/lib/i18n';

const BMC_URL = 'https://buymeacoffee.com/zexorion';
const BMC_LABEL = 'buymeacoffee.com/zexorion';

export function BuyMeCoffeeCard() {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(BMC_URL);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-xl mx-auto w-full rounded-xl bg-[var(--colors-surface-card)] border border-[var(--colors-hairline)] p-6 sm:p-7 space-y-5 shadow-xs text-start">
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-lg bg-[var(--colors-surface-elevated)] border border-[var(--colors-hairline)] flex items-center justify-center text-[var(--colors-ink)] shrink-0">
          <SiBuymeacoffee className="w-5 h-5" />
        </span>
        <h2 className="font-display text-xl font-bold text-[var(--colors-ink)] tracking-tight">
          {t.support.bmcTitle}
        </h2>
      </div>

      <p className="font-body text-xs sm:text-sm text-[var(--colors-body)] leading-relaxed">
        {t.support.bmcDesc}
      </p>

      <a
        href={BMC_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--colors-ink)] text-[var(--colors-canvas)] font-body font-semibold text-xs sm:text-sm shadow-xs hover:opacity-90 active:scale-95 transition-all"
      >
        <span>{t.support.bmcBtn}</span>
        <ExternalLink className="w-3.5 h-3.5 rtl:-scale-x-100" />
      </a>

      <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg border border-dashed border-[var(--colors-hairline)]">
        <span dir="ltr" className="font-mono text-xs text-[var(--colors-muted)] truncate">
          {BMC_LABEL}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex items-center gap-1.5 shrink-0 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
            copied
              ? 'text-emerald-400'
              : 'text-[var(--colors-muted)] hover:text-[var(--colors-ink)]'
          }`}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? t.support.bmcCopied : t.support.bmcCopyLink}</span>
        </button>
      </div>
    </div>
  );
}

export default BuyMeCoffeeCard;
