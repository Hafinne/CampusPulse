'use client';

import React from 'react';
import { CampusFeeling } from '../lib/types';
import { ShieldCheck, HelpCircle, ShieldX } from 'lucide-react';

interface CampusFeelingSelectorProps {
  value: CampusFeeling | null;
  onSelect: (value: CampusFeeling) => void;
}

export default function CampusFeelingSelector({ value, onSelect }: CampusFeelingSelectorProps) {
  const options: {
    key: CampusFeeling;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
    selectedClasses: string;
  }[] = [
    {
      key: 'yes',
      label: 'Yes, safe & respected',
      subtitle: 'Comfortable around campus',
      icon: <ShieldCheck className="w-5 h-5 text-emerald-600" />,
      selectedClasses: 'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-200',
    },
    {
      key: 'partially',
      label: 'Partially / Mixed',
      subtitle: 'Some awkward or tense moments',
      icon: <HelpCircle className="w-5 h-5 text-amber-500" />,
      selectedClasses: 'bg-amber-50 border-amber-400 ring-2 ring-amber-200',
    },
    {
      key: 'no',
      label: 'No, not really',
      subtitle: 'Felt unsafe, excluded, or stressed',
      icon: <ShieldX className="w-5 h-5 text-rose-500" />,
      selectedClasses: 'bg-rose-50 border-rose-400 ring-2 ring-rose-200',
    },
  ];

  return (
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
                ? `${opt.selectedClasses} shadow-sm`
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
  );
}
