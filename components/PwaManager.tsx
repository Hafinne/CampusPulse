'use client';

import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { useT } from '../lib/i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'campuspulse_pwa_install_dismissed_v1';

export default function PwaManager() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const t = useT();

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Register Service Worker for real PWA installability & offline support
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Ignore SW registration failure on unsupported origins
      });
    }

    const dismissed = sessionStorage.getItem(DISMISS_KEY) === '1';
    if (dismissed) return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setVisible(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (!visible || !deferredPrompt) return null;

  const handleInstall = async () => {
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } finally {
      setDeferredPrompt(null);
      setVisible(false);
    }
  };

  const handleDismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
    setVisible(false);
  };

  return (
    <div className="fixed bottom-20 md:bottom-5 right-4 z-40 animate-pop-in">
      <div className="flex items-center gap-2 bg-slate-900 text-white px-3.5 py-2.5 rounded-2xl shadow-xl border border-slate-700 text-xs">
        <button
          type="button"
          onClick={handleInstall}
          className="inline-flex items-center gap-1.5 font-bold hover:text-sage-300 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4 text-sage-400" />
          <span>{t('Install CampusPulse App', 'CampusPulse uygulamasını yükle')}</span>
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t('Dismiss', 'Kapat')}
          className="p-1 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
