import React from 'react';
import Link from 'next/link';
import {
  PhoneCall,
  Building2,
  Clock,
  MapPin,
  ExternalLink,
  Coffee,
  Compass,
  Heart,
  ShieldAlert,
} from 'lucide-react';

export default function SupportPage() {
  return (
    <div className="py-8 sm:py-12 px-4 sm:px-6 max-w-3xl mx-auto space-y-6">
      <div className="text-center space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Campus Support &amp; Helplines
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Confidential campus counseling and 24/7 crisis lines — always available.
        </p>
      </div>

      {/* 1. 24/7 CRISIS HELPLINES (FIRST FOR FAST ACCESS) */}
      <div className="bg-rose-50/80 rounded-3xl p-5 sm:p-6 border-2 border-rose-200 space-y-3.5">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-rose-600 text-white shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-rose-950">24/7 Immediate Crisis Support</h2>
            <p className="text-xs text-rose-800">
              In immediate danger or acute distress, call directly:
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <a
            href="tel:112"
            className="bg-white p-4 rounded-2xl border border-rose-200 hover:border-rose-400 transition-colors flex flex-col justify-between gap-1"
          >
            <span className="font-bold text-rose-600 text-[11px] uppercase flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5" /> Emergency (TR / EU)
            </span>
            <strong className="text-lg font-black text-slate-900">112</strong>
            <span className="text-slate-500 text-[11px]">Acil Çağrı Merkezi</span>
          </a>

          <a
            href="tel:183"
            className="bg-white p-4 rounded-2xl border border-rose-200 hover:border-rose-400 transition-colors flex flex-col justify-between gap-1"
          >
            <span className="font-bold text-violet-700 text-[11px] uppercase flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5" /> Social Support (TR)
            </span>
            <strong className="text-lg font-black text-slate-900">Alo 183</strong>
            <span className="text-slate-500 text-[11px]">24/7 psychological support</span>
          </a>

          <a
            href="tel:988"
            className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-violet-300 transition-colors flex flex-col justify-between gap-1"
          >
            <span className="font-bold text-slate-600 text-[11px] uppercase flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5" /> International / US
            </span>
            <strong className="text-lg font-black text-slate-900">988</strong>
            <span className="text-slate-500 text-[11px]">Suicide &amp; Crisis Lifeline</span>
          </a>
        </div>
      </div>

      {/* 2. AGU PDRM CAMPUS COUNSELING */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-purple-100 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-violet-100 text-violet-700">
              <Heart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">
                AGU Psychological Counseling (PDRM)
              </h2>
              <p className="text-xs text-slate-500">Free &amp; strictly confidential for AGU students</p>
            </div>
          </div>
          <a
            href="https://www.agu.edu.tr"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-bold text-violet-700 hover:underline"
          >
            <span>agu.edu.tr</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-violet-600" /> Location
            </span>
            <p className="text-slate-600">AGU Sümer Campus, Kayseri (Student Center / PDRM)</p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-violet-600" /> Office Hours
            </span>
            <p className="text-slate-600">Mon – Fri • 08:30 – 17:30</p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-violet-600" /> Appointments
            </span>
            <p className="text-slate-600">
              AGU Student Affairs / PDRM or{' '}
              <Link href="/dashboard#talk" className="font-bold text-violet-700 underline">
                anonymous request via CampusPulse
              </Link>
            </p>
          </div>
        </div>
      </div>

      {/* 3. EVERYDAY RESETS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="p-4 rounded-2xl bg-white border border-purple-100 space-y-1">
          <span className="font-bold text-violet-950 flex items-center gap-1.5">
            <Coffee className="w-4 h-4 text-violet-600" /> Connect with Peers
          </span>
          <p className="text-slate-500">Take a short coffee break with a classmate or friend.</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-purple-100 space-y-1">
          <span className="font-bold text-sky-950 flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-sky-600" /> Campus Quiet Spaces
          </span>
          <p className="text-slate-500">Step outside to Sümer Campus lawns or quiet library corners.</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-purple-100 space-y-1">
          <span className="font-bold text-emerald-950 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-emerald-600" /> Academic Advisors
          </span>
          <p className="text-slate-500">Talk to instructors early if course loads feel overwhelming.</p>
        </div>
      </div>

      <p className="text-center text-[11px] text-slate-400">
        CampusPulse is a voluntary daily check-in tool and does not replace professional counseling.
      </p>
    </div>
  );
}
