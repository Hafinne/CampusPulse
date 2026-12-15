'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  PhoneCall,
  ShieldAlert,
  HeartHandshake,
  X,
  LifeBuoy,
  Clock,
  Lock,
  BellRing,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { dispatchCrisisAlert } from '../lib/apiClient';
import { localizeError, useT } from '../lib/i18n';
import ContactConsentFields, {
  EMPTY_CONTACT_CONSENT,
  type ContactConsentValue,
} from './ContactConsentFields';

interface CrisisHotlineModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDemoTrigger?: boolean;
}

export default function CrisisHotlineModal({
  isOpen,
  onClose,
  isDemoTrigger = false,
}: CrisisHotlineModalProps) {
  const [alsoCallback, setAlsoCallback] = useState(true);
  const [contactConsent, setContactConsent] =
    useState<ContactConsentValue>(EMPTY_CONTACT_CONSENT);
  const [contactWarning, setContactWarning] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [dispatchedPseudonym, setDispatchedPseudonym] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const t = useT();

  if (!isOpen) return null;

  const handleDispatchAlert = async () => {
    setSending(true);
    setErrorMsg(null);
    try {
      const res = await dispatchCrisisAlert({
        source: isDemoTrigger ? 'tier2_demo_preview' : 'crisis_modal_escalation',
        alsoRequestCallback: alsoCallback,
        ...(contactConsent.consent
          ? {
              contactConsent: true,
              contactName: contactConsent.name,
              contactDetail: contactConsent.detail,
            }
          : {}),
      });
      setContactWarning(res.contactError ? localizeError(res.contactError) : null);
      setDispatchedPseudonym(res.session.pseudonym);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t(
              'Unable to send alert right now. Please call 112 or Alo 183 directly.',
              'Uyarı şu anda gönderilemedi. Lütfen doğrudan 112 veya Alo 183\'ü ara.'
            )
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-sm animate-pop-in overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crisis-modal-title"
    >
      <div className="relative w-full max-w-lg bg-white rounded-3xl border-2 border-rose-300 shadow-2xl overflow-hidden my-auto">
        {/* Top Emergency Header */}
        <div className="bg-gradient-to-r from-rose-600 via-red-600 to-rose-500 p-5 sm:p-6 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded-full">
                    {t('Safety Protocol • 24/7 Support', 'Güvenlik protokolü • 7/24 destek')}
                  </span>
                  {isDemoTrigger && (
                    <span className="text-[10px] font-black uppercase tracking-wider bg-amber-300 text-amber-950 px-2 py-0.5 rounded-full">
                      {t('Demo Preview', 'Demo önizleme')}
                    </span>
                  )}
                </div>
                <h2 id="crisis-modal-title" className="text-lg sm:text-xl font-black mt-1">
                  {t("You don't have to carry this alone", 'Bunu tek başına taşımak zorunda değilsin')}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t('Close emergency support', 'Acil destek ekranını kapat')}
              className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-5 sm:p-6 space-y-4">
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            {t(
              'It sounds like you might be going through a really heavy moment right now. Please reach out to someone who can support you immediately — free, confidential, and available 24/7.',
              'Şu anda gerçekten ağır bir an yaşıyor olabilirsin. Lütfen sana hemen destek olabilecek birine ulaş; ücretsiz, gizli ve 7/24 açık.'
            )}
          </p>

          {/* 24/7 Hotline Cards */}
          <div className="space-y-2.5">
            <a
              href="tel:112"
              className="flex items-center justify-between p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-200 hover:border-rose-400 hover:bg-rose-100/70 transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-600 text-white shadow-xs group-hover:scale-105 transition-transform">
                  <PhoneCall className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-rose-700 block">
                    {t('Immediate Emergency (Turkey / EU)', 'Acil durum (Türkiye / AB)')}
                  </span>
                  <strong className="text-base font-black text-slate-900">
                    {t('Call 112 — Emergency Call Center', '112 Acil Çağrı Merkezi\'ni ara')}
                  </strong>
                </div>
              </div>
              <span className="text-xs font-extrabold text-rose-700 bg-white px-3 py-1 rounded-xl border border-rose-200">
                24/7
              </span>
            </a>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href="tel:183"
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-sage-300 hover:bg-sage-50/40 transition-all"
              >
                <span className="text-[10px] font-bold uppercase tracking-wide text-sage-700 block">
                  Sosyal Destek (TR)
                </span>
                <strong className="text-sm font-black text-slate-900 block mt-0.5">
                  Alo 183
                </strong>
                <span className="text-[11px] text-slate-500">
                  {t('24/7 psychological & social support', '7/24 psikolojik ve sosyal destek')}
                </span>
              </a>

              <a
                href="tel:988"
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-sage-300 hover:bg-sage-50/40 transition-all"
              >
                <span className="text-[10px] font-bold uppercase tracking-wide text-sage-700 block">
                  {t('International / US', 'Uluslararası / ABD')}
                </span>
                <strong className="text-sm font-black text-slate-900 block mt-0.5">
                  988 Lifeline
                </strong>
                <span className="text-[11px] text-slate-500">
                  {t('Free, confidential crisis support', 'Ücretsiz, gizli kriz desteği')}
                </span>
              </a>
            </div>

            {/* Secure Pseudonymous On-Duty Counselor Alert Box */}
            <div className="p-4 rounded-2xl bg-sage-50/80 border-2 border-sage-200 space-y-2.5 text-xs">
              <div className="flex items-start gap-2.5">
                <HeartHandshake className="w-4 h-4 text-sage-700 shrink-0 mt-0.5" />
                <div className="text-slate-700">
                  <strong className="text-sage-950 block">
                    {t('Alert the on-duty campus counselor', 'Nöbetçi kampüs danışmanını haberdar et')}
                  </strong>
                  <span>
                    {t(
                      'Ask a counselor to follow up with you. Your name and contact details are only shared if you choose to below.',
                      'Bir danışmanın seninle ilgilenmesini iste. Adın ve iletişim bilgilerin yalnızca aşağıda izin verirsen paylaşılır.'
                    )}
                  </span>
                </div>
              </div>

              {dispatchedPseudonym ? (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2 animate-pop-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>
                      {t(`Alert sent under ${dispatchedPseudonym}.`, `Uyarı ${dispatchedPseudonym} olarak gönderildi.`)}
                    </strong>{' '}
                    {t(
                      'On-duty campus counselors now see a priority alert on their panel.',
                      'Nöbetçi kampüs danışmanları artık panelinde öncelikli bir uyarı görüyor.'
                    )}
                    {contactWarning && (
                      <span className="block mt-1 text-amber-800">
                        {t(
                          `Your contact details could not be attached (${contactWarning}) Please call 112 or Alo 183 if you need help right now.`,
                          `İletişim bilgilerin eklenemedi (${contactWarning}) Şu anda yardıma ihtiyacın varsa lütfen 112 veya Alo 183'ü ara.`
                        )}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-2 pt-1">
                  <ContactConsentFields
                    value={contactConsent}
                    onChange={setContactConsent}
                    disabled={sending}
                  />

                  <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={alsoCallback}
                      onChange={(e) => setAlsoCallback(e.target.checked)}
                      className="rounded border-sage-300 text-sage-600 focus:ring-sage-500"
                    />
                    <span>
                      {t(
                        'Also add an urgent request to the counselor queue',
                        'Danışman sırasına acil bir görüşme talebi de ekle'
                      )}
                    </span>
                  </label>

                  {errorMsg && (
                    <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleDispatchAlert}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white font-extrabold text-xs shadow-sm hover:bg-rose-700 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <BellRing className="w-4 h-4" />
                    <span>
                      {sending
                        ? t('Notifying On-Duty Counselor...', 'Nöbetçi danışmana bildiriliyor...')
                        : t('Alert On-Duty Counselor Anonymously', 'Nöbetçi danışmanı anonim olarak uyar')}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Privacy & Non-Diagnostic Transparency */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500 flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              <strong>{t('Safety check:', 'Güvenlik kontrolü:')}</strong>{' '}
              {t(
                'When a check-in note mentions self-harm, counselors automatically receive an anonymous alert with your ID only. Your name and contact details are shared only if you tick the box above.',
                'Günlük kayıt notunda kendine zarar vermeyle ilgili ifadeler geçtiğinde danışmanlara otomatik olarak yalnızca kimlik numaranı içeren anonim bir uyarı gider. Adın ve iletişim bilgilerin yalnızca yukarıdaki kutuyu işaretlersen paylaşılır.'
              )}
            </span>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-1">
            <Link
              href="/support"
              onClick={onClose}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-sage-600 text-white font-bold text-xs hover:bg-sage-700 transition-colors"
            >
              <LifeBuoy className="w-4 h-4" />
              <span>{t('View All Campus Support Resources', 'Tüm kampüs destek kaynaklarını gör')}</span>
            </Link>

            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{t('Return to Check-in', 'Kayda dön')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
