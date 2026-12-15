'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, Lock, PhoneCall, Sparkles, ArrowRight, BellRing, KeyRound } from 'lucide-react';
import type { BaselineDemographics } from '../lib/types';
import {
  CONSENT_REQUIRED_EVENT,
  fetchOnboardingStatus,
  submitOnboarding,
} from '../lib/apiClient';
import { useLang, useT } from '../lib/i18n';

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

// Turkish wording for the baseline questions and answers (stored values stay English)
const BASELINE_TR: Record<string, string> = {
  Age: 'Yaş',
  'Where does your family live?': 'Ailen nerede yaşıyor?',
  'How would you describe your monthly income?': 'Aylık gelirini nasıl tanımlarsın?',
  'Are your parents married?': 'Annen ve baban evli mi?',
  'Are your parents alive?': 'Annen ve baban hayatta mı?',
  'Prefer not to say': 'Belirtmek istemiyorum',
  Village: 'Köy',
  Town: 'Kasaba / ilçe',
  'City center': 'Şehir merkezi',
  Low: 'Az',
  Medium: 'Orta',
  High: 'Çok',
  Married: 'Evli',
  'Divorced / Separated': 'Boşanmış / ayrı',
  Other: 'Diğer',
  'Both alive': 'İkisi de hayatta',
  'Only mother': 'Sadece annem',
  'Only father': 'Sadece babam',
  Neither: 'İkisi de hayatta değil',
};

