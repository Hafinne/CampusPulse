'use client';

import React from 'react';
import Link from 'next/link';
import {
  PhoneCall,
  Building2,
  Clock,
  MapPin,
  ExternalLink,
  Coffee,
  Compass,
  Heart,
  ShieldAlert,
} from 'lucide-react';
import { useT } from '../../lib/i18n';

export default function SupportPage() {
  const t = useT();
  return (
    <div className="py-8 sm:py-12 px-4 sm:px-6 max-w-3xl mx-auto space-y-6">
      <div className="text-center space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          {t('Campus Support & Helplines', 'Kampüs desteği ve yardım hatları')}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          {t(
            'Confidential campus counseling and 24/7 crisis lines — always available.',
            'Gizli kampüs danışmanlığı ve 7/24 kriz hatları; her zaman ulaşılabilir.'
          )}
        </p>
      </div>

      {/* 1. 24/7 CRISIS HELPLINES (FIRST FOR FAST ACCESS) */}
      <div className="bg-rose-50/80 rounded-3xl p-5 sm:p-6 border-2 border-rose-200 space-y-3.5">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-rose-600 text-white shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-rose-950">{t('24/7 Immediate Crisis Support', '7/24 acil kriz desteği')}</h2>
            <p className="text-xs text-rose-800">
              {t('In immediate danger or acute distress, call directly:', 'Acil bir tehlike veya yoğun sıkıntı içindeysen doğrudan ara:')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <a
            href="tel:112"
            className="bg-white p-4 rounded-2xl border border-rose-200 hover:border-rose-400 transition-colors flex flex-col justify-between gap-1"
          >
            <span className="font-bold text-rose-600 text-[11px] uppercase flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5" /> {t('Emergency (TR / EU)', 'Acil durum (TR / AB)')}
            </span>
            <strong className="text-lg font-black text-slate-900">112</strong>
            <span className="text-slate-500 text-[11px]">{t('Emergency Call Center', 'Acil Çağrı Merkezi')}</span>
          </a>

          <a
            href="tel:183"
            className="bg-white p-4 rounded-2xl border border-rose-200 hover:border-rose-400 transition-colors flex flex-col justify-between gap-1"
          >
            <span className="font-bold text-sage-700 text-[11px] uppercase flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5" /> {t('Social Support (TR)', 'Sosyal destek (TR)')}
            </span>
            <strong className="text-lg font-black text-slate-900">Alo 183</strong>
            <span className="text-slate-500 text-[11px]">{t('24/7 psychological support', '7/24 psikolojik destek')}</span>
          </a>

          <a
            href="tel:988"
            className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-sage-300 transition-colors flex flex-col justify-between gap-1"
          >
            <span className="font-bold text-slate-600 text-[11px] uppercase flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5" /> {t('International / US', 'Uluslararası / ABD')}
            </span>
            <strong className="text-lg font-black text-slate-900">988</strong>
            <span className="text-slate-500 text-[11px]">{t('Suicide & Crisis Lifeline', 'İntihar ve kriz yardım hattı')}</span>
          </a>
        </div>
      </div>

      {/* 2. AGU PDRM CAMPUS COUNSELING */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-sage-100 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sage-100 text-sage-700">
              <Heart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">
                {t('AGU Psychological Counseling (PDRM)', 'AGÜ Psikolojik Danışmanlık (PDRM)')}
              </h2>
              <p className="text-xs text-slate-500">{t('Free & strictly confidential for AGU students', 'AGÜ öğrencileri için ücretsiz ve tamamen gizli')}</p>
            </div>
          </div>
          <a
            href="https://www.agu.edu.tr"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-bold text-sage-700 hover:underline"
          >
            <span>agu.edu.tr</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-sage-600" /> {t('Location', 'Konum')}
            </span>
            <p className="text-slate-600">{t('AGU Sümer Campus, Kayseri (Student Center / PDRM)', 'AGÜ Sümer Kampüsü, Kayseri (Öğrenci Merkezi / PDRM)')}</p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-sage-600" /> {t('Office Hours', 'Çalışma saatleri')}
            </span>
            <p className="text-slate-600">{t('Mon – Fri • 08:30 – 17:30', 'Pzt – Cum • 08:30 – 17:30')}</p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-sage-600" /> {t('Appointments', 'Randevu')}
            </span>
            <p className="text-slate-600">
              {t('AGU Student Affairs / PDRM or', 'AGÜ Öğrenci İşleri / PDRM ya da')}{' '}
              <Link href="/dashboard#talk" className="font-bold text-sage-700 underline">
                {t('anonymous request via CampusPulse', 'CampusPulse üzerinden anonim talep')}
              </Link>
            </p>
          </div>
        </div>
      </div>

      {/* 3. EVERYDAY RESETS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="p-4 rounded-2xl bg-white border border-sage-100 space-y-1">
          <span className="font-bold text-sage-950 flex items-center gap-1.5">
            <Coffee className="w-4 h-4 text-sage-600" /> {t('Connect with Peers', 'Arkadaşlarınla bağ kur')}
          </span>
          <p className="text-slate-500">{t('Take a short coffee break with a classmate or friend.', 'Bir sınıf arkadaşınla ya da dostunla kısa bir kahve molası ver.')}</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-sage-100 space-y-1">
          <span className="font-bold text-sky-950 flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-sky-600" /> {t('Campus Quiet Spaces', 'Kampüsteki sakin alanlar')}
          </span>
          <p className="text-slate-500">{t('Step outside to Sümer Campus lawns or quiet library corners.', 'Sümer Kampüsü çimlerine ya da kütüphanenin sakin köşelerine çık.')}</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-sage-100 space-y-1">
          <span className="font-bold text-emerald-950 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-emerald-600" /> {t('Academic Advisors', 'Akademik danışmanlar')}
          </span>
          <p className="text-slate-500">{t('Talk to instructors early if course loads feel overwhelming.', 'Ders yükü bunaltıcı geliyorsa hocalarınla erkenden konuş.')}</p>
        </div>
      </div>

      <p className="text-center text-[11px] text-slate-400">
        {t(
          'CampusPulse is a voluntary daily check-in tool and does not replace professional counseling.',
          'CampusPulse gönüllü bir günlük kayıt aracıdır ve profesyonel danışmanlığın yerini tutmaz.'
        )}
      </p>
    </div>
  );
}
