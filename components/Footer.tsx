'use client';

import React from 'react';
import Link from 'next/link';
import { HeartPulse, ShieldCheck, Globe2 } from 'lucide-react';
import { useT } from '../lib/i18n';

export default function Footer() {
  const t = useT();
  return (
    <footer className="bg-slate-900 text-slate-400 py-8 border-t border-slate-800">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-sage-500 to-peach-500 flex items-center justify-center text-white">
              <HeartPulse className="w-4 h-4" />
            </div>
            <div>
              <span className="text-base font-black text-white">
                Campus<span className="text-sage-400">Pulse</span>
              </span>
              <span className="block text-[11px] text-slate-400">
                {t('Abdullah Gül University • GLB 300 Interdisciplinary Project', 'Abdullah Gül Üniversitesi • GLB 300 Disiplinlerarası Proje')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <Link href="/check-in" className="hover:text-white transition-colors">
              {t('Check-in', 'Kayıt')}
            </Link>
            <Link href="/dashboard" className="hover:text-white transition-colors">
              {t('My Progress', 'Gelişimim')}
            </Link>
            <Link href="/support" className="hover:text-white transition-colors">
              {t('Support', 'Destek')}
            </Link>
            <Link href="/about" className="hover:text-white transition-colors">
              {t('About & Ethics', 'Hakkında ve Etik')}
            </Link>
            <Link
              href="/counselor-demo"
              className="text-amber-300 hover:text-amber-200 transition-colors"
            >
              {t('Counselor Portal ↗', 'Danışman Paneli ↗')}
            </Link>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-800/60">
              <Globe2 className="w-3 h-3" /> SDG 3
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-950/80 text-sky-300 border border-sky-800/60">
              <ShieldCheck className="w-3 h-3" /> SDG 16
            </span>
            <span className="text-slate-500">
              {t('Anonymous ID • Non-diagnostic • 24/7 Emergency: 112 / Alo 183', 'Anonim kimlik • Teşhis koymaz • 7/24 Acil: 112 / Alo 183')}
            </span>
          </div>
          <span className="text-slate-500">© 2026 CampusPulse • {t('AGU', 'AGÜ')}</span>
        </div>
      </div>
    </footer>
  );
}
