'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, CheckCircle2, BarChart2, LifeBuoy } from 'lucide-react';
import { useT } from '../lib/i18n';

/**
 * Fitts's Law Mobile Thumb-Zone Bottom Bar:
 * Keeps primary student actions inside the natural lower-screen thumb arc
 * on smartphones (hidden on desktop where top Navbar is active).
 */
export default function MobileBottomNav() {
  const pathname = usePathname();
  const t = useT();

  const items = [
    { href: '/', label: t('Home', 'Ana Sayfa'), icon: Home, exact: true },
    { href: '/check-in', label: t('Check-in', 'Kayıt'), icon: CheckCircle2, exact: false },
    { href: '/dashboard', label: t('Progress', 'Gelişim'), icon: BarChart2, exact: false },
    { href: '/support', label: t('Support', 'Destek'), icon: LifeBuoy, exact: false },
  ];

  return (
    <nav
      aria-label={t('Main navigation', 'Ana menü')}
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-lg border-t border-sage-100 shadow-[0_-4px_20px_rgba(15,23,42,0.06)]"
    >
      <div className="grid grid-cols-4 h-16 max-w-lg mx-auto px-2">
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : Boolean(pathname && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl my-1.5 transition-colors ${
                active
                  ? 'text-sage-700 bg-sage-50 font-extrabold'
                  : 'text-slate-500 hover:text-slate-800 font-semibold'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'text-sage-600' : 'text-slate-400'}`} />
              <span className="text-[11px] leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
