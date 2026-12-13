/**
 * Voluntary counselor contact consent (option "b"): students stay pseudonymous
 * by default and may explicitly allow a counselor to reach them. Shared by the
 * client forms and the server routes so both apply the same rules.
 */

export const CONTACT_NAME_MAX = 80;
export const CONTACT_DETAIL_MAX = 120;

export interface ContactConsentInput {
  contactConsent?: boolean;
  contactName?: string;
  contactDetail?: string;
}

export interface SharedContact {
  name: string;
  detail: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isPhone(value: string): boolean {
  if (!/^\+?[\d\s()-]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 13;
}

/**
 * Returns `{ contact: null }` when the student did not consent (fields ignored),
 * `{ contact }` when consent + valid fields, or `{ error }` when consent was
 * given but the fields are missing or invalid.
 */
export function parseContactConsent(
  input: ContactConsentInput
): { contact: SharedContact | null; error?: undefined } | { contact?: undefined; error: string } {
  if (input.contactConsent !== true) return { contact: null };

  const name = typeof input.contactName === 'string' ? input.contactName.trim() : '';
  const detail = typeof input.contactDetail === 'string' ? input.contactDetail.trim() : '';

  if (name.length < 2 || name.length > CONTACT_NAME_MAX) {
    return { error: 'Please enter your name so the counselor knows who to ask for.' };
  }
  if (!detail || detail.length > CONTACT_DETAIL_MAX || !(EMAIL_RE.test(detail) || isPhone(detail))) {
    return { error: 'Please enter a valid phone number or email address.' };
  }
  return { contact: { name, detail } };
}

export function contactHref(detail: string): string {
  return EMAIL_RE.test(detail) ? `mailto:${detail}` : `tel:${detail.replace(/[^\d+]/g, '')}`;
}
