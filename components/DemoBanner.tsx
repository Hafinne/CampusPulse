'use client';

import React from 'react';
import { PhoneCall } from 'lucide-react';
import { useT } from '../lib/i18n';

/**
 * Ultra-slim 1-line transparency & 24/7 crisis strip (Proposal Section 8.2):
 * Guarantees non-replacement notice and 24/7 crisis contacts are visible on
 * every public screen without cluttering the interface.
 */
export default function DemoBanner() {
  const t = useT();
  return (
    <div className="bg-slate-900 text-slate-200 text-[11px] py-1.5 px-3 relative z-50">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 flex-wrap">
        <span className="text-slate-300">
          {t('Daily well-being check-in • Not medical care', 'Günlük iyi oluş kaydı • Tıbbi bakım değildir')}
        </span>
        <div className="flex items-center gap-2 font-semibold">
          <span className="text-rose-300 inline-flex items-center gap-1">
            <PhoneCall className="w-3 h-3" />
            <span>{t('24/7 Crisis:', '7/24 Kriz:')}</span>
          </span>
          <a href="tel:112" className="text-white hover:text-rose-300 underline underline-offset-2">
            112
          </a>
          <span className="text-slate-500">/</span>
          <a href="tel:183" className="text-white hover:text-rose-300 underline underline-offset-2">
            Alo 183
          </a>
        </div>
      </div>
    </div>
  );
}
