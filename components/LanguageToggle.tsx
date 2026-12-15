'use client';

import React, { useEffect } from 'react';
import { setLang, useLang, type Lang } from '../lib/i18n';

const OPTIONS: { value: Lang; label: string }[] = [
  { value: 'tr', label: 'TR' },
  { value: 'en', label: 'EN' },
];

/** Compact TR | EN switch; the choice is remembered on this device. */
export default function LanguageToggle() {
  const lang = useLang();

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <div
      role="group"
      aria-label="Language / Dil"
      className="inline-flex items-center rounded-full border border-sage-200 bg-white p-0.5 text-[11px] font-bold"
    >
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          aria-pressed={lang === opt.value}
          onClick={() => setLang(opt.value)}
          className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
            lang === opt.value ? 'bg-sage-600 text-white' : 'text-slate-500 hover:text-sage-700'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
