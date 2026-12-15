'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  CheckCircle2,
  Trash2,
  PlusCircle,
  HelpCircle,
  LifeBuoy,
  Zap,
  Lock,
  Calendar,
  Send,
  ExternalLink,
  MessageSquareHeart,
  X,
  KeyRound,
  Database,
  RefreshCw,
} from 'lucide-react';
import MoodTrendChart from '../../components/MoodTrendChart';
import AnonymousIdentityModal from '../../components/AnonymousIdentityModal';
import OnboardingModal from '../../components/OnboardingModal';
import {
  clearCheckIns,
  fetchCheckIns,
  fetchMyCounselorRequests,
  removeCheckIn,
  simulateTier1CheckIns,
  submitCounselorRequest,
} from '../../lib/apiClient';
import { evaluateTier1Status } from '../../lib/triage';
import {
  CheckInEntry,
  CounselorRequest,
  MoodLevel,
  StudentSessionInfo,
  Tier1Evaluation,
} from '../../lib/types';
import { parseContactConsent } from '../../lib/contact';
import { TEST_TOOLS_ENABLED } from '../../lib/featureFlags';
import {
  dayLabel,
  localizeError,
  moodLabel,
  requestStatusLabel,
  storedText,
  useLang,
  useT,
} from '../../lib/i18n';
import ContactConsentFields, {
  EMPTY_CONTACT_CONSENT,
  type ContactConsentValue,
} from '../../components/ContactConsentFields';

