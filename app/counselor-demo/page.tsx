'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BarChart3,
  BellRing,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  Database,
  Eye,
  FileJson,
  FileSpreadsheet,
  Inbox,
  Lock,
  LogOut,
  PhoneCall,
  RefreshCw,
} from 'lucide-react';
import { contactHref } from '../../lib/contact';
import { TEST_TOOLS_ENABLED } from '../../lib/featureFlags';
import {
  fetchCounselorAuth,
  fetchCounselorDesk,
  loginCounselor,
  logoutCounselor,
  patchCounselorRequest,
  patchCrisisAlert,
  patchPeerSignal,
} from '../../lib/apiClient';
import {
  CampusAggregateMetrics,
  CounselorRequest,
  CounselorSessionInfo,
  CrisisAlert,
  CrisisAlertStatus,
  PeerSignalItem,
  PilotAnalyticsData,
  PriorityTier,
  RequestStatus,
  TriageBand,
} from '../../lib/types';

// -----------------------------------------------------------------------------
// Turkish display labels (stored values stay English; only the UI is localized)
// -----------------------------------------------------------------------------
const STATUS_TR: Record<RequestStatus, string> = {
  'Pending Review': 'Bekliyor',
  Scheduled: 'Planlandı',
  Completed: 'Tamamlandı',
};

const PRIORITY_TR: Record<PriorityTier, string> = {
  Urgent: 'Acil',
  High: 'Yüksek',
  Standard: 'Normal',
};

const ALERT_STATUS_TR: Record<CrisisAlertStatus, string> = {
  Open: 'Açık',
  Acknowledged: 'İlgileniliyor',
  Resolved: 'Çözüldü',
};

const BAND_TR: Record<TriageBand, string> = {
  Routine: 'Rutin',
  Watch: 'İzlem',
  'Tier 1 Elevated': 'Yüksek (Tier 1)',
  'Tier 2 Acute': 'Akut (Tier 2)',
};

const TEXT_TR: Record<string, string> = {
  // Topics
  'Academic Stress & Burnout': 'Akademik stres ve tükenmişlik',
  'Feeling Isolated or Disconnected': 'Yalnızlık / kopukluk hissi',
  'Sleep & Energy Exhaustion': 'Uyku ve enerji sorunları',
  'General Well-Being Check-in': 'Genel iyi oluş görüşmesi',
  'Urgent Tier 2 Acute Support Request': 'Acil destek talebi (kriz)',
  // Meeting preferences
  'Confidential 1-on-1 (Online)': 'Birebir görüşme (çevrimiçi)',
  'In-Person (AGU PDRM Office)': 'Yüz yüze (PDRM ofisi)',
  'Anonymous Async Text Chat': 'Anonim yazılı mesajlaşma',
  'Immediate On-Duty Counselor Outreach (Online / AGU PDRM)':
    'Nöbetçi danışman hemen ulaşsın',
  // System-generated notes
  'Tier 1 Soft-Nudge referral initiated after 4 consecutive low-mood days.':
    'Otomatik not: Öğrenci 4 gün üst üste düşük ruh hâli bildirdi.',
  'Student requested immediate anonymous counselor follow-up from the Tier 2 24/7 support protocol.':
    'Otomatik not: Öğrenci acil destek penceresinden danışman takibi istedi.',
};

const tr = (value: string): string => TEXT_TR[value] ?? value;

function triggerLabel(source?: CounselorRequest['triggerSource']): string {
  if (source === 'tier2_crisis') return 'Kriz';
  if (source === 'tier1_soft_nudge') return '4 gün düşük';
  return 'Gönüllü';
}

function alertSourceLabel(source: string): string {
  if (source === 'micro_vent_keyword') return "Check-in notunda kriz ifadesi algılandı";
  if (source === 'tier2_demo_preview') return 'Demo uyarısı';
  return 'Öğrenci acil destek penceresinden uyardı';
}

function timeAgoTr(iso: string): string {
  const minutes = (Date.now() - new Date(iso).getTime()) / 60_000;
  if (!Number.isFinite(minutes) || minutes < 1) return 'az önce';
  if (minutes < 60) return `${Math.floor(minutes)} dk önce`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.floor(hours)} sa önce`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} gün önce`;
  return new Date(iso).toLocaleDateString('tr-TR');
}