export default function OnboardingModal() {
  const lang = useLang();
  const t = useT();
  const label = (text: string) => (lang === 'tr' ? BASELINE_TR[text] ?? text : text);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [answers, setAnswers] = useState<Partial<Record<BaselineField, string>>>({});
  const [pilotCodeRequired, setPilotCodeRequired] = useState(false);
  const [pilotCode, setPilotCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // The server is the source of truth: consent and the pilot code are checked there.
    const check = () =>
      fetchOnboardingStatus()
        .then((res) => {
          if (cancelled) return;
          setPilotCodeRequired(res.pilotCodeRequired);
          if (!res.consentAccepted) setOpen(true);
        })
        .catch(() => {
          // Offline: writes will be refused and re-trigger this check later
        });

    void check();
    // A write was refused because this identity has not finished the welcome step
    const onConsentRequired = () => void check();
    window.addEventListener(CONSENT_REQUIRED_EVENT, onConsentRequired);
    return () => {
      cancelled = true;
      window.removeEventListener(CONSENT_REQUIRED_EVENT, onConsentRequired);
    };
  }, []);

  if (!open) return null;

  const finish = async (includeBaseline: boolean) => {
    if (pilotCodeRequired && !pilotCode.trim()) {
      setError(t('Please enter the pilot code you were given.', 'Lütfen sana verilen pilot kodunu yaz.'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      // Only answered questions are sent; unanswered stay empty (skipped),
      // which researchers can distinguish from an explicit "Prefer not to say".
      const baseline = includeBaseline ? (answers as BaselineDemographics) : undefined;

      await submitOnboarding({
        consentAccepted: true,
        baseline,
        pilotCode: pilotCodeRequired ? pilotCode : undefined,
      });
      setOpen(false);
    } catch (err) {
      // Stay open: without saved consent the server refuses every check-in
      setError(err instanceof Error ? err.message : t('Could not save. Please try again.', 'Kaydedilemedi. Lütfen tekrar dene.'));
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
      <div className="w-full max-w-md bg-white rounded-3xl border border-sage-100 shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        {/* Compact Header */}
        <div className="bg-gradient-to-r from-sage-600 to-sage-600 px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full">
              <Sparkles className="w-3 h-3 text-yellow-300" />
              <span>AGU GLB 300 Pilot</span>
            </span>
            <span className="text-[11px] text-sage-100 font-medium">{t('One-time setup', 'Tek seferlik kurulum')}</span>
          </div>
          <h2 id="onboarding-title" className="text-lg font-black mt-1.5">
            {t('Welcome to CampusPulse', "CampusPulse'a hoş geldin")}
          </h2>
        </div>

        <div className="p-5 space-y-5 text-xs">
          {/* Plain-Language 3-Bullet Privacy Notice (Proposal Section 8.2) */}
          <div className="space-y-2.5">
            <div className="flex items-start gap-2.5 text-slate-700">
              <Lock className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>{t('100% Anonymous:', '%100 anonim:')}</strong>{' '}
                {t(
                  'Uses a salted random ID — never asks for your name or student number.',
                  'Rastgele bir kimlik kullanır; adını veya öğrenci numaranı asla sormaz.'
                )}
              </span>
            </div>
            <div className="flex items-start gap-2.5 text-slate-700">
              <ShieldCheck className="w-4 h-4 text-sage-600 shrink-0 mt-0.5" />
              <span>
                <strong>{t('Daily Well-Being Check-in:', 'Günlük iyi oluş kaydı:')}</strong>{' '}
                {t(
                  'Takes ~15 seconds. Not a medical diagnosis and does not replace professional counseling.',
                  'Yaklaşık 15 saniye sürer. Tıbbi bir teşhis değildir ve profesyonel danışmanlığın yerini tutmaz.'
                )}
              </span>
            </div>
            <div className="flex items-start gap-2.5 text-slate-700">
              <PhoneCall className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              {lang === 'tr' ? (
                <span>
                  <strong>7/24 destek:</strong> Acil durum hatları (<strong>112</strong> ve{' '}
                  <strong>Alo 183</strong>) her zaman bir dokunuş uzağında.
                </span>
              ) : (
                <span>
                  <strong>24/7 Support:</strong> Emergency contacts (<strong>112</strong> &amp;{' '}
                  <strong>Alo 183</strong>) are always one tap away.
                </span>
              )}
            </div>
            <div className="flex items-start gap-2.5 text-slate-700">
              <BellRing className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>{t('Safety check:', 'Güvenlik kontrolü:')}</strong>{' '}
                {t(
                  'If your note mentions self-harm, an anonymous alert (your ID only, never your name) is sent to campus counselors.',
                  'Notunda kendine zarar vermeyle ilgili ifadeler geçerse kampüs danışmanlarına anonim bir uyarı gider (yalnızca kimlik numaran, asla adın değil).'
                )}
              </span>
            </div>
          </div>

          {/* Optional Anonymous Baseline Demographics (Psychology Research Context) */}
          <div className="pt-4 border-t border-slate-100 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">
                {t('Optional Context (Anonymous)', 'İsteğe bağlı sorular (anonim)')}
              </span>
              <span className="text-[10px] font-semibold text-slate-400">
                {t('Skip anytime • Research only', 'İstediğin zaman geçebilirsin • Sadece araştırma için')}
              </span>
            </div>

            {BASELINE_QUESTIONS.map((q) => (
              <div key={q.field} className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-500 block">{label(q.label)}</span>
                <div className="flex flex-wrap gap-1.5">
                  {q.options.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={answers[q.field] === opt.value}
                      onClick={() => toggleAnswer(q.field, opt.value)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        answers[q.field] === opt.value
                          ? 'bg-sage-600 text-white border-sage-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sage-300'
                      }`}
                    >
                      {label(opt.label)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {pilotCodeRequired && (
            <div className="pt-4 border-t border-slate-100 space-y-1.5">
              <label htmlFor="pilot-code" className="font-bold text-slate-800 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-sage-600" />
                <span>{t('Pilot code', 'Pilot kodu')}</span>
              </label>
              <input
                id="pilot-code"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                value={pilotCode}
                onChange={(e) => {
                  setPilotCode(e.target.value);
                  setError(null);
                }}
                placeholder={t('Enter the code', 'Kodu buraya yaz')}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold tracking-wider uppercase focus:outline-none focus:border-sage-400"
              />
            </div>
          )}

          {error && (
            <p role="alert" className="text-[11px] font-semibold text-rose-600">
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="pt-2 space-y-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void finish(hasSelectedAny)}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sage-600 to-sage-600 text-white font-extrabold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>
                {saving
                  ? t('Starting...', 'Başlatılıyor...')
                  : t('I Understand — Start Anonymously', 'Anladım, anonim olarak başla')}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {hasSelectedAny && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void finish(false)}
                className="w-full py-2 text-[11px] font-semibold text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                {t('Skip optional context & continue', 'İsteğe bağlı soruları geç ve devam et')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