export default function DashboardPage() {
  const lang = useLang();
  const t = useT();
  const [entries, setEntries] = useState<CheckInEntry[]>([]);
  const [tier1Eval, setTier1Eval] = useState<Tier1Evaluation | null>(null);
  const [session, setSession] = useState<StudentSessionInfo | null>(null);
  const [myRequests, setMyRequests] = useState<CounselorRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [identityModalOpen, setIdentityModalOpen] = useState<boolean>(false);
  const [showBookingForm, setShowBookingForm] = useState<boolean>(false);
  const [bookingSource, setBookingSource] = useState<'tier1_soft_nudge' | 'voluntary'>(
    'tier1_soft_nudge'
  );
  const [topic, setTopic] = useState<string>('Academic Stress & Burnout');
  const [preference, setPreference] = useState<string>('Confidential 1-on-1 (Online)');
  const [studentNote, setStudentNote] = useState<string>('');
  const [contactConsent, setContactConsent] =
    useState<ContactConsentValue>(EMPTY_CONTACT_CONSENT);
  const [contactError, setContactError] = useState<string | null>(null);
  const [justSubmittedId, setJustSubmittedId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const [checkInsRes, reqsRes] = await Promise.all([
        fetchCheckIns(),
        fetchMyCounselorRequests(),
      ]);
      setEntries(checkInsRes.entries);
      setTier1Eval(checkInsRes.tier1);
      setSession(checkInsRes.session);
      setMyRequests(reqsRes.requests);
      setErrorBanner(null);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : localizeError('Unable to sync your anonymous session.')
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [checkInsRes, reqsRes] = await Promise.all([
          fetchCheckIns(),
          fetchMyCounselorRequests(),
        ]);
        if (cancelled) return;
        setEntries(checkInsRes.entries);
        setTier1Eval(checkInsRes.tier1);
        setSession(checkInsRes.session);
        setMyRequests(reqsRes.requests);
        setErrorBanner(null);
      } catch (err) {
        if (cancelled) return;
        setErrorBanner(
          err instanceof Error ? err.message : localizeError('Unable to sync your anonymous session.')
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDelete = async (id: string) => {
    setBusyAction(true);
    try {
      await removeCheckIn(id);
      setEntries((prev) => {
        const next = prev.filter((item) => item.id !== id);
        setTier1Eval(evaluateTier1Status(next));
        return next;
      });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : t('Failed to delete entry.', 'Kayıt silinemedi.'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleSimulateLow = async () => {
    setBusyAction(true);
    setErrorBanner(null);
    try {
      const { entries: simulated, session: updatedSession, tier1 } = await simulateTier1CheckIns();
      setEntries(simulated);
      setTier1Eval(tier1);
      setSession(updatedSession);
      if (simulated[0]?.reflection && !studentNote) {
        setStudentNote(simulated[0].reflection);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleClear = async () => {
    if (
      !window.confirm(
        t(
          'Permanently delete all of your check-in history? This cannot be undone.',
          'Tüm kayıt geçmişin kalıcı olarak silinsin mi? Bu işlem geri alınamaz.'
        )
      )
    ) {
      return;
    }
    setBusyAction(true);
    setErrorBanner(null);
    try {
      await clearCheckIns();
      setEntries([]);
      setTier1Eval(evaluateTier1Status([]));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : t('Failed to clear history.', 'Geçmiş temizlenemedi.'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleOpenBooking = (source: 'tier1_soft_nudge' | 'voluntary' = 'tier1_soft_nudge') => {
    if (source === 'tier1_soft_nudge' && !studentNote && entries[0]?.reflection) {
      setStudentNote(entries[0].reflection);
    }
    setBookingSource(source);
    setShowBookingForm(true);
  };

  // Deep link from the Support page: /dashboard#talk opens the voluntary form
  useEffect(() => {
    if (window.location.hash !== '#talk') return;
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    let scrollTimer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      setBookingSource('voluntary');
      setShowBookingForm(true);
      scrollTimer = setTimeout(
        () =>
          document
            .getElementById('counselor-request-form')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
        100
      );
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(scrollTimer);
    };
  }, []);

  const handleSubmitCounselorRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const contactInput = {
      contactConsent: contactConsent.consent,
      contactName: contactConsent.name,
      contactDetail: contactConsent.detail,
    };
    const contactCheck = parseContactConsent(contactInput);
    if (contactCheck.error) {
      setContactError(localizeError(contactCheck.error, lang));
      return;
    }
    setContactError(null);
    setBusyAction(true);
    setErrorBanner(null);
    try {
      const latestMood = (entries[0]?.mood as MoodLevel) || 2;
      const { request: created, session: updatedSession } = await submitCounselorRequest({
        topic,
        preference,
        studentNote,
        ...(contactConsent.consent ? contactInput : {}),
        moodLevel: latestMood,
        triggerSource: isTier1Triggered ? 'tier1_soft_nudge' : bookingSource,
      });
      setSession(updatedSession);
      setMyRequests((prev) => [created, ...prev]);
      setJustSubmittedId(created.id);
      setContactConsent(EMPTY_CONTACT_CONSENT);
      setShowBookingForm(false);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : t('Failed to submit request.', 'Talep gönderilemedi.'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleSessionChanged = async (newSession: StudentSessionInfo) => {
    setSession(newSession);
    setLoading(true);
    await loadDashboard();
  };

  const pseudonym = session?.pseudonym || 'Student #----';
  const todayStr = new Date().toISOString().split('T')[0];
  const todayEntry = entries.find((e) => e.date === todayStr);

  // Tier 1 Rule: 4 strictly consecutive calendar days of low mood / elevated weighted triage score
  const effectiveTier1 = tier1Eval || evaluateTier1Status(entries);
  const isTier1Triggered = effectiveTier1.triggered;
  const hasOpenRequest = myRequests.some((r) => r.status !== 'Completed');

  // Shared counselor request form: opened from the Tier 1 card or voluntarily
  const bookingForm = (
    <form
      onSubmit={handleSubmitCounselorRequest}
      id="counselor-request-form"
      className="bg-white/95 rounded-2xl p-4 sm:p-5 border border-amber-200 shadow-sm space-y-4 text-xs animate-pop-in"
    >
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-sage-600" />
          <span className="font-black text-slate-900 text-sm">
            {bookingSource === 'voluntary'
              ? t('Talk to a Campus Counselor', 'Kampüs danışmanıyla konuş')
              : t('Schedule Voluntary Counselor Check-in', 'Danışmanla görüşme talep et')}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowBookingForm(false)}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block font-bold text-slate-700 mb-1">
            {t('What would you like to talk about?', 'Ne hakkında konuşmak istersin?')}
          </label>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-800 font-medium focus:border-sage-500 focus:bg-white outline-none"
          >
            {[
              'Academic Stress & Burnout',
              'Feeling Isolated or Disconnected',
              'Sleep & Energy Exhaustion',
              'General Well-Being Check-in',
            ].map((value) => (
              <option key={value} value={value}>
                {storedText(value, lang)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">
            {t('Preferred Meeting Format', 'Tercih ettiğin görüşme şekli')}
          </label>
          <select
            value={preference}
            onChange={(e) => setPreference(e.target.value)}
            className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-800 font-medium focus:border-sage-500 focus:bg-white outline-none"
          >
            {[
              'Confidential 1-on-1 (Online)',
              'In-Person (AGU PDRM Office)',
              'Anonymous Async Text Chat',
            ].map((value) => (
              <option key={value} value={value}>
                {storedText(value, lang)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block font-bold text-slate-700 mb-1">
          {t('Brief Note (Optional)', 'Kısa not (isteğe bağlı)')}
        </label>
        <textarea
          rows={2}
          maxLength={200}
          value={studentNote}
          onChange={(e) => setStudentNote(e.target.value)}
          placeholder={t('Optional context for your counselor...', 'Danışmanın için isteğe bağlı kısa bilgi...')}
          className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-800 focus:border-sage-500 focus:bg-white outline-none resize-none"
        />
      </div>

      <ContactConsentFields
        value={contactConsent}
        onChange={(next) => {
          setContactConsent(next);
          setContactError(null);
        }}
        disabled={busyAction}
      />
      {contactError && (
        <p role="alert" className="text-[11px] font-semibold text-rose-700">
          {contactError}
        </p>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>
            {contactConsent.consent ? (
              lang === 'tr' ? (
                <><strong>{pseudonym}</strong> ve iletişim bilgilerinle gönderilir</>
              ) : (
                <>Sent as <strong>{pseudonym}</strong> + your contact details</>
              )
            ) : lang === 'tr' ? (
              <>Takma adınla (<strong>{pseudonym}</strong>) gönderilir</>
            ) : (
              <>Sent pseudonymously as <strong>{pseudonym}</strong></>
            )}
          </span>
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBookingForm(false)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
          >
            {t('Cancel', 'Vazgeç')}
          </button>
          <button
            type="submit"
            disabled={busyAction}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-sage-600 to-sage-600 text-white font-bold shadow-xs hover:shadow-md transition-all cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {busyAction ? t('Sending...', 'Gönderiliyor...') : t('Send Request to Counselor', 'Talebi danışmana gönder')}
            </span>
          </button>
        </div>
      </div>
    </form>
  );

  return (
    <div className="py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-6">
      <OnboardingModal />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-sage-100">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {t('My Progress', 'Gelişimim')}
            </h1>

            <button
              type="button"
              onClick={() => setIdentityModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sage-50 border border-sage-200 text-[11px] font-mono font-bold text-sage-800 hover:bg-sage-100 transition-colors cursor-pointer"
              title={t('View your anonymous ID & recovery code', 'Anonim kimliğini ve kurtarma kodunu gör')}
            >
              <KeyRound className="w-3 h-3 text-sage-600" />
              <span>{t('ID', 'Kimlik')}: {pseudonym}</span>
            </button>

            {session && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  session.storageMode === 'supabase'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                <Database className="w-3 h-3" />
                <span>
                  {session.storageMode === 'supabase' ? t('Cloud', 'Bulut') : t('Local DB', 'Yerel veritabanı')}
                </span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(
              'Your 7-day well-being rhythm. Tap your ID badge for your recovery code.',
              '7 günlük iyi oluş ritmin. Kurtarma kodun için kimlik rozetine dokun.'
            )}
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href="/check-in"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-600 text-white font-bold text-xs shadow-sm hover:bg-sage-700 transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>
              {todayEntry ? t('Check In Again', 'Yeni kayıt ekle') : t('Check In Today', 'Bugünün kaydını yap')}
            </span>
          </Link>

          {TEST_TOOLS_ENABLED && (
            <button
              type="button"
              disabled={busyAction}
              onClick={handleSimulateLow}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-50"
              title="Seed 4 consecutive low-mood days in the backend to test the Tier 1 Rule"
            >
              <Zap className="w-3.5 h-3.5 text-amber-600" />
              <span>Test Tier 1 Rule</span>
            </button>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadDashboard()}
            className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
            title={t('Refresh', 'Yenile')}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {errorBanner && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between gap-2">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="text-rose-700 font-bold px-2 py-0.5 rounded-md cursor-pointer"
          >
            {t('Dismiss', 'Kapat')}
          </button>
        </div>
      )}

      {/* TODAY'S STATUS CARD */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-sage-100 shadow-xs flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl shrink-0 ${
              todayEntry
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-slate-100 text-slate-400'
            }`}
          >
            {todayEntry ? todayEntry.moodEmoji : '🌱'}
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              {t("Today's Status", 'Bugünkü durum')}
            </span>
            {loading ? (
              <p className="text-sm text-slate-400 font-medium">
                {t('Syncing your anonymous session...', 'Anonim oturumun eşitleniyor...')}
              </p>
            ) : todayEntry ? (
              <p className="text-sm font-bold text-slate-800">
                {t(`Checked in at ${todayEntry.time}`, `Kaydın saat ${todayEntry.time}'de alındı`)} —{' '}
                <span className="text-sage-700">
                  {todayEntry.moodEmoji} {moodLabel(todayEntry.mood, lang)} ({t('Level', 'Seviye')}{' '}
                  {todayEntry.mood})
                </span>
              </p>
            ) : (
              <p className="text-sm font-bold text-slate-700">
                {t("You haven't checked in today yet.", 'Bugün henüz kayıt yapmadın.')}
              </p>
            )}
          </div>
        </div>

        <div>
          {todayEntry ? (
            <span className="hidden sm:inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {t('Completed', 'Tamamlandı')}
            </span>
          ) : (
            <Link
              href="/check-in"
              className="px-3.5 py-1.5 rounded-xl bg-sage-100 text-sage-800 font-bold text-xs hover:bg-sage-200 transition-colors whitespace-nowrap"
            >
              {t('Check in now →', 'Şimdi kaydını yap →')}
            </Link>
          )}
        </div>
      </div>

      {/* SUBTLE CONSECUTIVE-DAY STREAK MONITOR (1-3 CONSECUTIVE LOW DAYS BEFORE TIER 1) */}
      {!isTier1Triggered && effectiveTier1.consecutiveLowDays > 0 && (
        <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-950">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            {lang === 'tr' ? (
              <span>
                <strong>İyi oluş eğilimi:</strong> {effectiveTier1.thresholdDays} günün{' '}
                {effectiveTier1.consecutiveLowDays}&apos;inde üst üste düşük ruh hali görüldü (ağırlıklı
                endeks <strong>{effectiveTier1.averageTriageScore}/100</strong>). Gönüllü destek önerisi
                4 gün üst üste olunca açılır.
              </span>
            ) : (
              <span>
                <strong>Well-Being Trend:</strong> {effectiveTier1.consecutiveLowDays} of{' '}
                {effectiveTier1.thresholdDays} consecutive low-mood days observed (weighted index{' '}
                <strong>{effectiveTier1.averageTriageScore}/100</strong>). Voluntary support activates
                at 4 consecutive days.
              </span>
            )}
          </div>
          <Link
            href="/support"
            className="text-amber-900 font-bold underline whitespace-nowrap"
          >
            {t('Self-care resources →', 'Kendine iyi bakma kaynakları →')}
          </Link>
        </div>
      )}

      {/* TIER 1 SUPPORT CARD (TRIGGERS ON 4 CONSECUTIVE LOW MOOD DAYS) */}
      {isTier1Triggered && (
        <div className="bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-300 rounded-3xl p-5 sm:p-6 shadow-sm animate-pop-in space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-black uppercase tracking-wider bg-amber-200/90 text-amber-950 px-2.5 py-0.5 rounded-full">
              {t(
                `${effectiveTier1.consecutiveLowDays} consecutive days • Avg index ${effectiveTier1.averageTriageScore}/100`,
                `Üst üste ${effectiveTier1.consecutiveLowDays} gün • Ortalama endeks ${effectiveTier1.averageTriageScore}/100`
              )}
            </span>
            <span className="text-[11px] font-mono font-bold text-amber-900 bg-white/70 px-2.5 py-0.5 rounded-full border border-amber-200">
              {t('Pseudonym', 'Takma ad')}: {pseudonym}
            </span>
          </div>

          <div className="space-y-1">
            <h3 className="text-base font-black text-amber-950 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600" />
              {t('Want to talk with a campus counselor?', 'Bir kampüs danışmanıyla konuşmak ister misin?')}
            </h3>
            {lang === 'tr' ? (
              <p className="text-xs text-slate-700">
                Son {effectiveTier1.consecutiveLowDays} gündür her zamankinden daha kötü hissediyorsun.{' '}
                <strong className="font-mono">{pseudonym}</strong> takma adıyla gizli bir görüşme talep
                edebilirsin.
              </p>
            ) : (
              <p className="text-xs text-slate-700">
                Your last {effectiveTier1.consecutiveLowDays} days have been lower than usual. You can
                request a confidential chat under <strong className="font-mono">{pseudonym}</strong>.
              </p>
            )}
          </div>

          {hasOpenRequest ? (
            <p className="text-xs font-semibold text-amber-950">
              {t(
                'Your request has been sent. You can follow its status below.',
                'Talebin gönderildi. Durumunu aşağıdan takip edebilirsin.'
              )}
            </p>
          ) : !showBookingForm ? (
            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleOpenBooking('tier1_soft_nudge')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sage-600 text-white font-bold text-xs hover:bg-sage-700 shadow-sm transition-all cursor-pointer"
              >
                <MessageSquareHeart className="w-4 h-4 text-peach-200" />
                <span>{t('Request Counselor Chat', 'Danışmanla görüşme iste')}</span>
              </button>

              <Link
                href="/support"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold text-xs hover:bg-amber-100/60 transition-colors"
              >
                <LifeBuoy className="w-3.5 h-3.5 text-amber-600" />
                <span>{t('Support & Helplines', 'Destek ve yardım hatları')}</span>
              </Link>
            </div>
          ) : (
            bookingForm
          )}
        </div>
      )}

      {/* VOLUNTARY COUNSELOR REQUEST (AVAILABLE ANY DAY, NO TIER 1 NEEDED).
          Hidden while the student already has an open request, to avoid duplicates. */}
      {!isTier1Triggered &&
        !hasOpenRequest &&
        (showBookingForm ? (
          bookingForm
        ) : (
          <div className="bg-white border border-sage-100 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs">
            <span className="text-slate-700">
              {t('Want to talk to a counselor?', 'Bir danışmanla konuşmak ister misin?')}
            </span>
            <button
              type="button"
              onClick={() => handleOpenBooking('voluntary')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sage-600 text-white font-bold hover:bg-sage-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageSquareHeart className="w-3.5 h-3.5 text-peach-200" />
              <span>{t('Request a chat', 'Görüşme iste')}</span>
            </button>
          </div>
        ))}

      {/* LIVE COUNSELOR REQUEST TRACKER */}
      {myRequests.length > 0 && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border-2 border-sage-200 shadow-xs space-y-3 animate-pop-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-sage-100 text-sage-700">
                <MessageSquareHeart className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900">
                  {t('My Anonymous Support Requests', 'Anonim destek taleplerim')} ({myRequests.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  {lang === 'tr' ? (
                    <>
                      Danışman paneline <strong>{pseudonym}</strong> takma adıyla iletildi
                    </>
                  ) : (
                    <>
                      Synced with the Counselor Triage Desk under <strong>{pseudonym}</strong>
                    </>
                  )}
                </p>
              </div>
            </div>

            <Link
              href="/counselor-demo"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sage-50 border border-sage-200 text-sage-800 font-bold text-xs hover:bg-sage-100 transition-colors"
            >
              <span>{t('Counselor Portal', 'Danışman Paneli')}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>

          {justSubmittedId && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>{t('Request saved!', 'Talep kaydedildi!')}</strong>{' '}
                {t(
                  `On-duty counselors can now review and schedule your slot under ${pseudonym}.`,
                  `Nöbetçi danışmanlar talebini ${pseudonym} takma adıyla görüp sana bir zaman planlayabilir.`
                )}
              </span>
            </div>
          )}

          <div className="space-y-2">
            {myRequests.map((req) => (
              <div
                key={req.id}
                className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-sage-700">{req.pseudonym}</span>
                    <span className="font-bold text-slate-900">{storedText(req.topic, lang)}</span>
                    <span className="text-slate-400 text-[11px]">• {storedText(req.preference, lang)}</span>
                  </div>
                  {req.studentNote && (
                    <p className="text-slate-600 italic">&quot;{storedText(req.studentNote, lang)}&quot;</p>
                  )}
                  {req.scheduledSlot && (
                    <p className="text-sky-800 font-bold text-[11px] pt-0.5">
                      📅 {t('Scheduled time', 'Planlanan zaman')}: {req.scheduledSlot}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                      req.status === 'Pending Review'
                        ? 'bg-amber-100 text-amber-800'
                        : req.status === 'Scheduled'
                        ? 'bg-sky-100 text-sky-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {requestStatusLabel(req.status, lang)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7-DAY MOOD HISTORY CHART */}
      <MoodTrendChart entries={entries} />

      {/* RECENT CHECK-IN ENTRIES */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-sage-100 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">{t('Previous Check-ins', 'Önceki kayıtlar')}</h3>
          {entries.length > 0 && (
            <button
              type="button"
              disabled={busyAction}
              onClick={handleClear}
              className="text-xs text-slate-400 hover:text-rose-600 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('Clear My History', 'Geçmişimi temizle')}</span>
            </button>
          )}
        </div>

        {loading ? (
          <p className="text-center py-8 text-xs text-slate-400">
            {t('Loading check-in history...', 'Kayıt geçmişi yükleniyor...')}
          </p>
        ) : entries.length === 0 ? (
          <p className="text-center py-8 text-xs text-slate-400">
            {t(
              'No check-in entries yet. Complete a check-in to see your 7-day energy rhythm!',
              'Henüz kayıt yok. 7 günlük ritmini görmek için ilk kaydını yap!'
            )}
          </p>
        ) : (
          <div className="space-y-2.5">
            {entries.slice(0, 10).map((item) => {
              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl bg-slate-50/70 border border-slate-200/80 hover:bg-white flex items-center justify-between gap-3 text-xs transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-2xl shrink-0">{item.moodEmoji}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className="text-slate-800 text-xs">
                          {moodLabel(item.mood, lang)} ({t('Level', 'Seviye')} {item.mood})
                        </strong>
                        <span className="text-slate-400 text-[11px]">
                          {dayLabel(item.date, lang)} {t('at', '•')} {item.time}
                        </span>
                        {typeof item.completionSeconds === 'number' && (
                          <span className="text-[10px] font-mono bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded-md border border-emerald-200">
                            {item.completionSeconds}
                            {t('s', ' sn')}
                          </span>
                        )}
                      </div>
                      {item.reflection && (
                        <p className="text-slate-600 italic truncate max-w-md mt-0.5">
                          &quot;{item.reflection}&quot;
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleDelete(item.id)}
                    className="text-slate-300 hover:text-rose-500 p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer"
                    title={t('Delete entry', 'Kaydı sil')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Non-diagnostic disclaimer */}
      <div className="text-center text-[11px] text-slate-400 flex items-center justify-center gap-1">
        <HelpCircle className="w-3.5 h-3.5 text-slate-300" />
        <span>
          {t(
            'For personal self-reflection only. Not a medical or diagnostic score.',
            'Yalnızca kişisel farkındalık içindir. Tıbbi veya teşhis amaçlı bir puan değildir.'
          )}
        </span>
      </div>

      {/* Anonymous Token & Recovery Code Modal */}
      <AnonymousIdentityModal
        isOpen={identityModalOpen}
        onClose={() => setIdentityModalOpen(false)}
        session={session}
        onSessionChanged={handleSessionChanged}
      />
    </div>
  );
}
