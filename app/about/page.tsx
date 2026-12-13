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

const TEAM_MEMBERS = [
  {
    name: 'Abdurrahman Güvensin',
    dept: 'Psychology',
    role: 'Behavioural & Ethics Lead — 3+1 flow, thresholds & de-escalation copy',
  },
  {
    name: 'Şaban Ulugöl',
    dept: 'Industrial Engineering',
    role: 'Process & Triage Lead — Weighted scoring, queue model & pilot analytics',
  },
  {
    name: 'Hanife Korkmaz & Hakan Gündoğ',
    dept: 'Computer Engineering',
    role: 'PWA, Security & Backend — Next.js, Supabase RLS, salted UUIDs & portals',
  },
  {
    name: 'Hilmi Borazan',
    dept: 'Mechanical Engineering',
    role: 'Human Factors & Ergonomics — Fitts’s Law thumb-zone & <15s mobile flow',
  },
];

export default function AboutPage() {
  return (
    <div className="py-8 sm:py-12 px-4 sm:px-6 max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2.5">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-100 text-violet-800 text-xs font-bold">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>Abdullah Gül University • GLB 300</span>
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
          About Campus<span className="text-violet-600">Pulse</span>
        </h1>
        <p className="text-sm text-slate-600">
          A privacy-preserving 15-second daily well-being check-in shifting campus support from
          reactive crisis response to proactive early care.
        </p>
      </div>

      {/* UN SDGs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-3xl bg-emerald-50/70 border border-emerald-200 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase text-emerald-800 bg-emerald-200/70 px-2.5 py-0.5 rounded-full">
              UN SDG 3 • Target 3.4
            </span>
            <Globe2 className="w-5 h-5 text-emerald-600" />
          </div>
          <h2 className="text-lg font-black text-emerald-950">Good Health &amp; Well-Being</h2>
          <p className="text-xs text-slate-700 leading-relaxed">
            Lowers stigma around mental health support through daily micro check-ins and voluntary
            Tier 1 soft-nudge referrals after 4 consecutive low-mood days.
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-sky-50/70 border border-sky-200 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase text-sky-800 bg-sky-200/70 px-2.5 py-0.5 rounded-full">
              UN SDG 16 • Target 16.1
            </span>
            <ShieldCheck className="w-5 h-5 text-sky-600" />
          </div>
          <h2 className="text-lg font-black text-sky-950">Peace &amp; Safe Institutions</h2>
          <p className="text-xs text-slate-700 leading-relaxed">
            Provides an anonymous, name-free Peer Signal so campus counselors can spot rising social
            isolation early and respond peacefully before risks escalate.
          </p>
        </div>
      </div>

      {/* Interdisciplinary AGU Team */}
      <div className="bg-white rounded-3xl p-6 border border-purple-100 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-violet-600" />
          <h2 className="text-lg font-black text-slate-900">Interdisciplinary AGU Team</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {TEAM_MEMBERS.map((member) => (
            <div
              key={member.name}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <strong className="text-slate-900 text-sm">{member.name}</strong>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-800">
                  {member.dept}
                </span>
              </div>
              <p className="text-slate-600">{member.role}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Compact Ethics Charter */}
      <div id="ethics" className="bg-slate-900 text-white rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-violet-400" />
          <h2 className="text-base font-black">Ethics &amp; Privacy Commitments</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
          <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700">
            <strong className="text-white block mb-0.5">Salted Cryptographic UUIDs</strong>
            Zero names, emails, or student IDs required. Protected by HMAC-SHA256 + Supabase RLS.
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700">
            <strong className="text-white block mb-0.5">Strictly Non-Diagnostic</strong>
            Never assigns psychiatric labels, medical diagnoses, or algorithmic violence predictions.
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700">
            <strong className="text-white block mb-0.5">Voluntary Support &amp; 24/7 Access</strong>
            Optional counselor referrals under pseudonyms; 112 and Alo 183 are always one tap away.
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700">
            <strong className="text-white block mb-0.5">Aggregated Reporting Only</strong>
            No individual-level data is ever published in GLB 300 posters, reports, or presentations.
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <Link
            href="/check-in"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-violet-600 text-white font-bold text-xs hover:bg-violet-500 transition-colors"
          >
            <span>Start 15s Check-in</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
