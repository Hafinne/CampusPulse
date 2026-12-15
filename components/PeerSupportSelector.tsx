'use client';

import React from 'react';
import { PeerObservation } from '../lib/types';
import { Users, HeartHandshake, EyeOff, Sparkles } from 'lucide-react';
import { useT } from '../lib/i18n';

interface PeerSupportSelectorProps {
  value: PeerObservation | null;
  onSelect: (value: PeerObservation) => void;
}

export default function PeerSupportSelector({ value, onSelect }: PeerSupportSelectorProps) {
  const t = useT();
  const options: {
    key: PeerObservation;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'no',
      label: t('No, everyone seemed okay', 'Hayır, herkes iyi görünüyordu'),
      subtitle: t('Nothing unusual noticed', 'Olağan dışı bir şey fark etmedim'),
      icon: <HeartHandshake className="w-5 h-5 text-emerald-600" />,
    },
    {
      key: 'yes',
      label: t('Yes, someone seemed isolated', 'Evet, biri yalnız görünüyordu'),
      subtitle: t('Logs a name-free signal', 'İsimsiz bir sinyal olarak kaydedilir'),
      icon: <Users className="w-5 h-5 text-sage-600" />,
    },
    {
      key: 'prefer-not-to-say',
      label: t('Skip / Prefer not to say', 'Geç / Belirtmek istemiyorum'),
      subtitle: t('Focus on personal check-in', 'Kendi kaydıma odaklanayım'),
      icon: <EyeOff className="w-5 h-5 text-slate-400" />,
    },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2.5">
        {options.map((opt) => {
          const isSelected = value === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => onSelect(opt.key)}
              className={`flex items-center gap-3.5 text-left p-4 rounded-2xl border-2 transition-all cursor-pointer min-h-[64px] active:scale-[0.99] ${
                isSelected
                  ? 'bg-sage-50 border-sage-400 ring-2 ring-sage-200 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-sage-300'
              }`}
            >
              <div className="p-2.5 rounded-xl bg-white shadow-xs border border-slate-100 shrink-0">
                {opt.icon}
              </div>
              <div className="min-w-0">
                <span className="font-bold text-slate-900 text-sm block">{opt.label}</span>
                <span className="text-xs text-slate-500">{opt.subtitle}</span>
              </div>
            </button>
          );
        })}
      </div>

      {value === 'yes' && (
        <div className="p-3.5 rounded-2xl bg-sage-50 border border-sage-200 text-xs text-sage-950 flex items-start gap-2.5 animate-pop-in">
          <Sparkles className="w-4 h-4 text-sage-600 shrink-0 mt-0.5" />
          <span>
            <strong>{t('Anonymous Peer Signal:', 'Anonim arkadaş sinyali:')}</strong>{' '}
            {t(
              'Counselors see a name-free campus indicator — no classmate names or IDs are ever collected. A quick "How are you?" or coffee invite also helps.',
              'Danışmanlar yalnızca isimsiz bir kampüs göstergesi görür; arkadaşının adı veya kimliği asla toplanmaz. Kısa bir "Nasılsın?" ya da bir kahve daveti de iyi gelir.'
            )}
          </span>
        </div>
      )}
    </div>
  );
}
