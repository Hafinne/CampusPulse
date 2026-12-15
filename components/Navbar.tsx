'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HeartPulse, Sparkles, Menu, X, BarChart2, LifeBuoy, CheckCircle2 } from 'lucide-react';
import LanguageToggle from './LanguageToggle';
import { useT } from '../lib/i18n';

export default function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const t = useT();

  const navLinks = [
    { href: '/check-in', label: t('Check-in', 'Kayıt'), icon: <CheckCircle2 className="w-4 h-4 text-sage-500" /> },
    { href: '/dashboard', label: t('My Progress', 'Gelişimim'), icon: <BarChart2 className="w-4 h-4 text-sky-500" /> },
    { href: '/support', label: t('Get Support', 'Destek Al'), icon: <LifeBuoy className="w-4 h-4 text-rose-500" /> },
  ];

  const isActive = (path: string) => {
    if (!pathname) return false;
    return pathname === path || (path !== '/' && pathname.startsWith(path));
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-sage-100/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16">
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-2.5 group focus:outline-none focus:ring-2 focus:ring-sage-400 rounded-xl"
          >
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-sage-600 via-sage-500 to-peach-500 flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform">
              <HeartPulse className="w-5 h-5" />
            </div>
            <span className="text-lg sm:text-xl font-black tracking-tight text-slate-900">
              Campus<span className="text-sage-600">Pulse</span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1.5">
            {navLinks.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold transition-colors flex items-center gap-1.5 ${
                    active
                      ? 'bg-sage-100 text-sage-900'
                      : 'text-slate-600 hover:text-sage-700 hover:bg-sage-50/70'
                  }`}
                >
                  {link.icon}
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Desktop Quick CTA */}
          <div className="hidden md:flex items-center gap-2.5">
            <LanguageToggle />
            <Link
              href="/check-in"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-sage-600 to-sage-600 text-white font-bold text-xs shadow-sm hover:shadow-md transition-all"
            >
              <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
              <span>{t('15s Check-in', '15 sn\'lik kayıt')}</span>
            </Link>
          </div>

          {/* Mobile Secondary Menu (About / Counselor Portal) */}
          <div className="flex md:hidden items-center gap-2">
            <LanguageToggle />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl bg-white border border-sage-100 text-slate-700"
              aria-label={t('More menu', 'Diğer menü')}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-sage-100 px-4 py-3 flex items-center justify-between text-xs font-semibold animate-pop-in shadow-md">
          <Link
            href="/about"
            onClick={() => setMobileMenuOpen(false)}
            className="text-slate-600 hover:text-sage-700 py-1.5"
          >
            {t('About & Team (AGU)', 'Hakkında ve Ekip (AGÜ)')}
          </Link>
          <Link
            href="/counselor-demo"
            onClick={() => setMobileMenuOpen(false)}
            className="text-sage-700 font-bold py-1.5"
          >
            {t('Counselor Portal ↗', 'Danışman Paneli ↗')}
          </Link>
        </div>
      )}
    </header>
  );
}
