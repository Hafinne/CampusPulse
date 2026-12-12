'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, BarChart2, LifeBuoy, Lock, Clock } from 'lucide-react';
import { MOOD_CONFIGS, MoodLevel } from '../lib/types';
import OnboardingModal from '../components/OnboardingModal';

export default function HomePage() {
  const router = useRouter();
  const moodLevels: MoodLevel[] = [1, 2, 3, 4, 5];

  // Fitts's Law <15s optimization: tapping an emoji immediately launches Step 2
  const handleSelectMood = (level: MoodLevel) => {
    router.push(`/check-in?mood=${level}`);
  };

  return (
    <div className="relative min-h-[calc(100vh-140px)] flex flex-col justify-center py-8 sm:py-14 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto">
      <OnboardingModal />

      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-xl h-72 bg-gradient-to-tr from-purple-200/40 via-pink-100/30 to-amber-100/30 blur-3xl -z-10 rounded-full pointer-events-none" />

      {/* CLEAN HERO CHECK-IN CARD */}
      <div className="bg-white/95 backdrop-blur-md rounded-3xl p-6 sm:p-10 border border-purple-100 shadow-xl shadow-purple-500/5 text-center space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
            How are you feeling today?
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Tap one emoji to start your 15-second check-in.
          </p>
        </div>

        {/* 5 Large Thumb-Friendly Emojis (1-Tap Instant Launch) */}
        <div className="grid grid-cols-5 gap-2 sm:gap-3.5 max-w-xl mx-auto">
          {moodLevels.map((level) => {
            const config = MOOD_CONFIGS[level];
            return (
              <button
                key={level}
                type="button"
                onClick={() => handleSelectMood(level)}
                className="group flex flex-col items-center justify-center py-3.5 sm:py-5 px-1.5 rounded-2xl sm:rounded-3xl border-2 border-slate-100 bg-slate-50/70 hover:bg-white hover:border-violet-300 hover:shadow-md active:scale-95 transition-all cursor-pointer min-h-[88px]"
              >
                <span className="text-3xl sm:text-5xl group-hover:scale-110 transition-transform">
                  {config.emoji}
                </span>
                <span className="font-bold text-[10px] sm:text-xs text-slate-700 mt-1.5 leading-tight">
                  {config.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Minimal Trust Line */}
        <div className="flex items-center justify-center gap-4 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-violet-500" /> Under 15s
          </span>
          <span>•</span>
          <span className="inline-flex items-center gap-1">
            <Lock className="w-3.5 h-3.5 text-emerald-600" /> Anonymous &amp; voluntary
          </span>
        </div>
      </div>

      {/* COMPACT SECONDARY LINKS */}
      <div className="grid grid-cols-2 gap-3 mt-5">
        <Link
          href="/dashboard"
          className="p-4 rounded-2xl bg-white/90 border border-slate-200/80 hover:border-violet-200 shadow-xs transition-all flex items-center justify-between group"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-50 text-sky-600">
              <BarChart2 className="w-4 h-4" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-800">My Progress</span>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-violet-600 transition-colors" />
        </Link>

        <Link
          href="/support"
          className="p-4 rounded-2xl bg-white/90 border border-slate-200/80 hover:border-violet-200 shadow-xs transition-all flex items-center justify-between group"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
              <LifeBuoy className="w-4 h-4" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-800">Get Support</span>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-violet-600 transition-colors" />
        </Link>
      </div>
    </div>
  );
}