function priorityClass(tier: PriorityTier): string {
  if (tier === 'Urgent') return 'bg-rose-100 text-rose-800';
  if (tier === 'High') return 'bg-amber-100 text-amber-900';
  return 'bg-slate-100 text-slate-700';
}

function statusClass(status: RequestStatus): string {
  if (status === 'Pending Review') return 'bg-amber-100 text-amber-800';
  if (status === 'Scheduled') return 'bg-sky-100 text-sky-800';
  return 'bg-emerald-100 text-emerald-800';
}

type QueueFilter = 'active' | 'Pending Review' | 'Scheduled' | 'Completed';

const FILTERS: { key: QueueFilter; label: string }[] = [
  { key: 'active', label: 'Aktif' },
  { key: 'Pending Review', label: 'Bekleyen' },
  { key: 'Scheduled', label: 'Planlanan' },
  { key: 'Completed', label: 'Tamamlanan' },
];

function KpiCard({
  title,
  value,
  detail,
  target,
  onTarget,
}: {
  title: string;
  value: string;
  detail: React.ReactNode;
  target?: string;
  onTarget?: boolean;
}) {
  return (
    <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-slate-500">{title}</span>
        {target && (
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              onTarget ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
            }`}
          >
            Hedef {target}
          </span>
        )}
      </div>
      <div className="text-2xl font-black text-slate-900">{value}</div>
      <p className="text-[11px] text-slate-500 leading-snug">{detail}</p>
    </div>
  );
}

export default function CounselorDemoPage() {
  const [auth, setAuth] = useState<CounselorSessionInfo | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'desk' | 'analytics'>('desk');

  const [passcode, setPasscode] = useState<string>('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState<boolean>(false);

  const [requests, setRequests] = useState<CounselorRequest[]>([]);
  const [crisisAlerts, setCrisisAlerts] = useState<CrisisAlert[]>([]);
  const [peerSignals, setPeerSignals] = useState<PeerSignalItem[]>([]);
  const [metrics, setMetrics] = useState<CampusAggregateMetrics | null>(null);
  const [analytics, setAnalytics] = useState<PilotAnalyticsData | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<QueueFilter>('active');
  const [slotInput, setSlotInput] = useState<string>('');
  const [peerOpen, setPeerOpen] = useState<boolean>(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [deskLoading, setDeskLoading] = useState<boolean>(false);
  const [updating, setUpdating] = useState<boolean>(false);
  const [exportingFormat, setExportingFormat] = useState<'csv' | 'json' | null>(null);

  const loadAnalytics = useCallback(async () => {
    try {
      const res = await fetch('/api/counselor/analytics', { cache: 'no-store' });
      if (res.ok) setAnalytics((await res.json()) as PilotAnalyticsData);
    } catch {
      // Non-blocking: the desk still works without analytics
    }
  }, []);

  const loadDesk = useCallback(async () => {
    setDeskLoading(true);
    try {
      const [data] = await Promise.all([fetchCounselorDesk(), loadAnalytics()]);
      setRequests(data.requests);
      setCrisisAlerts(data.crisisAlerts);
      setPeerSignals(data.peerSignals);
      setMetrics(data.metrics);
    } catch {
      setFeedbackBanner('Veriler yüklenemedi. Lütfen sayfayı yenileyin.');
    } finally {
      setDeskLoading(false);
    }
  }, [loadAnalytics]);

  useEffect(() => {
    async function init() {
      try {
        const info = await fetchCounselorAuth();
        setAuth(info);
        if (info.authenticated) await loadDesk();
      } catch {
        setAuth({ authenticated: false, storageMode: 'local-file' });
      } finally {
        setAuthLoading(false);
      }
    }
    void init();
  }, [loadDesk]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      const info = await loginCounselor({
        mode: 'passcode',
        passcode,
        displayName: 'PDRM Danışmanı',
      });
      setAuth(info);
      setPasscode('');
      await loadDesk();
    } catch {
      setLoginError('Giriş yapılamadı. Erişim kodunu kontrol edin.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    await logoutCounselor();
    setAuth((prev) => ({ authenticated: false, storageMode: prev?.storageMode || 'local-file' }));
    setRequests([]);
    setCrisisAlerts([]);
    setPeerSignals([]);
    setSelectedId(null);
    setMetrics(null);
    setAnalytics(null);
    setFeedbackBanner(null);
  };

  const handleExport = async (format: 'csv' | 'json') => {
    setExportingFormat(format);
    try {
      const res = await fetch(`/api/counselor/analytics?format=${format}`, { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `campuspulse-anonim-rapor-${new Date().toISOString().split('T')[0]}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setFeedbackBanner(`Anonim ${format.toUpperCase()} dosyası indirildi.`);
    } catch {
      setFeedbackBanner('Dosya indirilemedi. Oturumunuzun açık olduğundan emin olun.');
    } finally {
      setExportingFormat(null);
    }
  };

  const replaceRequest = (updated: CounselorRequest) =>
    setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));

  const handleAssignSlot = async (req: CounselorRequest) => {
    const slot = slotInput.trim();
    if (!slot) return;
    setUpdating(true);
    try {
      const { request: updated } = await patchCounselorRequest(req.id, {
        status: 'Scheduled',
        scheduledSlot: slot,
      });
      replaceRequest(updated);
      setSlotInput('');
      setFeedbackBanner(`Randevu gönderildi: ${slot}. Öğrenci bunu kendi sayfasında görecek.`);
      void loadDesk();
    } catch {
      setFeedbackBanner('Randevu kaydedilemedi.');
    } finally {
      setUpdating(false);
    }
  };

  const handleMarkCompleted = async (req: CounselorRequest) => {
    if (
      req.contactDetail &&
      !window.confirm('Talep tamamlanınca öğrencinin iletişim bilgileri kalıcı olarak silinir. Devam edilsin mi?')
    ) {
      return;
    }
    setUpdating(true);
    try {
      const { request: updated } = await patchCounselorRequest(req.id, { status: 'Completed' });
      replaceRequest(updated);
      setFeedbackBanner('Talep tamamlandı olarak işaretlendi.');
      void loadDesk();
    } catch {
      setFeedbackBanner('Talep güncellenemedi.');
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdateAlert = async (alertId: string, status: CrisisAlertStatus) => {
    setUpdating(true);
    try {
      const { alert: updated } = await patchCrisisAlert(alertId, status);
      setCrisisAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setFeedbackBanner(`Kriz uyarısı: ${ALERT_STATUS_TR[updated.status]}.`);
      void loadDesk();
    } catch {
      setFeedbackBanner('Uyarı güncellenemedi.');
    } finally {
      setUpdating(false);
    }
  };

  const handleTogglePeerSignal = async (signal: PeerSignalItem) => {
    setUpdating(true);
    try {
      const { signal: updated } = await patchPeerSignal(signal.id, !signal.reviewed);
      setPeerSignals((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      void loadDesk();
    } catch {
      setFeedbackBanner('Bildirim güncellenemedi.');
    } finally {
      setUpdating(false);
    }
  };

  if (authLoading) {
    return <div className="py-20 text-center text-sm text-slate-500">Yükleniyor...</div>;
  }

  // ---------------------------------------------------------------------------
  // LOGIN
  // ---------------------------------------------------------------------------
  if (!auth?.authenticated) {
    return (
      <div className="py-12 sm:py-20 px-4 max-w-sm mx-auto">
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-purple-100 shadow-lg space-y-5">
          <div className="space-y-2 text-center">
            <div className="w-11 h-11 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-black text-slate-900">Danışman Girişi</h1>
            <p className="text-xs text-slate-500">
              Bu panel yalnızca yetkili PDRM danışmanları içindir.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-3 text-sm">
            <input
              type="password"
              required
              autoFocus
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Erişim kodu"
              aria-label="Erişim kodu"
              className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 font-mono focus:border-violet-500 focus:bg-white outline-none"
            />
            {loginError && <p className="text-xs font-semibold text-rose-700">{loginError}</p>}
            {TEST_TOOLS_ENABLED && auth?.storageMode === 'local-file' && (
              <p className="text-[11px] text-amber-800 bg-amber-50 rounded-lg p-2">
                Geliştirme kodu: <code className="font-mono font-bold">AGU-PDRM-2026</code>
              </p>
            )}
            <button
              type="submit"
              disabled={loginBusy}
              className="w-full py-3 rounded-xl bg-violet-600 text-white font-bold hover:bg-violet-700 transition-colors cursor-pointer disabled:opacity-50"
            >
              {loginBusy ? 'Kontrol ediliyor...' : 'Giriş yap'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // DERIVED DATA
  // ---------------------------------------------------------------------------
  const activeAlerts = crisisAlerts.filter((a) => a.status !== 'Resolved');
  const openAlertCount = crisisAlerts.filter((a) => a.status === 'Open').length;
  const pendingCount = requests.filter((r) => r.status === 'Pending Review').length;
  const scheduledCount = requests.filter((r) => r.status === 'Scheduled').length;
  const newSignalsCount = peerSignals.filter((s) => !s.reviewed).length;

  const filteredRequests = requests.filter((r) =>
    filter === 'active' ? r.status !== 'Completed' : r.status === filter
  );
  const selected =
    filteredRequests.find((r) => r.id === selectedId) ?? filteredRequests[0] ?? null;

  const kpis = analytics?.kpis;
  const totalCheckIns = analytics?.checkIns.length ?? 0;

  return (
    <div className="py-6 sm:py-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-5">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-black text-slate-900">Danışman Paneli</h1>
          {TEST_TOOLS_ENABLED && (
            <>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-violet-700 bg-white px-2.5 py-1 rounded-lg border border-purple-100"
              >
                <ArrowLeft className="w-3 h-3" />
                Öğrenci görünümü
              </Link>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                <Database className="w-3 h-3" />
                {auth.storageMode === 'supabase' ? 'Supabase' : 'Yerel DB'}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadDesk()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-white px-3 py-1.5 rounded-xl border border-slate-200 hover:text-slate-900 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${deskLoading ? 'animate-spin' : ''}`} />
            Yenile
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-white px-3 py-1.5 rounded-xl border border-rose-200 hover:bg-rose-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Çıkış
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white border border-slate-200 w-fit">
        {(
          [
            { key: 'desk', label: 'Talepler', icon: Inbox, badge: openAlertCount },
            { key: 'analytics', label: 'Araştırma verileri', icon: BarChart3, badge: 0 },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              activeTab === tab.key ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
            {tab.badge > 0 && (
              <span className="px-1.5 text-[10px] rounded-full bg-rose-500 text-white">{tab.badge}</span>
            )}
          </button>
        ))}
      </div>

      {feedbackBanner && (
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            {feedbackBanner}
          </span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-emerald-700 text-[11px] font-bold cursor-pointer"
          >
            Kapat
          </button>
        </div>
      )}

      {activeTab === 'analytics' ? (
        // ---------------------------------------------------------------------
        // RESEARCH DATA TAB
        // ---------------------------------------------------------------------
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-600 max-w-xl">
              Pilot hedefleri ve anonim dışa aktarım. Dosyalarda öğrenci kimlikleri, takma adlar,
              iletişim bilgileri ve serbest metin notlar yer almaz.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={() => void handleExport('csv')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
              >
                <FileSpreadsheet className="w-4 h-4" />
                {exportingFormat === 'csv' ? 'İndiriliyor...' : 'CSV indir'}
              </button>
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={() => void handleExport('json')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 text-white font-bold text-xs hover:bg-slate-900 cursor-pointer disabled:opacity-50"
              >
                <FileJson className="w-4 h-4" />
                {exportingFormat === 'json' ? 'İndiriliyor...' : 'JSON indir'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard
              title="Haftalık katılım"
              value={`%${kpis?.weeklyEngagementRatePct ?? 0}`}
              target={`≥%${kpis?.weeklyEngagementTargetPct ?? 40}`}
              onTarget={(kpis?.weeklyEngagementRatePct ?? 0) >= (kpis?.weeklyEngagementTargetPct ?? 40)}
              detail={`Son 7 günde ≥3 check-in: ${kpis?.weeklyEngagedStudents ?? 0} / ${kpis?.totalCohortStudents ?? 0} öğrenci`}
            />
            <KpiCard
              title="Ortalama check-in süresi"
              value={kpis?.avgCompletionSeconds != null ? `${kpis.avgCompletionSeconds} sn` : '—'}
              target={`<${kpis?.completionTargetSeconds ?? 15} sn`}
              onTarget={
                kpis?.avgCompletionSeconds != null &&
                kpis.avgCompletionSeconds < (kpis.completionTargetSeconds ?? 15)
              }
              detail={`${kpis?.under15sCount ?? 0} / ${kpis?.timedCheckInsCount ?? 0} check-in 15 sn altında`}
            />
            <KpiCard
              title="Tier 1 → danışman dönüşümü"
              value={kpis?.tier1ConversionRatePct != null ? `%${kpis.tier1ConversionRatePct}` : '—'}
              target={`≥%${kpis?.tier1ConversionTargetPct ?? 30}`}
              onTarget={(kpis?.tier1ConversionRatePct ?? 0) >= (kpis?.tier1ConversionTargetPct ?? 30)}
              detail={`4 gün düşük olan ${kpis?.tier1EligibleStudents ?? 0} öğrenciden ${kpis?.tier1ConvertedStudents ?? 0}'i talep gönderdi`}
            />
            <KpiCard
              title="Danışman talepleri"
              value={`${kpis?.supportReferralSubmissions ?? 0}`}
              detail={`Tier 1: ${kpis?.tier1ReferralSubmissions ?? 0} · Gönüllü: ${kpis?.voluntaryReferralSubmissions ?? 0} · Destek tıklaması: ${kpis?.supportReferralClicks ?? 0}`}
            />
            <KpiCard
              title="Ortalama ruh hâli"
              value={metrics?.averageMood != null ? `${metrics.averageMood} / 5` : '—'}
              detail={`${metrics?.totalCheckIns ?? 0} check-in · ${metrics?.activeStudents ?? 0} öğrenci`}
            />
            <KpiCard
              title="Kampüste kendini güvende hissetme"
              value={metrics?.belongingPct != null ? `%${metrics.belongingPct}` : '—'}
              detail="Check-in'lerde 'Evet' cevabının oranı"
            />
            <KpiCard
              title="Akran bildirimleri"
              value={`${kpis?.peerSignalsTotal ?? 0}`}
              detail={`${kpis?.peerSignalsReviewed ?? 0} incelendi · ${kpis?.peerSignalsUnreviewed ?? 0} bekliyor`}
            />
            <KpiCard
              title="Kullanılabilirlik puanı"
              value={kpis?.pilotFeedbackAvgScore != null ? `${kpis.pilotFeedbackAvgScore} / 5` : '—'}
              detail={`${kpis?.pilotFeedbackCount ?? 0} anonim değerlendirme`}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-slate-900">Triage dağılımı</h2>
                <span className="text-[11px] text-slate-500">{totalCheckIns} check-in</span>
              </div>
              {totalCheckIns > 0 && analytics ? (
                <div className="space-y-2.5 text-xs">
                  {(Object.entries(analytics.triageDistribution) as [TriageBand, number][]).map(
                    ([band, count]) => {
                      const pct = Math.round((count / totalCheckIns) * 100);
                      return (
                        <div key={band} className="space-y-1">
                          <div className="flex justify-between font-semibold text-slate-700">
                            <span>{BAND_TR[band] ?? band}</span>
                            <span>
                              {count} (%{pct})
                            </span>
                          </div>
                          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-violet-600" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-4 text-center">Henüz check-in yok.</p>
              )}
            </div>

            <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
              <h2 className="text-sm font-black text-slate-900">Son geri bildirimler</h2>
              {analytics?.pilotFeedback.length ? (
                <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                  {analytics.pilotFeedback.slice(0, 8).map((fb) => (
                    <div key={fb.id} className="p-2.5 rounded-xl bg-slate-50 space-y-0.5">
                      <div className="flex justify-between">
                        <span className="font-bold text-amber-600">
                          {'★'.repeat(fb.rating)}
                          {'☆'.repeat(Math.max(0, 5 - fb.rating))}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(fb.createdAt).toLocaleDateString('tr-TR')}
                        </span>
                      </div>
                      {fb.comment && <p className="text-slate-700 italic">&quot;{fb.comment}&quot;</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-4 text-center">Henüz geri bildirim yok.</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        // ---------------------------------------------------------------------
        // REQUESTS TAB
        // ---------------------------------------------------------------------
        <>
          {/* Crisis alerts: only shown while something still needs attention */}
          {activeAlerts.length > 0 && (
            <div className="rounded-2xl p-4 border-2 border-rose-400 bg-rose-50 space-y-2.5">
              <h2 className="flex items-center gap-2 text-sm font-black text-rose-900">
                <BellRing className={`w-4 h-4 ${openAlertCount > 0 ? 'animate-pulse' : ''}`} />
                Kriz uyarıları ({activeAlerts.length})
              </h2>
              {activeAlerts.map((alert) => {
                const linkedRequest = requests.find(
                  (r) =>
                    r.pseudonym === alert.pseudonym &&
                    r.triggerSource === 'tier2_crisis' &&
                    r.status !== 'Completed'
                );
                return (
                  <div
                    key={alert.id}
                    className="p-3 rounded-xl bg-white border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-black text-rose-700">{alert.pseudonym}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            alert.status === 'Open'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {ALERT_STATUS_TR[alert.status]}
                        </span>
                        <span className="text-slate-400">{timeAgoTr(alert.createdAt)}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {alertSourceLabel(alert.source)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {linkedRequest && (
                        <button
                          type="button"
                          onClick={() => {
                            setFilter('active');
                            setSelectedId(linkedRequest.id);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-800 font-bold text-[11px] hover:bg-rose-50 cursor-pointer"
                        >
                          Talebi aç
                        </button>
                      )}
                      {alert.status === 'Open' && (
                        <button
                          type="button"
                          disabled={updating}
                          onClick={() => void handleUpdateAlert(alert.id, 'Acknowledged')}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-white font-bold text-[11px] hover:bg-amber-600 cursor-pointer disabled:opacity-50"
                        >
                          İlgileniyorum
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={updating}
                        onClick={() => void handleUpdateAlert(alert.id, 'Resolved')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[11px] hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                      >
                        Çözüldü
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* One-line queue summary */}
          <p className="text-xs text-slate-600">
            <strong className="text-slate-900">{pendingCount}</strong> bekleyen ·{' '}
            <strong className="text-slate-900">{scheduledCount}</strong> planlanan talep
            {newSignalsCount > 0 && (
              <>
                {' '}
                · <strong className="text-sky-800">{newSignalsCount}</strong> yeni akran bildirimi
              </>
            )}
          </p>

          {/* Queue + detail */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="md:col-span-2 space-y-2.5">
              <div className="flex items-center gap-1 text-[11px] flex-wrap">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFilter(f.key)}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                      filter === f.key
                        ? 'bg-violet-600 text-white font-bold'
                        : 'text-slate-600 bg-white border border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredRequests.length === 0 ? (
                <p className="bg-white rounded-2xl p-6 border border-slate-200 text-center text-xs text-slate-400">
                  Bu listede talep yok.
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredRequests.map((req) => (
                    <button
                      key={req.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(req.id);
                        setSlotInput('');
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        selected?.id === req.id
                          ? 'bg-violet-50 border-violet-400'
                          : 'bg-white border-slate-200 hover:border-violet-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${priorityClass(req.priorityTier)}`}
                          >
                            {PRIORITY_TR[req.priorityTier]}
                          </span>
                          <span className="text-xs font-bold text-slate-800 truncate">
                            {tr(req.topic)}
                          </span>
                        </span>
                        {req.contactConsent && req.contactDetail && (
                          <PhoneCall
                            className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                            aria-label="İletişim bilgisi paylaşıldı"
                          />
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                        <span>
                          {triggerLabel(req.triggerSource)} · {timeAgoTr(req.createdAt)}
                        </span>
                        <span className={`px-1.5 rounded-full font-semibold ${statusClass(req.status)}`}>
                          {STATUS_TR[req.status]}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="md:col-span-3">
              {selected ? (
                <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${priorityClass(selected.priorityTier)}`}
                        >
                          {PRIORITY_TR[selected.priorityTier]}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-800">
                          {triggerLabel(selected.triggerSource)}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${statusClass(selected.status)}`}
                        >
                          {STATUS_TR[selected.status]}
                        </span>
                      </div>
                      <h2 className="text-base font-black text-slate-900">{tr(selected.topic)}</h2>
                      <p className="text-slate-500">
                        {selected.pseudonym} · {timeAgoTr(selected.createdAt)} ·{' '}
                        {tr(selected.preference)}
                      </p>
                    </div>
                    <span className="text-2xl" title={`Ruh hâli ${selected.moodLevel}/5`}>
                      {selected.moodEmoji}
                    </span>
                  </div>

                  {selected.contactConsent && selected.contactDetail ? (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 space-y-1">
                      <span className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800">
                        <PhoneCall className="w-3.5 h-3.5" />
                        Öğrenci iletişime geçilmesini istedi
                      </span>
                      <p className="text-sm font-black text-emerald-950">{selected.contactName}</p>
                      <a
                        href={contactHref(selected.contactDetail)}
                        className="font-mono font-bold text-emerald-800 underline break-all"
                      >
                        {selected.contactDetail}
                      </a>
                    </div>
                  ) : (
                    <p className="flex items-center gap-1.5 text-slate-500">
                      <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      {selected.contactConsent
                        ? 'İletişim bilgileri talep tamamlanınca silindi.'
                        : 'Anonim talep. Randevu saati gönderirseniz öğrenci kendi sayfasında görür.'}
                    </p>
                  )}

                  {selected.studentNote && (
                    <p className="p-3 rounded-xl bg-slate-50 text-slate-700 italic leading-relaxed">
                      &quot;{tr(selected.studentNote)}&quot;
                    </p>
                  )}

                  {selected.scheduledSlot && (
                    <p className="text-sky-900 font-semibold">
                      Gönderilen randevu: {selected.scheduledSlot}
                    </p>
                  )}

                  {selected.status !== 'Completed' && (
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={slotInput}
                          onChange={(e) => setSlotInput(e.target.value)}
                          placeholder="Örn. Yarın 14:00, PDRM ofisi"
                          aria-label="Randevu saati"
                          className="flex-1 p-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:border-violet-500 focus:bg-white outline-none"
                        />
                        <button
                          type="button"
                          disabled={updating || !slotInput.trim()}
                          onClick={() => void handleAssignSlot(selected)}
                          className="px-4 py-2.5 rounded-xl bg-violet-600 text-white font-bold hover:bg-violet-700 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                        >
                          {selected.scheduledSlot ? 'Randevuyu güncelle' : 'Randevu gönder'}
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={updating}
                        onClick={() => void handleMarkCompleted(selected)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-emerald-50 hover:border-emerald-200 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Tamamlandı
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center text-xs text-slate-400">
                  Görüntülemek için soldan bir talep seçin.
                </div>
              )}
            </div>
          </div>

          {/* Peer signals: collapsed by default */}
          <div className="bg-white rounded-2xl border border-slate-200">
            <button
              type="button"
              onClick={() => setPeerOpen((v) => !v)}
              aria-expanded={peerOpen}
              className="w-full flex items-center justify-between gap-2 p-4 text-left cursor-pointer"
            >
              <span className="text-sm font-black text-slate-900">
                Akran bildirimleri
                {newSignalsCount > 0 && (
                  <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800">
                    {newSignalsCount} yeni
                  </span>
                )}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform ${peerOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {peerOpen && (
              <div className="px-4 pb-4 space-y-2 text-xs">
                <p className="text-[11px] text-slate-500">
                  Bir öğrenci check-in sırasında zor durumda bir arkadaşını fark ettiğini
                  söylediğinde isimsiz bir kayıt düşer. Kimse hakkında kişisel bilgi içermez.
                </p>
                {peerSignals.length === 0 ? (
                  <p className="text-slate-400 py-3 text-center">Henüz bildirim yok.</p>
                ) : (
                  peerSignals.slice(0, 12).map((signal) => (
                    <div
                      key={signal.id}
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border ${
                        signal.reviewed ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-sky-50/60 border-sky-200'
                      }`}
                    >
                      <span>
                        <strong className="text-slate-800">
                          {new Date(`${signal.signalDate}T12:00:00`).toLocaleDateString('tr-TR')}
                        </strong>{' '}
                        · Bildiren öğrenci kampüste kendini güvende hissediyor mu:{' '}
                        <strong>
                          {signal.campusFeeling === 'yes'
                            ? 'Evet'
                            : signal.campusFeeling === 'partially'
                              ? 'Kısmen'
                              : 'Hayır'}
                        </strong>
                      </span>
                      <button
                        type="button"
                        disabled={updating}
                        onClick={() => void handleTogglePeerSignal(signal)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-bold text-[11px] hover:border-sky-300 cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {signal.reviewed ? (
                          <>
                            <Eye className="w-3.5 h-3.5" /> Geri al
                          </>
                        ) : (
                          <>
                            <CheckCheck className="w-3.5 h-3.5 text-emerald-600" /> İncelendi
                          </>
                        )}
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
