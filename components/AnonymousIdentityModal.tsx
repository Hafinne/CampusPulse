'use client';

import React, { useState } from 'react';
import {
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  ShieldCheck,
  X,
  Lock,
  Database,
  ArrowRightLeft,
  AlertCircle,
} from 'lucide-react';
import { StudentSessionInfo } from '../lib/types';
import {
  getCachedRecoveryCode,
  restoreAnonymousSession,
  rotateAnonymousSession,
} from '../lib/apiClient';
import { useT } from '../lib/i18n';

interface AnonymousIdentityModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: StudentSessionInfo | null;
  onSessionChanged: (newSession: StudentSessionInfo) => void;
}

export default function AnonymousIdentityModal({
  isOpen,
  onClose,
  session,
  onSessionChanged,
}: AnonymousIdentityModalProps) {
  const [copied, setCopied] = useState(false);
  const [restoreInput, setRestoreInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const t = useT();

  if (!isOpen || !session) return null;

  const recoveryCode = session.recoveryCode || getCachedRecoveryCode();

  const handleCopy = async () => {
    if (!recoveryCode) return;
    try {
      await navigator.clipboard.writeText(recoveryCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(
        t(
          'Could not copy automatically. Please select and copy the code manually.',
          'Otomatik kopyalanamadı. Lütfen kodu seçip elle kopyala.'
        )
      );
    }
  };

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const result = await restoreAnonymousSession(restoreInput);
      onSessionChanged(result.session);
      setRestoreInput('');
      setSuccessMsg(
        result.existedBefore
          ? t(
              `Session restored as ${result.session.pseudonym}! Your history is synced.`,
              `Oturum ${result.session.pseudonym} olarak geri yüklendi! Geçmişin eşitlendi.`
            )
          : t(
              `New anonymous profile initialized for ${result.session.pseudonym}.`,
              `${result.session.pseudonym} için yeni bir anonim profil oluşturuldu.`
            )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Unable to restore recovery code.', 'Kurtarma kodu geri yüklenemedi.'));
    } finally {
      setBusy(false);
    }
  };

  const handleRotate = async () => {
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const newSession = await rotateAnonymousSession();
      onSessionChanged(newSession);
      setSuccessMsg(
        t(
          `Generated fresh anonymous identity (${newSession.pseudonym}). Save your new recovery code below.`,
          `Yeni bir anonim kimlik oluşturuldu (${newSession.pseudonym}). Aşağıdaki yeni kurtarma kodunu kaydet.`
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Unable to create new identity.', 'Yeni kimlik oluşturulamadı.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-pop-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="anon-id-modal-title"
    >
      <div className="relative w-full max-w-lg bg-white rounded-3xl border-2 border-sage-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-sage-600 via-sage-600 to-sage-600 p-5 text-white flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 id="anon-id-modal-title" className="text-lg font-black">
                {t('Anonymous ID & Recovery Code', 'Anonim kimlik ve kurtarma kodu')}
              </h2>
              <p className="text-xs text-sage-100">
                {t(
                  'No names, emails, or student numbers — only a protected random ID.',
                  'Ad, e-posta veya öğrenci numarası yok; yalnızca korunan rastgele bir kimlik.'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close', 'Kapat')}
            className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 space-y-5 text-xs">
          {/* Current Salted Identity Summary */}
          <div className="p-4 rounded-2xl bg-sage-50/70 border border-sage-200 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-bold text-sage-950 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-sage-600" />
                <span>{t('Active Pseudonym:', 'Aktif takma ad:')}</span>
                <span className="font-mono text-sage-700">{session.pseudonym}</span>
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  session.storageMode === 'supabase'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                <Database className="w-3 h-3" />
                <span>
                  {session.storageMode === 'supabase' ? t('Cloud', 'Bulut') : t('Local DB', 'Yerel veritabanı')}
                </span>
              </span>
            </div>

            <div className="text-[11px] text-slate-600 font-mono break-all bg-white/80 px-2.5 py-1.5 rounded-xl border border-sage-100">
              {t('Anonymous ID', 'Anonim kimlik')}: {session.studentId}
            </div>
          </div>

          {/* Recovery Code Box */}
          <div className="space-y-2">
            <label className="block font-bold text-slate-800">
              {t('Your Private Cross-Device Recovery Code', 'Cihazlar arası özel kurtarma kodun')}
            </label>
            {recoveryCode ? (
              <div className="flex items-center gap-2">
                <div className="flex-1 p-3 rounded-xl bg-slate-900 text-emerald-300 font-mono font-bold text-sm tracking-wider text-center select-all">
                  {recoveryCode}
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-3 rounded-xl bg-sage-600 text-white font-bold hover:bg-sage-700 transition-colors cursor-pointer shrink-0"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? t('Copied', 'Kopyalandı') : t('Copy', 'Kopyala')}</span>
                </button>
              </div>
            ) : (
              <p className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
                {t(
                  "Your session is active on this device. Recovery codes are never stored in plain form, so if you didn't save your original code, you can start a fresh ID below.",
                  'Oturumun bu cihazda açık. Kurtarma kodları açık hâliyle hiçbir yerde saklanmaz; ilk kodunu kaydetmediysen aşağıdan yeni bir kimlik başlatabilirsin.'
                )}
              </p>
            )}
            <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                {t(
                  'Save this code if you want to continue your 2-week pilot check-ins from another phone or browser. Only a protected hash of it is stored.',
                  '2 haftalık pilot kayıtlarına başka bir telefondan veya tarayıcıdan devam etmek istersen bu kodu kaydet. Yalnızca korunan bir özeti saklanır.'
                )}
              </span>
            </p>
          </div>

          {/* Feedback */}
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
              {successMsg}
            </div>
          )}

          {/* Restore Form */}
          <form
            onSubmit={handleRestore}
            className="pt-3 border-t border-slate-100 space-y-2"
          >
            <label className="block font-bold text-slate-800 flex items-center gap-1.5">
              <ArrowRightLeft className="w-3.5 h-3.5 text-sage-600" />
              <span>{t('Continue From Another Device (Restore Code)', 'Başka bir cihazdan devam et (kodu geri yükle)')}</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={restoreInput}
                onChange={(e) => setRestoreInput(e.target.value)}
                placeholder="CP-XXXX-XXXX-XXXX"
                className="flex-1 p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-mono text-slate-800 uppercase focus:border-sage-500 focus:bg-white outline-none"
              />
              <button
                type="submit"
                disabled={busy || !restoreInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-slate-900 text-white font-bold hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {busy ? t('Restoring...', 'Geri yükleniyor...') : t('Restore Session', 'Oturumu geri yükle')}
              </button>
            </div>
          </form>

          {/* Footer actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              disabled={busy}
              onClick={handleRotate}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t('Start Fresh Anonymous ID', 'Yeni anonim kimlikle başla')}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-sage-100 text-sage-800 font-bold hover:bg-sage-200 transition-colors cursor-pointer"
            >
              {t('Done', 'Tamam')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
