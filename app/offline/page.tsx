import React from 'react';
import Link from 'next/link';
import { WifiOff, PhoneCall, RefreshCw } from 'lucide-react';

export default function OfflinePage() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-3xl p-6 sm:p-8 border border-purple-100 shadow-lg text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center mx-auto">
          <WifiOff className="w-7 h-7" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-black text-slate-900">You&apos;re offline</h1>
          <p className="text-sm text-slate-500">
            Reconnect to submit your daily check-in. Emergency helplines still work by phone anytime.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-left text-xs">
          <a
            href="tel:112"
            className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-colors"
          >
            <span className="font-bold text-rose-700 flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5" /> 112
            </span>
            <span className="text-slate-600 block mt-0.5">Emergency (24/7)</span>
          </a>
          <a
            href="tel:183"
            className="p-3.5 rounded-2xl bg-violet-50 border border-violet-200 hover:bg-violet-100 transition-colors"
          >
            <span className="font-bold text-violet-700 flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5" /> Alo 183
            </span>
            <span className="text-slate-600 block mt-0.5">Social Support (TR)</span>
          </a>
        </div>

        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-2xl bg-violet-600 text-white font-bold text-sm hover:bg-violet-700 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Try Again</span>
        </Link>
      </div>
    </div>
  );
}
