'use client';

import React from 'react';
import { MOOD_CONFIGS, MoodLevel } from '../lib/types';
import { moodLabel, useLang } from '../lib/i18n';

interface MoodSelectorProps {
  selectedMood: MoodLevel | null;
  onSelect: (mood: MoodLevel) => void;
}

export default function MoodSelector({ selectedMood, onSelect }: MoodSelectorProps) {
  const levels: MoodLevel[] = [1, 2, 3, 4, 5];
  const lang = useLang();

  return (
    <div className="grid grid-cols-5 gap-2 sm:gap-3">
      {levels.map((level) => {
        const config = MOOD_CONFIGS[level];
        const isSelected = selectedMood === level;

        return (
          <button
            key={level}
            type="button"
            onClick={() => onSelect(level)}
            className={`group relative flex flex-col items-center justify-center py-4 sm:py-5 px-1.5 rounded-2xl sm:rounded-3xl border-2 transition-all duration-200 text-center cursor-pointer min-h-[96px] active:scale-95 ${
              isSelected
                ? `${config.bgLight} ${config.borderColor} shadow-md scale-105 ${config.ringColor} ring-2 ring-offset-2 ring-offset-white`
                : 'bg-slate-50/70 border-slate-200/80 hover:border-sage-300 hover:bg-white'
            }`}
          >
            <span className="text-3xl sm:text-5xl transition-transform group-hover:scale-110">
              {config.emoji}
            </span>
            <span
              className={`font-bold text-[11px] sm:text-xs mt-2 leading-tight ${
                isSelected ? config.textColor : 'text-slate-700'
              }`}
            >
              {moodLabel(level, lang)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
