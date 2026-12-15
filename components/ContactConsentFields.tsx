'use client';

import React from 'react';
import { Lock, PhoneCall } from 'lucide-react';
import { CONTACT_DETAIL_MAX, CONTACT_NAME_MAX } from '../lib/contact';
import { useT } from '../lib/i18n';

export interface ContactConsentValue {
  consent: boolean;
  name: string;
  detail: string;
}

export const EMPTY_CONTACT_CONSENT: ContactConsentValue = { consent: false, name: '', detail: '' };

/**
 * Opt-in block: pseudonymous by default; name + phone/email only appear (and
 * are only sent) after the student explicitly allows counselor contact.
 */
export default function ContactConsentFields({
  value,
  onChange,
  disabled = false,
}: {
  value: ContactConsentValue;
  onChange: (next: ContactConsentValue) => void;
  disabled?: boolean;
}) {
  const t = useT();
  const inputClass =
    'w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:border-sage-500 outline-none';

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5 text-xs">
      <label className="flex items-start gap-2 cursor-pointer select-none text-slate-700">
        <input
          type="checkbox"
          disabled={disabled}
          checked={value.consent}
          onChange={(e) => onChange({ ...value, consent: e.target.checked })}
          className="mt-0.5 rounded border-sage-300 text-sage-600 focus:ring-sage-500"
        />
        <span>
          <strong className="text-slate-900">
            {t('I allow a counselor to contact me directly', 'Bir danışmanın bana doğrudan ulaşmasına izin veriyorum')}
          </strong>
          <span className="block text-[11px] text-slate-500">
            {t(
              'Optional. Leave unticked to stay fully anonymous.',
              'İsteğe bağlı. Tamamen anonim kalmak için işaretleme.'
            )}
          </span>
        </span>
      </label>

      {value.consent ? (
        <div className="space-y-2 animate-pop-in">
          <input
            type="text"
            required
            disabled={disabled}
            maxLength={CONTACT_NAME_MAX}
            autoComplete="name"
            value={value.name}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
            placeholder={t('Your name', 'Adın')}
            className={inputClass}
          />
          <input
            type="text"
            required
            disabled={disabled}
            maxLength={CONTACT_DETAIL_MAX}
            value={value.detail}
            onChange={(e) => onChange({ ...value, detail: e.target.value })}
            placeholder={t('Phone number or email', 'Telefon numarası veya e-posta')}
            className={inputClass}
          />
          <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
            <PhoneCall className="w-3.5 h-3.5 text-sage-600 shrink-0 mt-px" />
            <span>
              {t(
                'Only the counselor handling your request sees this. It is deleted automatically when the case is closed and never appears in research data.',
                'Bunu yalnızca talebinle ilgilenen danışman görür. Görüşme tamamlanınca otomatik silinir ve araştırma verilerinde asla yer almaz.'
              )}
            </span>
          </p>
        </div>
      ) : (
        <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{t('Counselors will only see your anonymous ID.', 'Danışmanlar yalnızca anonim kimliğini görür.')}</span>
        </p>
      )}
    </div>
  );
}
