'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, Lock, PhoneCall, Sparkles, ArrowRight, BellRing } from 'lucide-react';
import type { BaselineDemographics } from '../lib/types';
import { fetchOnboardingStatus, submitOnboarding } from '../lib/apiClient';

const CONSENT_LOCAL_KEY = 'campuspulse_consent_accepted_v1';

type BaselineField = keyof Required<BaselineDemographics>;

const PREFER_NOT = { value: 'prefer-not-to-say', label: 'Prefer not to say' } as const;

// Psychology-team baseline questions (all optional, asked once on first visit).
const BASELINE_QUESTIONS: {
  field: BaselineField;
  label: string;
  options: { value: string; label: string }[];
}[] = [
  {
    field: 'ageRange',
    label: 'Age',
    options: [
      { value: '17-18', label: '17–18' },
      { value: '19-20', label: '19–20' },
      { value: '21-22', label: '21–22' },
      { value: '23-plus', label: '23+' },
      PREFER_NOT,
    ],
  },
  {
    field: 'settlementType',
    label: 'Where does your family live?',
    options: [
      { value: 'village', label: 'Village' },
      { value: 'town', label: 'Town' },
      { value: 'city-center', label: 'City center' },
      PREFER_NOT,
    ],
  },
  {
    field: 'incomeLevel',
    label: 'How would you describe your monthly income?',
    options: [
      { value: 'low', label: 'Low' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High' },
      PREFER_NOT,
    ],
  },
  {
    field: 'parentsMaritalStatus',
    label: 'Are your parents married?',
    options: [
      { value: 'married', label: 'Married' },
      { value: 'divorced-separated', label: 'Divorced / Separated' },
      { value: 'other', label: 'Other' },
      PREFER_NOT,
    ],
  },
  {
    field: 'parentsLivingStatus',
    label: 'Are your parents alive?',
    options: [
      { value: 'both-alive', label: 'Both alive' },
      { value: 'only-mother-alive', label: 'Only mother' },
      { value: 'only-father-alive', label: 'Only father' },
      { value: 'neither-alive', label: 'Neither' },
      PREFER_NOT,
    ],
  },
];

export default function OnboardingModal() {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [answers, setAnswers] = useState<Partial<Record<BaselineField, string>>>({});

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Fast local check so returning students never get slowed down on <15s check-in
    if (localStorage.getItem(CONSENT_LOCAL_KEY) === '1') return;

    let cancelled = false;
    fetchOnboardingStatus()
      .then((res) => {
        if (cancelled) return;
        if (res.consentAccepted) {
          localStorage.setItem(CONSENT_LOCAL_KEY, '1');
        } else {
          setOpen(true);
        }
      })
      .catch(() => {
        // Non-blocking: let student proceed smoothly if offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!open) return null;

  const finish = async (includeBaseline: boolean) => {
    setSaving(true);
    try {
      // Only answered questions are sent; unanswered stay empty (skipped),
      // which researchers can distinguish from an explicit "Prefer not to say".
      const baseline = includeBaseline ? (answers as BaselineDemographics) : undefined;

      await submitOnboarding({ consentAccepted: true, baseline });
      localStorage.setItem(CONSENT_LOCAL_KEY, '1');
      setOpen(false);
    } catch {
      // Allow closing even if request fails transiently
      localStorage.setItem(CONSENT_LOCAL_KEY, '1');
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const hasSelectedAny = Object.keys(answers).length > 0;

  const toggleAnswer = (field: BaselineField, value: string) =>
    setAnswers((prev) => {
      const next = { ...prev };
      if (next[field] === value) delete next[field];
      else next[field] = value;
      return next;
    });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-pop-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="w-full max-w-md bg-white rounded-3xl border border-purple-100 shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        {/* Compact Header */}
        <div className="bg-gradient-to-r from-violet-600 to-purple-600 px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full">
              <Sparkles className="w-3 h-3 text-yellow-300" />
              <span>AGU GLB 300 Pilot</span>
            </span>
            <span className="text-[11px] text-violet-100 font-medium">One-time setup</span>
          </div>
          <h2 id="onboarding-title" className="text-lg font-black mt-1.5">
            Welcome to CampusPulse
          </h2>
        </div>

        <div className="p-5 space-y-5 text-xs">
          {/* Plain-Language 3-Bullet Privacy Notice (Proposal Section 8.2) */}
          <div className="space-y-2.5">
            <div className="flex items-start gap-2.5 text-slate-700">
              <Lock className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>100% Anonymous:</strong> Uses a salted random ID — never asks for your name
                or student number.
              </span>
            </div>
            <div className="flex items-start gap-2.5 text-slate-700">
              <ShieldCheck className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
              <span>
                <strong>Daily Well-Being Check-in:</strong> Takes ~15 seconds. Not a medical
                diagnosis and does not replace professional counseling.
              </span>
            </div>
            <div className="flex items-start gap-2.5 text-slate-700">
              <PhoneCall className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>
                <strong>24/7 Support:</strong> Emergency contacts (<strong>112</strong> &amp;{' '}
                <strong>Alo 183</strong>) are always one tap away.
              </span>
            </div>
            <div className="flex items-start gap-2.5 text-slate-700">
              <BellRing className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Safety check:</strong> If your note mentions self-harm, an anonymous alert
                (your ID only, never your name) is sent to campus counselors.
              </span>
            </div>
          </div>

          {/* Optional Anonymous Baseline Demographics (Psychology Research Context) */}
          <div className="pt-4 border-t border-slate-100 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">
                Optional Context (Anonymous)
              </span>
              <span className="text-[10px] font-semibold text-slate-400">
                Skip anytime • Research only
              </span>
            </div>

            {BASELINE_QUESTIONS.map((q) => (
              <div key={q.field} className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-500 block">{q.label}</span>
                <div className="flex flex-wrap gap-1.5">
                  {q.options.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={answers[q.field] === opt.value}
                      onClick={() => toggleAnswer(q.field, opt.value)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        answers[q.field] === opt.value
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-violet-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="pt-2 space-y-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void finish(hasSelectedAny)}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 text-white font-extrabold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>{saving ? 'Starting...' : 'I Understand — Start Anonymously'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {hasSelectedAny && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void finish(false)}
                className="w-full py-2 text-[11px] font-semibold text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                Skip optional context &amp; continue
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
