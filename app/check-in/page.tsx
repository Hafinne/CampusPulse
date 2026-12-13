'use client';

import React, { Suspense, useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  BarChart2,
  LifeBuoy,
  RotateCcw,
  Timer,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import MoodSelector from '../../components/MoodSelector';
import CampusFeelingSelector from '../../components/CampusFeelingSelector';
import PeerSupportSelector from '../../components/PeerSupportSelector';
import ConfettiCelebration from '../../components/ConfettiCelebration';
import { TEST_TOOLS_ENABLED } from '../../lib/featureFlags';
import CrisisHotlineModal from '../../components/CrisisHotlineModal';
import PilotFeedbackCard from '../../components/PilotFeedbackCard';
import OnboardingModal from '../../components/OnboardingModal';
import { submitCheckIn } from '../../lib/apiClient';
import { scanForCrisisKeywords } from '../../lib/crisisScanner';
import {
  CampusFeeling,
  CheckInEntry,
  MoodLevel,
  PeerObservation,
  StudentSessionInfo,
  Tier1Evaluation,
} from '../../lib/types';

function CheckInForm() {
  const searchParams = useSearchParams();
  const initialMoodParam = searchParams.get('mood');

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [selectedMood, setSelectedMood] = useState<MoodLevel | null>(null);
  const [campusFeeling, setCampusFeeling] = useState<CampusFeeling | null>(null);
  const [peerObservation, setPeerObservation] = useState<PeerObservation | null>(null);
  const [reflection, setReflection] = useState<string>('');

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [submittedEntry, setSubmittedEntry] = useState<CheckInEntry | null>(null);
  const [activeSession, setActiveSession] = useState<StudentSessionInfo | null>(null);
  const [tier1Eval, setTier1Eval] = useState<Tier1Evaluation | null>(null);

  const startTimeRef = useRef<number | null>(null);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [completionSeconds, setCompletionSeconds] = useState<number | null>(null);

  const [crisisModalOpen, setCrisisModalOpen] = useState<boolean>(false);
  const [isDemoCrisisTrigger, setIsDemoCrisisTrigger] = useState<boolean>(false);
  const hasAutoOpenedModalRef = useRef<boolean>(false);

  const crisisScan = scanForCrisisKeywords(reflection);
  const totalSteps = 4;
  const maxChars = 140;

  useEffect(() => {
    startTimeRef.current = Date.now();
    return () => {
      if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (initialMoodParam) {
      const parsed = parseInt(initialMoodParam, 10);
      if (parsed >= 1 && parsed <= 5) {
        const timer = setTimeout(() => {
          setSelectedMood(parsed as MoodLevel);
          setCurrentStep(2);
        }, 0);
        return () => clearTimeout(timer);
      }
    }
  }, [initialMoodParam]);

  const scheduleAutoAdvance = (nextStep: number) => {
    if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
    autoAdvanceTimerRef.current = setTimeout(() => {
      setCurrentStep(nextStep);
    }, 200);
  };

  const canProceed = () => {
    if (currentStep === 1) return selectedMood !== null;
    if (currentStep === 2) return campusFeeling !== null;
    return true;
  };

  const handleNext = () => {
    setErrorMessage(null);
    if (!canProceed()) {
      setErrorMessage(
        currentStep === 1 ? 'Pick an emoji to continue.' : 'Select one option to continue.'
      );
      return;
    }
    if (currentStep < totalSteps) {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
    setErrorMessage(null);
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleReflectionChange = (value: string) => {
    setReflection(value);
    const scan = scanForCrisisKeywords(value);
    if (scan.triggered && !hasAutoOpenedModalRef.current) {
      hasAutoOpenedModalRef.current = true;
      setIsDemoCrisisTrigger(false);
      setCrisisModalOpen(true);
    } else if (!scan.triggered) {
      hasAutoOpenedModalRef.current = false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (currentStep < totalSteps) {
      handleNext();
      return;
    }

    if (!selectedMood) {
      setCurrentStep(1);
      setErrorMessage('Please select your mood.');
      return;
    }
    if (!campusFeeling) {
      setCurrentStep(2);
      setErrorMessage('Please select your campus comfort.');
      return;
    }

    const elapsedMs = startTimeRef.current ? Date.now() - startTimeRef.current : 0;
    const elapsedSec = Math.max(0.5, Number((elapsedMs / 1000).toFixed(1)));
    setCompletionSeconds(elapsedSec);

    setIsSubmitting(true);
    try {
      const { entry, session, tier1 } = await submitCheckIn({
        mood: selectedMood,
        campusFeeling,
        peerObservation: peerObservation || 'prefer-not-to-say',
        reflection: reflection.trim() || undefined,
        completionSeconds: elapsedSec,
      });

      setSubmittedEntry(entry);
      setActiveSession(session);
      setTier1Eval(tier1);
      setIsSubmitted(true);

      if (scanForCrisisKeywords(reflection).triggered) {
        setIsDemoCrisisTrigger(false);
        setCrisisModalOpen(true);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save check-in. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForAnother = () => {
    setSelectedMood(null);
    setCampusFeeling(null);
    setPeerObservation(null);
    setReflection('');
    setCurrentStep(1);
    setIsSubmitted(false);
    setSubmittedEntry(null);
    setTier1Eval(null);
    setErrorMessage(null);
    setCompletionSeconds(null);
    hasAutoOpenedModalRef.current = false;
    startTimeRef.current = Date.now();
  };

  return (
    <div className="py-6 sm:py-12 px-4 sm:px-6 max-w-xl mx-auto min-h-[72vh] flex flex-col justify-center">
      <OnboardingModal />

      {isSubmitted && submittedEntry ? (
        <div className="relative bg-white rounded-3xl p-6 sm:p-8 border border-purple-200 shadow-xl text-center animate-pop-in overflow-hidden">
          <ConfettiCelebration />

          <div className="relative z-10 space-y-5">
            <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-violet-500 via-pink-500 to-amber-400 flex items-center justify-center text-white mx-auto shadow-md">
              <Sparkles className="w-7 h-7 text-yellow-200" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-2xl font-black text-slate-900">Check-in saved!</h2>
              <p className="text-xs text-slate-500">
                {activeSession ? `Saved privately as ${activeSession.pseudonym}` : 'Saved anonymously'}
              </p>

              {completionSeconds !== null && (
                <div className="pt-1 flex justify-center">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                      completionSeconds <= 15
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-violet-50 text-violet-800 border-violet-200'
                    }`}
                  >
                    <Timer className="w-3.5 h-3.5" />
                    <span>
                      {completionSeconds}s {completionSeconds <= 15 ? '• Under 15s!' : ''}
                    </span>
                  </span>
                </div>
              )}
            </div>

            {/* Compact Summary */}
            <div className="bg-slate-50 rounded-2xl p-4 text-left border border-slate-200/80 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                  <span className="text-2xl">{submittedEntry.moodEmoji}</span>
                  <span>{submittedEntry.moodLabel}</span>
                </span>
                <span className="text-slate-400">{submittedEntry.time}</span>
              </div>

              <div className="flex items-center justify-between text-slate-600 pt-1 border-t border-slate-200/70">
                <span>
                  Campus: <strong className="capitalize text-slate-800">{submittedEntry.campusFeeling}</strong>
                </span>
                <span>
                  Peer: <strong className="capitalize text-slate-800">{submittedEntry.peerObservation.replace(/-/g, ' ')}</strong>
                </span>
              </div>

              {submittedEntry.reflection && (
                <p className="text-slate-700 italic bg-white p-2 rounded-lg border border-slate-200">
                  &quot;{submittedEntry.reflection}&quot;
                </p>
              )}

              {submittedEntry.peerObservation === 'yes' && (
                <p className="text-[11px] text-violet-800 bg-violet-50 border border-violet-200 rounded-lg p-2">
                  Name-free <strong>Peer Signal (SDG 16)</strong> logged for early campus support.
                </p>
              )}

              {tier1Eval?.triggered && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-[11px]">
                  <strong>{tier1Eval.consecutiveLowDays} consecutive low days:</strong> Visit{' '}
                  <Link href="/dashboard" className="underline font-bold">
                    My Progress
                  </Link>{' '}
                  for optional anonymous counselor booking.
                </div>
              )}
            </div>

            {/* Primary Actions */}
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center gap-1.5 py-3 rounded-2xl bg-violet-600 text-white font-bold text-xs shadow-sm hover:bg-violet-700 transition-colors"
              >
                <BarChart2 className="w-4 h-4" />
                <span>My Progress</span>
              </Link>
              <Link
                href="/support"
                className="inline-flex items-center justify-center gap-1.5 py-3 rounded-2xl bg-white border border-slate-200 text-slate-700 font-bold text-xs hover:border-violet-300 transition-colors"
              >
                <LifeBuoy className="w-4 h-4 text-rose-500" />
                <span>Support</span>
              </Link>
            </div>

            <button
              type="button"
              onClick={handleResetForAnother}
              className="text-xs text-slate-400 hover:text-slate-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>New check-in</span>
            </button>

            <PilotFeedbackCard source="check-in" />
          </div>
        </div>
      ) : (
        /* STREAMLINED Fitts's Law 3+1 FLOW */
        <div className="bg-white rounded-3xl p-5 sm:p-8 border border-purple-100 shadow-xl">
          {/* Minimal Progress Bar */}
          <div className="mb-6 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-violet-700">
                Step {currentStep} / {totalSteps}
              </span>
              <span className="text-slate-400">~15s check-in</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-pink-500 transition-all duration-300"
                style={{ width: `${(currentStep / totalSteps) * 100}%` }}
              />
            </div>
          </div>

          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Step 1: Mood (1-tap auto-advance) */}
            {currentStep === 1 && (
              <div className="space-y-4 animate-pop-in">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                  How is your mood today?
                </h2>
                <MoodSelector
                  selectedMood={selectedMood}
                  onSelect={(m) => {
                    setSelectedMood(m);
                    setErrorMessage(null);
                    scheduleAutoAdvance(2);
                  }}
                />
              </div>
            )}

            {/* Step 2: Campus Climate (1-tap auto-advance) */}
            {currentStep === 2 && (
              <div className="space-y-4 animate-pop-in">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                  Did you feel safe and respected on campus today?
                </h2>
                <CampusFeelingSelector
                  value={campusFeeling}
                  onSelect={(v) => {
                    setCampusFeeling(v);
                    setErrorMessage(null);
                    scheduleAutoAdvance(3);
                  }}
                />
              </div>
            )}

            {/* Step 3: Peer Signal (auto-advance on No/Skip, quick confirm on Yes) */}
            {currentStep === 3 && (
              <div className="space-y-4 animate-pop-in">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                    Noticed a peer who seemed distressed?
                  </h2>
                  <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full shrink-0">
                    Optional
                  </span>
                </div>
                <PeerSupportSelector
                  value={peerObservation}
                  onSelect={(v) => {
                    setPeerObservation(v);
                    setErrorMessage(null);
                    if (v !== 'yes') {
                      scheduleAutoAdvance(4);
                    }
                  }}
                />
              </div>
            )}

            {/* Step 4: Optional 140-char Micro-Vent */}
            {currentStep === 4 && (
              <div className="space-y-3.5 animate-pop-in">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                    Anything on your mind?
                  </h2>
                  {TEST_TOOLS_ENABLED && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsDemoCrisisTrigger(true);
                        setCrisisModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold hover:bg-rose-100 cursor-pointer"
                    >
                      <Zap className="w-3 h-3" />
                      <span>24/7 Modal Preview</span>
                    </button>
                  )}
                </div>

                <div>
                  <textarea
                    rows={3}
                    maxLength={maxChars}
                    value={reflection}
                    onChange={(e) => handleReflectionChange(e.target.value)}
                    placeholder="Optional short note (max 140 chars — no real names)..."
                    className={`w-full p-4 rounded-2xl border-2 outline-none text-sm text-slate-800 placeholder:text-slate-400 resize-none transition-all ${
                      crisisScan.triggered
                        ? 'border-rose-400 bg-rose-50/30'
                        : 'border-slate-200 focus:border-violet-500'
                    }`}
                  />
                  <div className="text-right text-[11px] text-slate-400 font-mono mt-1">
                    {reflection.length}/{maxChars}
                  </div>
                </div>

                {crisisScan.triggered && (
                  <div className="p-3 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>24/7 support is available right now.</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsDemoCrisisTrigger(false);
                        setCrisisModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold text-[11px] shrink-0 cursor-pointer"
                    >
                      Open Helplines
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Thumb-Zone Action Row */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={handlePrev}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 cursor-pointer min-h-[48px]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              ) : (
                <div />
              )}

              {currentStep < totalSteps ? (
                <button
                  key="next-step-btn"
                  type="button"
                  onClick={handleNext}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl bg-violet-600 text-white text-sm font-bold shadow-sm hover:bg-violet-700 cursor-pointer min-h-[48px]"
                >
                  <span>{currentStep === 3 && !peerObservation ? 'Skip' : 'Continue'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  key="submit-checkin-btn"
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-violet-600 text-white text-sm font-extrabold shadow-md hover:shadow-lg cursor-pointer min-h-[52px] disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4 text-yellow-300" />
                  <span>{isSubmitting ? 'Saving...' : 'Submit Check-in'}</span>
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      <CrisisHotlineModal
        isOpen={crisisModalOpen}
        onClose={() => setCrisisModalOpen(false)}
        isDemoTrigger={isDemoCrisisTrigger}
      />
    </div>
  );
}

export default function CheckInPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-slate-400">Loading check-in...</div>}>
      <CheckInForm />
    </Suspense>
  );
}
