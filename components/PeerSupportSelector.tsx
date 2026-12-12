'use client';

import React from 'react';
import { PeerObservation } from '../lib/types';
import { Users, HeartHandshake, EyeOff, Sparkles } from 'lucide-react';

interface PeerSupportSelectorProps {
  value: PeerObservation | null;
  onSelect: (value: PeerObservation) => void;
}

export default function PeerSupportSelector({ value, onSelect }: PeerSupportSelectorProps) {
  const options: {
    key: PeerObservation;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'no',
      label: 'No, everyone seemed okay',
      subtitle: 'Nothing unusual noticed',
      icon: <HeartHandshake className="w-5 h-5 text-emerald-600" />,
    },
    {
      key: 'yes',
      label: 'Yes, someone seemed isolated',
      subtitle: 'Logs a name-free SDG 16 signal',
      icon: <Users className="w-5 h-5 text-purple-600" />,
    },
    {
      key: 'prefer-not-to-say',
      label: 'Skip / Prefer not to say',
      subtitle: 'Focus on personal check-in',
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
                  ? 'bg-violet-50 border-violet-400 ring-2 ring-violet-200 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-violet-300'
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
        <div className="p-3.5 rounded-2xl bg-violet-50 border border-violet-200 text-xs text-violet-950 flex items-start gap-2.5 animate-pop-in">
          <Sparkles className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
          <span>
            <strong>Anonymous Peer Signal (SDG 16):</strong> Counselors see a name-free campus
            indicator — no classmate names or IDs are ever collected. A quick &quot;How are you?&quot;
            or coffee invite also helps.
          </span>
        </div>
      )}
    </div>
  );
}
