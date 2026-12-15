/**
 * Student-side TR/EN language support.
 *
 * Turkish is the default. The choice is kept in localStorage and shared across
 * tabs. Only what students SEE is translated: stored values (topics, statuses,
 * baseline answers) stay in English so the counselor panel and research exports
 * keep working unchanged.
 */

import { useCallback, useSyncExternalStore } from 'react';
import type { MoodLevel, RequestStatus } from './types';

export type Lang = 'tr' | 'en';

export const DEFAULT_LANG: Lang = 'tr';
const STORAGE_KEY = 'campuspulse_lang_v1';
const CHANGE_EVENT = 'campuspulse:lang-change';

export function getLang(): Lang {
  if (typeof window === 'undefined') return DEFAULT_LANG;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'en' || stored === 'tr' ? stored : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

export function setLang(lang: Lang): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Storage unavailable: the choice still applies until the page reloads
  }
  document.documentElement.lang = lang;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** Current language. Server render and hydration use the default, then the stored choice. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, () => DEFAULT_LANG);
}

/** `t('English', 'Türkçe')` returns the text for the current language. */
export function useT(): (en: string, tr: string) => string {
  const lang = useLang();
  return useCallback((en: string, tr: string) => (lang === 'tr' ? tr : en), [lang]);
}

export function locale(lang: Lang): string {
  return lang === 'tr' ? 'tr-TR' : 'en-US';
}

// -----------------------------------------------------------------------------
// Display labels for stored English values
// -----------------------------------------------------------------------------

const MOOD_LABELS: Record<MoodLevel, { en: string; tr: string }> = {
  1: { en: 'Very Low', tr: 'Çok kötü' },
  2: { en: 'Low', tr: 'Kötü' },
  3: { en: 'Okay', tr: 'İdare eder' },
  4: { en: 'Good', tr: 'İyi' },
  5: { en: 'Amazing', tr: 'Harika' },
};

export function moodLabel(level: MoodLevel, lang: Lang): string {
  return (MOOD_LABELS[level] ?? MOOD_LABELS[3])[lang];
}

const STORED_TEXT_TR: Record<string, string> = {
  // Counselor request topics (values are stored in English)
  'Academic Stress & Burnout': 'Akademik stres ve tükenmişlik',
  'Feeling Isolated or Disconnected': 'Yalnız veya kopuk hissetmek',
  'Sleep & Energy Exhaustion': 'Uyku ve enerji yorgunluğu',
  'General Well-Being Check-in': 'Genel iyi oluş görüşmesi',
  'Urgent Tier 2 Acute Support Request': 'Acil destek talebi',
  // Meeting formats
  'Confidential 1-on-1 (Online)': 'Birebir gizli görüşme (çevrim içi)',
  'In-Person (AGU PDRM Office)': 'Yüz yüze (AGÜ PDRM ofisi)',
  'Anonymous Async Text Chat': 'Anonim yazılı mesajlaşma',
  'Immediate On-Duty Counselor Outreach (Online / AGU PDRM)': 'Nöbetçi danışmanın hemen ulaşması (çevrim içi / AGÜ PDRM)',
  'Student requested immediate anonymous counselor follow-up from the Tier 2 24/7 support protocol.':
    'Acil destek ekranından danışmanın hemen ulaşmasını istedin.',
  'Tier 1 Soft-Nudge referral initiated after 4 consecutive low-mood days.':
    '4 gün üst üste düşük ruh hali sonrası açılan destek talebi.',
  // Request statuses
  'Pending Review': 'İnceleniyor',
  Scheduled: 'Planlandı',
  Completed: 'Tamamlandı',
};

/** Translates a stored English value for display; unknown values are shown as-is. */
export function storedText(value: string, lang: Lang): string {
  if (lang === 'en') return value;
  return STORED_TEXT_TR[value] ?? value;
}

export function requestStatusLabel(status: RequestStatus, lang: Lang): string {
  return storedText(status, lang);
}

/** "Today", "Yesterday" or a short local date for a YYYY-MM-DD check-in date. */
export function dayLabel(dateStr: string, lang: Lang): string {
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (dateStr === todayStr) return lang === 'tr' ? 'Bugün' : 'Today';
  if (dateStr === yesterday.toISOString().split('T')[0]) return lang === 'tr' ? 'Dün' : 'Yesterday';
  const parsed = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(locale(lang), { weekday: 'short', month: 'short', day: 'numeric' });
}

// -----------------------------------------------------------------------------
// Server error messages (the API answers in English)
// -----------------------------------------------------------------------------

const SERVER_ERRORS_TR: Record<string, string> = {
  'Please complete the one-time welcome step first.': 'Lütfen önce tek seferlik karşılama adımını tamamla.',
  'That pilot code is not correct. Please check it with your class.':
    'Pilot kodu doğru değil. Lütfen sınıfında paylaşılan kodu kontrol et.',
  'Please confirm that you understand the anonymous check-in notice.':
    'Lütfen anonim kayıt bilgilendirmesini anladığını onayla.',
  'You already have an open request. A counselor will respond to it; you can send a new one once it is completed.':
    'Zaten açık bir talebin var. Danışman bu talebe dönecek; tamamlandıktan sonra yenisini gönderebilirsin.',
  'Please enter your name so the counselor knows who to ask for.':
    'Danışmanın kimi araması gerektiğini bilmesi için lütfen adını yaz.',
  'Please enter a valid phone number or email address.':
    'Lütfen geçerli bir telefon numarası veya e-posta adresi yaz.',
  'Topic and consultation preference are required.': 'Konu ve görüşme tercihi seçilmeli.',
  'Invalid recovery code format. Expected format: CP-XXXX-XXXX-XXXX (letters & digits without 0/O/1/I/L).':
    'Kurtarma kodu biçimi geçersiz. Beklenen biçim: CP-XXXX-XXXX-XXXX (0/O/1/I/L hariç harf ve rakamlar).',
  'Failed to save check-in.': 'Kaydın alınamadı.',
  'Failed to load check-ins.': 'Geçmiş kayıtların yüklenemedi.',
  'Failed to delete check-in.': 'Kayıt silinemedi.',
  'Failed to clear check-ins.': 'Geçmiş temizlenemedi.',
  'Failed to create counselor request.': 'Danışman talebi oluşturulamadı.',
  'Failed to fetch counselor requests.': 'Talepler yüklenemedi.',
  'Failed to save pilot feedback.': 'Geri bildirim kaydedilemedi.',
  'Unable to dispatch anonymous counselor alert.': 'Danışmana anonim uyarı gönderilemedi.',
  'Unable to initialize anonymous session.': 'Anonim oturum başlatılamadı.',
  'Unable to process anonymous token request.': 'Anonim kimlik isteği işlenemedi.',
  'Unable to save onboarding preferences.': 'Karşılama tercihleri kaydedilemedi.',
  'Unable to check onboarding status.': 'Karşılama durumu kontrol edilemedi.',
  'Unable to sync your anonymous session.': 'Anonim oturumun eşitlenemedi.',
};

/** Turkish version of a known server/validation message; otherwise the original text. */
export function localizeError(message: string, lang: Lang = getLang()): string {
  if (lang === 'en') return message;
  const known = SERVER_ERRORS_TR[message];
  if (known) return known;
  const limit = message.match(/^You have already checked in (\d+) times today\. See you tomorrow!$/);
  if (limit) return `Bugün zaten ${limit[1]} kez kayıt yaptın. Yarın görüşmek üzere!`;
  if (/^Request failed \(\d+\)$/.test(message)) return 'İstek başarısız oldu. Lütfen tekrar dene.';
  return message;
}
