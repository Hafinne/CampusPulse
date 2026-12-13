'use client';

import React from 'react';
import { Lock, PhoneCall } from 'lucide-react';
import { CONTACT_DETAIL_MAX, CONTACT_NAME_MAX } from '../lib/contact';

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
  const inputClass =
    'w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:border-violet-500 outline-none';

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5 text-xs">
      <label className="flex items-start gap-2 cursor-pointer select-none text-slate-700">
        <input
          type="checkbox"
          disabled={disabled}
          checked={value.consent}
          onChange={(e) => onChange({ ...value, consent: e.target.checked })}
          className="mt-0.5 rounded border-violet-300 text-violet-600 focus:ring-violet-500"
        />
        <span>
          <strong className="text-slate-900">I allow a counselor to contact me directly</strong>
          <span className="block text-[11px] text-slate-500">
            Optional. Leave unticked to stay fully anonymous.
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
            placeholder="Your name"
            className={inputClass}
          />
          <input
            type="text"
            required
            disabled={disabled}
            maxLength={CONTACT_DETAIL_MAX}
            value={value.detail}
            onChange={(e) => onChange({ ...value, detail: e.target.value })}
            placeholder="Phone number or email"
            className={inputClass}
          />
          <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
            <PhoneCall className="w-3.5 h-3.5 text-violet-600 shrink-0 mt-px" />
            <span>
              Only the counselor handling your request sees this. It is deleted automatically
              when the case is closed and never appears in research data.
            </span>
          </p>
        </div>
      ) : (
        <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>Counselors will only see your anonymous ID.</span>
        </p>
      )}
    </div>
  );
}
