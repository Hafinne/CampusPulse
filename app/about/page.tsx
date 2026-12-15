'use client';

import React from 'react';
import Link from 'next/link';
import {
  Globe2,
  ShieldCheck,
  Lock,
  ArrowRight,
  Users,
  Sparkles,
} from 'lucide-react';
import { useLang, useT } from '../../lib/i18n';

const TEAM_MEMBERS = [
  {
    name: 'Abdurrahman Güvensin',
    dept: { en: 'Psychology', tr: 'Psikoloji' },
    role: {
      en: 'Behavioural & Ethics Lead — 3+1 flow, thresholds & de-escalation copy',
      tr: 'Davranış ve etik sorumlusu — 3+1 akış, eşikler ve sakinleştirici metinler',
    },
  },
  {
    name: 'Şaban Ulugöl',
    dept: { en: 'Industrial Engineering', tr: 'Endüstri Mühendisliği' },
    role: {
      en: 'Process & Triage Lead — Weighted scoring, queue model & pilot analytics',
      tr: 'Süreç ve önceliklendirme sorumlusu — Ağırlıklı puanlama, sıra modeli ve pilot analizi',
    },
  },
  {
    name: 'Hanife Korkmaz & Hakan Gündoğ',
    dept: { en: 'Computer Engineering', tr: 'Bilgisayar Mühendisliği' },
    role: {
      en: 'PWA, Security & Backend — Next.js, Supabase RLS, salted UUIDs & portals',
      tr: 'PWA, güvenlik ve arka uç — Next.js, Supabase RLS, anonim kimlikler ve paneller',
    },
  },
  {
    name: 'Hilmi Borazan',
    dept: { en: 'Mechanical Engineering', tr: 'Makine Mühendisliği' },
    role: {
      en: 'Human Factors & Ergonomics — Fitts’s Law thumb-zone & <15s mobile flow',
      tr: 'İnsan faktörleri ve ergonomi — Fitts Yasası başparmak bölgesi ve 15 sn altı mobil akış',
    },
  },
];

export default function AboutPage() {
  const lang = useLang();
  const t = useT();
  return (
    <div className="py-8 sm:py-12 px-4 sm:px-6 max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2.5">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sage-100 text-sage-800 text-xs font-bold">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>{t('Abdullah Gül University • GLB 300', 'Abdullah Gül Üniversitesi • GLB 300')}</span>
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
          {lang === 'tr' ? (
            <>
              Campus<span className="text-sage-600">Pulse</span> Hakkında
            </>
          ) : (
            <>
              About Campus<span className="text-sage-600">Pulse</span>
            </>
          )}
        </h1>
        <p className="text-sm text-slate-600">
          {t(
            'A privacy-preserving 15-second daily well-being check-in shifting campus support from reactive crisis response to proactive early care.',
            'Gizliliği koruyan, 15 saniyelik bir günlük iyi oluş kaydı. Kampüs desteğini krize tepki vermekten erken ve önleyici bakıma taşır.'
          )}
        </p>
      </div>

      {/* UN SDGs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-3xl bg-emerald-50/70 border border-emerald-200 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase text-emerald-800 bg-emerald-200/70 px-2.5 py-0.5 rounded-full">
              {t('UN SDG 3 • Target 3.4', 'BM SKA 3 • Hedef 3.4')}
            </span>
            <Globe2 className="w-5 h-5 text-emerald-600" />
          </div>
          <h2 className="text-lg font-black text-emerald-950">{t('Good Health & Well-Being', 'Sağlık ve kaliteli yaşam')}</h2>
          <p className="text-xs text-slate-700 leading-relaxed">
            {t(
              'Lowers stigma around mental health support through daily micro check-ins and voluntary soft-nudge referrals after 4 consecutive low-mood days.',
              'Kısa günlük kayıtlar ve 4 gün üst üste düşük ruh hali sonrası gönüllü destek önerisiyle ruh sağlığı desteğine dair damgalanmayı azaltır.'
            )}
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-sky-50/70 border border-sky-200 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase text-sky-800 bg-sky-200/70 px-2.5 py-0.5 rounded-full">
              {t('UN SDG 16 • Target 16.1', 'BM SKA 16 • Hedef 16.1')}
            </span>
            <ShieldCheck className="w-5 h-5 text-sky-600" />
          </div>
          <h2 className="text-lg font-black text-sky-950">{t('Peace & Safe Institutions', 'Barış ve güçlü kurumlar')}</h2>
          <p className="text-xs text-slate-700 leading-relaxed">
            {t(
              'Provides an anonymous, name-free Peer Signal so campus counselors can spot rising social isolation early and respond peacefully before risks escalate.',
              'Anonim ve isimsiz arkadaş sinyali sayesinde kampüs danışmanları artan sosyal yalnızlığı erkenden fark edip riskler büyümeden müdahale edebilir.'
            )}
          </p>
        </div>
      </div>

      {/* Interdisciplinary AGU Team */}
      <div className="bg-white rounded-3xl p-6 border border-sage-100 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-sage-600" />
          <h2 className="text-lg font-black text-slate-900">{t('Interdisciplinary AGU Team', 'Disiplinlerarası AGÜ ekibi')}</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {TEAM_MEMBERS.map((member) => (
            <div
              key={member.name}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <strong className="text-slate-900 text-sm">{member.name}</strong>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sage-100 text-sage-800">
                  {member.dept[lang]}
                </span>
              </div>
              <p className="text-slate-600">{member.role[lang]}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Compact Ethics Charter */}
      <div id="ethics" className="bg-slate-900 text-white rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-sage-400" />
          <h2 className="text-base font-black">{t('Ethics & Privacy Commitments', 'Etik ve gizlilik taahhütleri')}</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
          <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700">
            <strong className="text-white block mb-0.5">{t('Anonymous IDs', 'Anonim kimlikler')}</strong>
            {t(
              'Zero names, emails, or student IDs required. Protected by HMAC-SHA256 + Supabase RLS.',
              'Ad, e-posta veya öğrenci numarası gerekmez. HMAC-SHA256 ve Supabase RLS ile korunur.'
            )}
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700">
            <strong className="text-white block mb-0.5">{t('Strictly Non-Diagnostic', 'Kesinlikle teşhis koymaz')}</strong>
            {t(
              'Never assigns psychiatric labels, medical diagnoses, or algorithmic violence predictions.',
              'Asla psikiyatrik etiket, tıbbi teşhis veya algoritmik şiddet tahmini üretmez.'
            )}
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700">
            <strong className="text-white block mb-0.5">{t('Voluntary Support & 24/7 Access', 'Gönüllü destek ve 7/24 erişim')}</strong>
            {t(
              'Optional counselor referrals under pseudonyms; 112 and Alo 183 are always one tap away.',
              'Takma adla isteğe bağlı danışman yönlendirmesi; 112 ve Alo 183 her zaman bir dokunuş uzağında.'
            )}
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700">
            <strong className="text-white block mb-0.5">{t('Aggregated Reporting Only', 'Yalnızca toplu raporlama')}</strong>
            {t(
              'No individual-level data is ever published in GLB 300 posters, reports, or presentations.',
              'GLB 300 posterlerinde, raporlarında veya sunumlarında hiçbir zaman bireysel veri yayımlanmaz.'
            )}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <Link
            href="/check-in"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sage-600 text-white font-bold text-xs hover:bg-sage-500 transition-colors"
          >
            <span>{t('Start 15s Check-in', '15 sn\'lik kayda başla')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
