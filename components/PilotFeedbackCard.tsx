'use client';

import React, { useState } from 'react';
import { Star, X, CheckCircle2, Sparkles, Send } from 'lucide-react';
import { submitPilotFeedback } from '../lib/apiClient';
import { useLang, useT } from '../lib/i18n';

interface PilotFeedbackCardProps {
  source: 'check-in' | 'dashboard';
}

const RATING_LABELS: Record<number, { en: string; tr: string }> = {
  1: { en: 'Needs work', tr: 'Geliştirilmeli' },
  2: { en: 'A bit slow', tr: 'Biraz yavaş' },
  3: { en: 'Okay', tr: 'İdare eder' },
  4: { en: 'Smooth & easy', tr: 'Akıcı ve kolay' },
  5: { en: 'Super fast & easy!', tr: 'Çok hızlı ve kolay!' },
};

export default function PilotFeedbackCard({ source }: PilotFeedbackCardProps) {
  const [dismissed, setDismissed] = useState<boolean>(false);
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const lang = useLang();
  const t = useT();

  if (dismissed) return null;

  const activeRating = hoverRating || rating;

  const handleSubmit = async (chosenRating?: number) => {
    const finalRating = chosenRating ?? rating;
    if (finalRating < 1 || finalRating > 5) {
      setError(t('Tap a star (1–5) to rate your experience.', 'Deneyimini puanlamak için bir yıldıza (1–5) dokun.'));
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await submitPilotFeedback({
        rating: finalRating,
        comment: comment.trim() || undefined,
        source,
      });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Unable to save feedback right now.', 'Geri bildirim şu anda kaydedilemedi.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 text-left flex items-center justify-between gap-3 animate-pop-in">
        <div className="flex items-center gap-2.5 text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            <strong>{t('Thank you!', 'Teşekkürler!')}</strong>{' '}
            {t(
              `Your anonymous ${rating}/5 rating helps our GLB300 team improve CampusPulse.`,
              `Verdiğin anonim ${rating}/5 puan, GLB300 ekibimizin CampusPulse'ı geliştirmesine yardımcı oluyor.`
            )}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="text-emerald-700 hover:text-emerald-950 p-1 rounded-lg cursor-pointer"
          aria-label={t('Close', 'Kapat')}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-sage-50/90 via-sage-50/70 to-amber-50/60 border border-sage-200/80 rounded-2xl p-4 sm:p-5 text-left space-y-3 relative animate-pop-in">
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="absolute top-3 right-3 text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-white/70 transition-colors cursor-pointer"
        aria-label={t('Dismiss', 'Kapat')}
        title={t('Dismiss', 'Kapat')}
      >
        <X className="w-4 h-4" />
      </button>

      <div className="pr-7">
        <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-sage-700 bg-white/80 px-2 py-0.5 rounded-full border border-sage-200 mb-1">
          <Sparkles className="w-3 h-3 text-amber-500" />
          <span>{t('Optional GLB300 Pilot Feedback', 'İsteğe bağlı GLB300 pilot geri bildirimi')}</span>
        </div>
        <h4 className="text-sm font-black text-slate-900">
          {t('How quick & easy was this check-in?', 'Bu kayıt ne kadar hızlı ve kolaydı?')}
        </h4>
        <p className="text-[11px] text-slate-500">
          {t('1-click anonymous rating — no personal identifiers collected.', 'Tek dokunuşla anonim puan; kişisel bilgi toplanmaz.')}
        </p>
      </div>

      {/* 1-5 Star Selector */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4, 5].map((star) => {
            const filled = star <= activeRating;
            return (
              <button
                key={star}
                type="button"
                disabled={submitting}
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(0)}
                onClick={() => {
                  setRating(star);
                  setError(null);
                  if (!comment.trim()) {
                    // Instant 1-click submit when no comment is typed? Let's allow selecting + quick submit OR keep optional comment accessible!
                  }
                }}
                className={`p-2 rounded-xl border transition-all cursor-pointer ${
                  filled
                    ? 'bg-amber-100 border-amber-300 text-amber-500 scale-105 shadow-xs'
                    : 'bg-white border-slate-200 text-slate-300 hover:border-amber-200 hover:text-amber-400'
                }`}
                aria-label={t(`Rate ${star} out of 5 stars`, `5 üzerinden ${star} yıldız ver`)}
              >
                <Star className={`w-5 h-5 ${filled ? 'fill-amber-400 text-amber-500' : ''}`} />
              </button>
            );
          })}
        </div>

        {activeRating > 0 && (
          <span className="text-xs font-bold text-sage-800 bg-white/80 px-2.5 py-1 rounded-full border border-sage-100">
            {activeRating}/5 • {RATING_LABELS[activeRating][lang]}
          </span>
        )}
      </div>

      {/* Optional short comment + Submit */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <input
          type="text"
          maxLength={200}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={t('Optional short comment (e.g., super fast!)...', 'İsteğe bağlı kısa yorum (ör. çok hızlıydı!)...')}
          className="flex-1 px-3 py-2 rounded-xl border border-sage-200/80 bg-white/90 text-xs text-slate-800 placeholder:text-slate-400 focus:border-sage-500 outline-none"
        />

        <button
          type="button"
          disabled={submitting || rating === 0}
          onClick={() => void handleSubmit()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-sage-600 text-white font-bold text-xs shadow-xs hover:bg-sage-700 transition-colors cursor-pointer disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{submitting ? t('Sending...', 'Gönderiliyor...') : t('Send Rating', 'Puanı gönder')}</span>
        </button>
      </div>

      {error && <p className="text-[11px] font-semibold text-rose-700">{error}</p>}
    </div>
  );
}
