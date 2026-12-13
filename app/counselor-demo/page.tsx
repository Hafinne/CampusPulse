'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShieldAlert,
  ArrowLeft,
  Users,
  CheckCircle2,
  Calendar,
  Sparkles,
  Lock,
  Clock,
  LogOut,
  RefreshCw,
  Database,
  KeyRound,
  Mail,
  AlertCircle,
  Timer,
  BellRing,
  Activity,
  Eye,
  CheckCheck,
  Gauge,
  BarChart3,
  Download,
  FileSpreadsheet,
  FileJson,
  Star,
  MousePointerClick,
  PhoneCall,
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
  QueueCapacityMetrics,
} from '../../lib/types';

function priorityBadgeClass(tier: PriorityTier): string {
  if (tier === 'Urgent') return 'bg-rose-100 text-rose-800 border-rose-300';
  if (tier === 'High') return 'bg-amber-100 text-amber-900 border-amber-300';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

function triggerLabel(source?: CounselorRequest['triggerSource']): string {
  if (source === 'tier2_crisis') return 'Tier 2 Crisis';
  if (source === 'tier1_soft_nudge') return 'Tier 1 Soft-Nudge';
  return 'Voluntary';
}

function alertSourceLabel(source: string): string {
  if (source === 'micro_vent_keyword') return 'Micro-Vent Crisis Keyword';
  if (source === 'tier2_demo_preview') return 'Tier 2 Demo Escalation';
  return '24/7 Hotline Modal Escalation';
}

export default function CounselorDemoPage() {
  const [auth, setAuth] = useState<CounselorSessionInfo | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  // Active portal view tab
  const [activeTab, setActiveTab] = useState<'desk' | 'analytics'>('desk');

  // Login form state
  const [loginMode, setLoginMode] = useState<'passcode' | 'supabase'>('passcode');
  const [passcode, setPasscode] = useState<string>('');
  const [displayName, setDisplayName] = useState<string>('AGU PDRM Counselor');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState<boolean>(false);

  // Desk data state
  const [requests, setRequests] = useState<CounselorRequest[]>([]);
  const [crisisAlerts, setCrisisAlerts] = useState<CrisisAlert[]>([]);
  const [peerSignals, setPeerSignals] = useState<PeerSignalItem[]>([]);
  const [metrics, setMetrics] = useState<CampusAggregateMetrics | null>(null);
  const [queueCapacity, setQueueCapacity] = useState<QueueCapacityMetrics | null>(null);
  const [analytics, setAnalytics] = useState<PilotAnalyticsData | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<CounselorRequest | null>(null);
  const [filter, setFilter] = useState<'all' | 'Pending Review' | 'Scheduled'>('all');
  const [slotInput, setSlotInput] = useState<string>('Tomorrow, 14:00 • Online / AGU PDRM');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [deskLoading, setDeskLoading] = useState<boolean>(false);
  const [updating, setUpdating] = useState<boolean>(false);
  const [exportingFormat, setExportingFormat] = useState<'csv' | 'json' | null>(null);

  const loadAnalytics = useCallback(async () => {
    try {
      const res = await fetch('/api/counselor/analytics', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as PilotAnalyticsData;
        setAnalytics(data);
      }
    } catch {
      // Keep non-blocking if analytics endpoint has no records yet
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
      setQueueCapacity(data.queueCapacity);
      setSelectedRequest((prev) => {
        if (prev) {
          const match = data.requests.find((r) => r.id === prev.id);
          if (match) return match;
        }
        return data.requests[0] || null;
      });
    } catch (err) {
      setFeedbackBanner(
        err instanceof Error ? err.message : 'Unable to fetch counselor triage desk.'
      );
    } finally {
      setDeskLoading(false);
    }
  }, [loadAnalytics]);

  useEffect(() => {
    async function init() {
      try {
        const info = await fetchCounselorAuth();
        setAuth(info);
        if (info.authenticated) {
          await loadDesk();
        }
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
      const info =
        loginMode === 'passcode'
          ? await loginCounselor({ mode: 'passcode', passcode, displayName })
          : await loginCounselor({ mode: 'supabase', email, password });
      setAuth(info);
      setPasscode('');
      setPassword('');
      await loadDesk();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    await logoutCounselor();
    setAuth((prev) => ({
      authenticated: false,
      storageMode: prev?.storageMode || 'local-file',
    }));
    setRequests([]);
    setCrisisAlerts([]);
    setPeerSignals([]);
    setSelectedRequest(null);
    setMetrics(null);
    setQueueCapacity(null);
    setAnalytics(null);
    setFeedbackBanner(null);
  };

  const handleExport = async (format: 'csv' | 'json') => {
    setExportingFormat(format);
    try {
      const res = await fetch(`/api/counselor/analytics?format=${format}`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error('Export failed. Please verify counselor session.');
      }
      const blob = await res.blob();
      const dateSlug = new Date().toISOString().split('T')[0];
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `campuspulse-glb300-anonymized-report-${dateSlug}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setFeedbackBanner(
        `Anonymized ${format.toUpperCase()} pilot report downloaded (all student UUIDs & PII stripped).`
      );
    } catch (err) {
      setFeedbackBanner(err instanceof Error ? err.message : 'Failed to export report.');
    } finally {
      setExportingFormat(null);
    }
  };

  const filteredRequests =
    filter === 'all' ? requests : requests.filter((r) => r.status === filter);

  const handleAssignSlot = async () => {
    if (!selectedRequest) return;
    setUpdating(true);
    try {
      const chosenSlot = slotInput.trim() || 'Tomorrow, 14:00 • Confidential Session';
      const { request: updatedItem } = await patchCounselorRequest(selectedRequest.id, {
        status: 'Scheduled',
        scheduledSlot: chosenSlot,
      });
      setRequests((prev) => prev.map((r) => (r.id === updatedItem.id ? updatedItem : r)));
      setSelectedRequest(updatedItem);
      setFeedbackBanner(
        `Consultation scheduled for ${updatedItem.pseudonym} (${chosenSlot}). Synced live to Student Dashboard!`
      );
      void loadDesk();
    } catch (err) {
      setFeedbackBanner(err instanceof Error ? err.message : 'Failed to schedule slot.');
    } finally {
      setUpdating(false);
    }
  };

  const handleMarkCompleted = async () => {
    if (!selectedRequest) return;
    if (
      selectedRequest.contactDetail &&
      !window.confirm(
        "Completing this case permanently deletes the student's contact details. Continue?"
      )
    ) {
      return;
    }
    setUpdating(true);
    try {
      const { request: updatedItem } = await patchCounselorRequest(selectedRequest.id, {
        status: 'Completed',
      });
      setRequests((prev) => prev.map((r) => (r.id === updatedItem.id ? updatedItem : r)));
      setSelectedRequest(updatedItem);
      setFeedbackBanner(`Marked ${updatedItem.pseudonym}'s request as Completed.`);
      void loadDesk();
    } catch (err) {
      setFeedbackBanner(err instanceof Error ? err.message : 'Failed to update case.');
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdateAlert = async (alertId: string, status: CrisisAlertStatus) => {
    setUpdating(true);
    try {
      const { alert: updated } = await patchCrisisAlert(alertId, status);
      setCrisisAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setFeedbackBanner(`Tier 2 alert for ${updated.pseudonym} marked as ${updated.status}.`);
      void loadDesk();
    } catch (err) {
      setFeedbackBanner(err instanceof Error ? err.message : 'Failed to update alert.');
    } finally {
      setUpdating(false);
    }
  };

  const handleTogglePeerSignal = async (signal: PeerSignalItem) => {
    setUpdating(true);
    try {
      const { signal: updated } = await patchPeerSignal(signal.id, !signal.reviewed);
      setPeerSignals((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setFeedbackBanner(
        updated.reviewed
          ? 'Anonymous Peer Signal marked as reviewed.'
          : 'Anonymous Peer Signal reopened for review.'
      );
      void loadDesk();
    } catch (err) {
      setFeedbackBanner(err instanceof Error ? err.message : 'Failed to update peer signal.');
    } finally {
      setUpdating(false);
    }
  };

  if (authLoading) {
    return (
      <div className="py-20 text-center text-sm text-slate-500">
        Verifying counselor credentials...
      </div>
    );
  }

  // AUTHENTICATION GATE (RBAC PROTECTED)
  if (!auth?.authenticated) {
    return (
      <div className="py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-lg mx-auto space-y-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-700 hover:text-violet-900 bg-white px-3.5 py-2 rounded-xl border border-purple-100 shadow-xs transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Student View</span>
        </Link>

        <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-purple-100 shadow-xl space-y-6">
          <div className="space-y-2 text-center">
            <div className="w-12 h-12 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-black text-slate-900">
              Counselor Triage Portal
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Protected by HTTP-only signed sessions &amp; RBAC. Only authorized campus counseling
              personnel may access voluntary pseudonymous referrals, Tier 2 alerts, and Peer Signals.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setLoginMode('passcode');
                setLoginError(null);
              }}
              className={`py-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${loginMode === 'passcode'
                ? 'bg-white text-violet-800 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
                }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Access Code</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginMode('supabase');
                setLoginError(null);
              }}
              className={`py-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${loginMode === 'supabase'
                ? 'bg-white text-violet-800 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
                }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Supabase Auth</span>
            </button>
          </div>

          {loginError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4 text-xs">
            {loginMode === 'passcode' ? (
              <>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Counselor Display Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g., AGU PDRM On-Duty Counselor"
                    className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 focus:border-violet-500 focus:bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Institutional Access Code
                  </label>
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter counselor access code"
                    className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 font-mono focus:border-violet-500 focus:bg-white outline-none"
                  />
                </div>
                {auth?.storageMode === 'local-file' && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                    <strong>Dev Default Code:</strong>{' '}
                    <code className="font-mono font-bold">AGU-PDRM-2026</code> (override via{' '}
                    <code className="font-mono">COUNSELOR_ACCESS_CODE</code> in{' '}
                    <code className="font-mono">.env.local</code>)
                  </p>
                )}
              </>
            ) : (
              <>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Institutional Counselor Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="counselor@agu.edu.tr"
                    className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 focus:border-violet-500 focus:bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 focus:border-violet-500 focus:bg-white outline-none"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white font-extrabold text-sm shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-50"
            >
              {loginBusy ? 'Verifying...' : 'Sign In to Counselor Desk'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const openAlerts = crisisAlerts.filter((a) => a.status === 'Open');
  const unreviewedSignalsCount = peerSignals.filter((s) => !s.reviewed).length;
  const kpis = analytics?.kpis;

  return (
    <div className="py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-700 hover:text-violet-900 bg-white px-3.5 py-2 rounded-xl border border-purple-100 shadow-xs transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Student View</span>
          </Link>

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border ${auth.storageMode === 'supabase'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>{auth.storageMode === 'supabase' ? 'Supabase Cloud' : 'Local Server DB'}</span>
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-slate-600 bg-white px-3 py-1.5 rounded-xl border border-slate-200">
            Signed in as <strong>{auth.displayName}</strong>
          </span>

          <button
            type="button"
            onClick={() => void loadDesk()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white px-3 py-1.5 rounded-xl border border-slate-200 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${deskLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 bg-white px-3 py-1.5 rounded-xl border border-rose-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Portal View Switcher Tabs */}
      <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-white border border-purple-100 shadow-xs w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('desk')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${activeTab === 'desk'
            ? 'bg-violet-600 text-white shadow-xs'
            : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>Triage &amp; Queue Desk</span>
          {openAlerts.length > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-rose-500 text-white">
              {openAlerts.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${activeTab === 'analytics'
            ? 'bg-violet-600 text-white shadow-xs'
            : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Pilot Analytics &amp; Telemetry</span>
        </button>
      </div>

      {feedbackBanner && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between gap-2 animate-pop-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedbackBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-emerald-700 hover:text-emerald-950 text-[11px] font-bold px-2 py-0.5 rounded-md cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'analytics' ? (
        /* PILOT ANALYTICS, TELEMETRY & ANONYMIZED EXPORT TAB */
        <div className="space-y-6">
          {/* Header + Export Actions */}
          <div className="bg-gradient-to-r from-violet-50 via-purple-50 to-sky-50 border-2 border-violet-200 rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <BarChart3 className="w-5 h-5 text-violet-700 shrink-0" />
                <span className="text-xs font-black uppercase tracking-wider bg-violet-200 text-violet-950 px-2 py-0.5 rounded-md">
                  GLB 300 Proposal KPIs • Live Pilot Telemetry
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900">
                Pilot Analytics &amp; Anonymized Reporting
              </h1>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed max-w-2xl">
                Real-time evaluation of our GLB 300 targets ({analytics?.cohort || 'Pilot Cohort'}).
                All exports strip student UUIDs, cryptographic hashes, and free-text reflections.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={() => void handleExport('csv')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs shadow-sm hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>
                  {exportingFormat === 'csv' ? 'Exporting...' : 'Export Anonymized CSV'}
                </span>
              </button>

              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={() => void handleExport('json')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs shadow-sm hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                <FileJson className="w-4 h-4" />
                <span>
                  {exportingFormat === 'json' ? 'Exporting...' : 'Export Anonymized JSON'}
                </span>
              </button>
            </div>
          </div>

          {/* Primary GLB 300 Proposal KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* 1. Weekly Cohort Engagement */}
            <div className="bg-white p-5 rounded-3xl border border-purple-100 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-violet-600" />
                  <span>Weekly Engagement Rate</span>
                </span>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full ${(kpis?.weeklyEngagementRatePct ?? 0) >= (kpis?.weeklyEngagementTargetPct ?? 40)
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                    }`}
                >
                  Target ≥{kpis?.weeklyEngagementTargetPct ?? 40}%
                </span>
              </div>
              <div className="text-3xl font-black text-slate-900">
                {kpis?.weeklyEngagementRatePct ?? 0}%
              </div>
              <p className="text-xs text-slate-500">
                <strong>{kpis?.weeklyEngagedStudents ?? 0}</strong> of{' '}
                <strong>{kpis?.totalCohortStudents ?? 0}</strong> cohort students logged ≥3
                check-ins in the last 7 days.
              </p>
            </div>

            {/* 2. Average Check-In Completion Time */}
            <div className="bg-white p-5 rounded-3xl border border-purple-100 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
                  <Timer className="w-4 h-4 text-emerald-600" />
                  <span>Avg Completion Time</span>
                </span>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full ${kpis?.avgCompletionSeconds !== null &&
                    kpis?.avgCompletionSeconds !== undefined &&
                    kpis.avgCompletionSeconds < (kpis?.completionTargetSeconds ?? 15)
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                    }`}
                >
                  Target &lt;{kpis?.completionTargetSeconds ?? 15}s
                </span>
              </div>
              <div className="text-3xl font-black text-slate-900">
                {kpis?.avgCompletionSeconds !== null && kpis?.avgCompletionSeconds !== undefined
                  ? `${kpis.avgCompletionSeconds}s`
                  : '—'}
              </div>
              <p className="text-xs text-slate-500">
                <strong>{kpis?.under15sCount ?? 0}</strong> of{' '}
                <strong>{kpis?.timedCheckInsCount ?? 0}</strong> timed check-ins completed under
                15s ({kpis?.under15sPct ?? 0}%).
              </p>
            </div>

            {/* 3. Tier-1 Soft-Nudge Conversion Rate */}
            <div className="bg-white p-5 rounded-3xl border border-purple-100 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Tier-1 Conversion Rate</span>
                </span>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full ${(kpis?.tier1ConversionRatePct ?? 0) >= (kpis?.tier1ConversionTargetPct ?? 30)
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-100 text-slate-700'
                    }`}
                >
                  Target ≥{kpis?.tier1ConversionTargetPct ?? 30}%
                </span>
              </div>
              <div className="text-3xl font-black text-slate-900">
                {kpis?.tier1ConversionRatePct !== null &&
                  kpis?.tier1ConversionRatePct !== undefined
                  ? `${kpis.tier1ConversionRatePct}%`
                  : '—'}
              </div>
              <p className="text-xs text-slate-500">
                <strong>{kpis?.tier1ConvertedStudents ?? 0}</strong> of{' '}
                <strong>{kpis?.tier1EligibleStudents ?? 0}</strong> nudged students requested a
                counselor chat.
              </p>
            </div>

            {/* 4. Referral Clicks & Submissions */}
            <div className="bg-white p-5 rounded-3xl border border-purple-100 shadow-xs space-y-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
                <MousePointerClick className="w-4 h-4 text-sky-600" />
                <span>Support Referrals &amp; Clicks</span>
              </span>
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-black text-slate-900">
                  {kpis?.supportReferralSubmissions ?? 0}
                </span>
                <span className="text-xs font-bold text-sky-700">
                  submissions / {kpis?.supportReferralClicks ?? 0} CTA clicks
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Tier-1 Nudge: <strong>{kpis?.tier1ReferralSubmissions ?? 0}</strong> &bull;
                Voluntary: <strong>{kpis?.voluntaryReferralSubmissions ?? 0}</strong>
              </p>
            </div>

            {/* 5. SDG 16 Peer Signals */}
            <div className="bg-white p-5 rounded-3xl border border-purple-100 shadow-xs space-y-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-violet-600" />
                <span>SDG 16 Peer Signals</span>
              </span>
              <div className="text-3xl font-black text-slate-900">
                {kpis?.peerSignalsTotal ?? 0}
              </div>
              <p className="text-xs text-slate-500">
                <strong>{kpis?.peerSignalsReviewed ?? 0}</strong> reviewed &bull;{' '}
                <strong>{kpis?.peerSignalsUnreviewed ?? 0}</strong> awaiting outreach review
              </p>
            </div>

            {/* 6. Pilot Usability Feedback Score */}
            <div className="bg-white p-5 rounded-3xl border border-purple-100 shadow-xs space-y-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
                <Star className="w-4 h-4 text-amber-500" />
                <span>Pilot Usability Score</span>
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-900">
                  {kpis?.pilotFeedbackAvgScore !== null &&
                    kpis?.pilotFeedbackAvgScore !== undefined
                    ? `${kpis.pilotFeedbackAvgScore} / 5`
                    : '—'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Based on <strong>{kpis?.pilotFeedbackCount ?? 0}</strong> anonymous student
                usability ratings.
              </p>
            </div>
          </div>

          {/* Triage Distribution + Recent Pilot Feedback */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl p-6 border border-purple-100 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-black text-slate-900">
                  Check-In Triage Band Distribution
                </h2>
                <span className="text-[11px] font-bold text-slate-500">
                  {analytics?.checkIns.length ?? 0} total check-ins
                </span>
              </div>

              {analytics?.triageDistribution &&
                Object.keys(analytics.triageDistribution).length > 0 ? (
                <div className="space-y-3 text-xs">
                  {Object.entries(analytics.triageDistribution).map(([band, count]) => {
                    const total = analytics.checkIns.length || 1;
                    const pct = Math.round((count / total) * 100);
                    return (
                      <div key={band} className="space-y-1">
                        <div className="flex items-center justify-between font-bold text-slate-700">
                          <span>{band}</span>
                          <span>
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-violet-600 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-6 text-center">
                  No check-in distribution records yet.
                </p>
              )}
            </div>

            <div className="bg-white rounded-3xl p-6 border border-purple-100 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-black text-slate-900">
                  Recent Anonymous Pilot Feedback
                </h2>
                <Download className="w-4 h-4 text-slate-400" />
              </div>

              {analytics?.pilotFeedback && analytics.pilotFeedback.length > 0 ? (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1 text-xs">
                  {analytics.pilotFeedback.slice(0, 8).map((fb) => (
                    <div
                      key={fb.id}
                      className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-amber-600">
                          {'★'.repeat(fb.rating)}
                          {'☆'.repeat(Math.max(0, 5 - fb.rating))} ({fb.rating}/5)
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(fb.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      {fb.comment && (
                        <p className="text-slate-700 italic">&quot;{fb.comment}&quot;</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-6 text-center">
                  No anonymous pilot usability feedback submitted yet.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* EXISTING TRIAGE & QUEUE DESK VIEW */
        <>
          {/* LIVE TIER 2 CRISIS ALERT ZONE (TOP PRIORITY) */}
          {crisisAlerts.length > 0 && (
            <div
              className={`rounded-3xl p-5 sm:p-6 border-2 space-y-3 ${openAlerts.length > 0
                ? 'bg-rose-50 border-rose-400 shadow-md'
                : 'bg-white border-slate-200'
                }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <div
                    className={`p-2 rounded-xl ${openAlerts.length > 0
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'bg-slate-100 text-slate-600'
                      }`}
                  >
                    <BellRing className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-black text-slate-900">
                      Tier 2 Acute Crisis Escalation Alerts ({openAlerts.length} Open)
                    </h2>
                    <p className="text-[11px] text-slate-600">
                      Pseudonymous emergency alerts triggered by acute distress keywords or 24/7
                      hotline escalation.
                    </p>
                  </div>
                </div>

                {openAlerts.length > 0 && (
                  <span className="text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-rose-600 text-white">
                    Immediate Review Required
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {crisisAlerts.slice(0, 6).map((alert) => (
                  <div
                    key={alert.id}
                    className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${alert.status === 'Open'
                      ? 'bg-white border-rose-300'
                      : alert.status === 'Acknowledged'
                        ? 'bg-amber-50/60 border-amber-200'
                        : 'bg-slate-50 border-slate-200 opacity-75'
                      }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-black text-rose-700">{alert.pseudonym}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${alert.status === 'Open'
                            ? 'bg-rose-100 text-rose-800'
                            : alert.status === 'Acknowledged'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-emerald-100 text-emerald-800'
                            }`}
                        >
                          {alert.status}
                        </span>
                        <span className="text-slate-500 text-[11px]">
                          - {alertSourceLabel(alert.source)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">Triggered {alert.timeAgo}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {alert.status === 'Open' && (
                        <button
                          type="button"
                          disabled={updating}
                          onClick={() => void handleUpdateAlert(alert.id, 'Acknowledged')}
                          className="px-3 py-1.5 rounded-xl bg-amber-500 text-white font-bold text-[11px] hover:bg-amber-600 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Acknowledge
                        </button>
                      )}
                      {alert.status !== 'Resolved' && (
                        <button
                          type="button"
                          disabled={updating}
                          onClick={() => void handleUpdateAlert(alert.id, 'Resolved')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold text-[11px] hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Mark Resolved
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Compact Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900">
                Counselor Triage Desk
              </h1>
              <p className="text-xs text-slate-500">
                Priority-sorted voluntary referrals, Tier 2 alerts &amp; SDG 16 Peer Signals.
              </p>
            </div>
          </div>

          {/* LIVE Campus Climate + IE Queue Capacity Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white p-4 rounded-2xl border border-purple-100 shadow-xs space-y-1.5">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5 text-violet-600" />
                <span>Counseling Capacity</span>
              </span>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-black text-slate-900">
                  {queueCapacity?.utilizationPct ?? 0}%
                </span>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full ${queueCapacity?.capacityStatus === 'High Demand'
                    ? 'bg-rose-100 text-rose-800'
                    : queueCapacity?.capacityStatus === 'Moderate Load'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                    }`}
                >
                  {queueCapacity?.capacityStatus ?? 'Optimal'}
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${queueCapacity?.capacityStatus === 'High Demand'
                    ? 'bg-rose-500'
                    : queueCapacity?.capacityStatus === 'Moderate Load'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                    }`}
                  style={{ width: `${queueCapacity?.utilizationPct ?? 0}%` }}
                />
              </div>
              <span className="text-[11px] text-slate-500 block">
                Est. wait: <strong>{queueCapacity?.estimatedWaitLabel ?? 'Immediate'}</strong>
              </span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-purple-100 shadow-xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-violet-600" />
                <span>Avg Energy &amp; Triage</span>
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-black text-slate-900">
                  {metrics?.averageMood !== null && metrics?.averageMood !== undefined
                    ? `${metrics.averageMood} / 5`
                    : '—'}
                </span>
                {metrics?.averageTriageScore !== null && metrics?.averageTriageScore !== undefined && (
                  <span className="text-xs text-violet-700 font-bold">
                    Idx {metrics.averageTriageScore}/100
                  </span>
                )}
              </div>
              <span className="text-[11px] text-slate-400">
                {metrics?.totalCheckIns ?? 0} check-ins • {metrics?.activeStudents ?? 0} students
              </span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-purple-100 shadow-xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide block">
                Campus Belonging (SDG 16)
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-black text-slate-900">
                  {metrics?.belongingPct !== null && metrics?.belongingPct !== undefined
                    ? `${metrics.belongingPct}%`
                    : '—'}
                </span>
                <span className="text-xs text-sky-600 font-bold">Felt safe</span>
              </div>
              <span className="text-[11px] text-slate-400">
                Peer Signals: <strong>{metrics?.peerSignalsCount ?? 0}</strong> ({unreviewedSignalsCount}{' '}
                unreviewed)
              </span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-purple-100 shadow-xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                <Timer className="w-3.5 h-3.5 text-emerald-600" />
                <span>Avg Check-in Time</span>
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-black text-slate-900">
                  {metrics?.avgCompletionSeconds !== null &&
                    metrics?.avgCompletionSeconds !== undefined
                    ? `${metrics.avgCompletionSeconds}s`
                    : '—'}
                </span>
                <span className="text-xs text-emerald-700 font-bold">Target &lt;15s</span>
              </div>
              <span className="text-[11px] text-slate-400">
                Queue: {queueCapacity?.pendingCount ?? 0} pending • {queueCapacity?.scheduledCount ?? 0}{' '}
                scheduled
              </span>
            </div>
          </div>

          {/* Main Support Request Desk (Priority-Sorted Split View) */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
            {/* Left: Priority-Sorted Queue List */}
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-violet-600" />
                  <span>Priority Queue ({filteredRequests.length})</span>
                </h3>

                <div className="flex items-center gap-1 text-[11px]">
                  {(['all', 'Pending Review', 'Scheduled'] as const).map((statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setFilter(statusKey)}
                      className={`px-2 py-0.5 rounded-md cursor-pointer ${filter === statusKey
                        ? 'bg-violet-600 text-white font-bold'
                        : 'text-slate-500 hover:bg-slate-100'
                        }`}
                    >
                      {statusKey === 'all'
                        ? 'All'
                        : statusKey === 'Pending Review'
                          ? 'Pending'
                          : 'Scheduled'}
                    </button>
                  ))}
                </div>
              </div>

              {filteredRequests.length === 0 ? (
                <div className="bg-white rounded-2xl p-6 border border-slate-200 text-center text-xs text-slate-400 space-y-2">
                  <p>No student consultation requests in this queue yet.</p>
                  {TEST_TOOLS_ENABLED && (
                    <p className="text-[11px]">
                      Try triggering <strong>Test Tier 1 Rule</strong> on{' '}
                      <Link href="/dashboard" className="text-violet-600 font-bold underline">
                        My Progress
                      </Link>{' '}
                      and sending an anonymous request!
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredRequests.map((req) => {
                    const isSelected = selectedRequest?.id === req.id;
                    return (
                      <button
                        key={req.id}
                        type="button"
                        onClick={() => {
                          setSelectedRequest(req);
                          setFeedbackBanner(null);
                        }}
                        className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${isSelected
                          ? 'bg-violet-50/90 border-violet-400 ring-2 ring-violet-200 shadow-xs'
                          : 'bg-white border-slate-200 hover:border-violet-200'
                          }`}
                      >
                        <div className="flex items-center justify-between mb-1.5 gap-1 flex-wrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[11px] font-bold text-violet-800">
                              {req.pseudonym}
                            </span>
                            <span
                              className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full border ${priorityBadgeClass(
                                req.priorityTier
                              )}`}
                            >
                              {req.priorityTier} • P:{req.priorityScore}
                            </span>
                            {req.contactConsent && req.contactDetail && (
                              <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full border bg-emerald-50 text-emerald-800 border-emerald-200">
                                <PhoneCall className="w-2.5 h-2.5" />
                                Contact shared
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${req.status === 'Pending Review'
                              ? 'bg-amber-100 text-amber-800'
                              : req.status === 'Scheduled'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-emerald-100 text-emerald-800'
                              }`}
                          >
                            {req.status}
                          </span>
                        </div>

                        <p className="text-xs font-bold text-slate-800 truncate">{req.topic}</p>
                        <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                          <span>{triggerLabel(req.triggerSource)}</span>
                          <span>{req.timeAgo}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: Selected Request Detail */}
            <div className="md:col-span-3">
              {selectedRequest ? (
                <div className="bg-white rounded-3xl p-6 border border-purple-100 shadow-xs space-y-4">
                  <div className="flex items-start justify-between pb-3 border-b border-slate-100 gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${priorityBadgeClass(
                            selectedRequest.priorityTier
                          )}`}
                        >
                          {selectedRequest.priorityTier} Priority ({selectedRequest.priorityScore}/100)
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-800">
                          {triggerLabel(selectedRequest.triggerSource)}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${selectedRequest.status === 'Pending Review'
                            ? 'bg-amber-100 text-amber-800'
                            : selectedRequest.status === 'Scheduled'
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-emerald-100 text-emerald-800'
                            }`}
                        >
                          {selectedRequest.status}
                        </span>
                      </div>
                      <h2 className="text-lg font-black text-slate-900 mt-1.5">
                        {selectedRequest.topic}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Pseudonym: <strong>{selectedRequest.pseudonym}</strong> &bull; Received{' '}
                        {selectedRequest.timeAgo}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-2xl block">{selectedRequest.moodEmoji}</span>
                      <span className="text-[10px] font-bold text-slate-500">
                        Level {selectedRequest.moodLevel} Mood
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3 text-xs">
                    {selectedRequest.contactConsent && selectedRequest.contactDetail ? (
                      <div className="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 space-y-1.5">
                        <span className="flex items-center gap-1.5 font-black uppercase text-[10px] tracking-wide text-emerald-800">
                          <PhoneCall className="w-3.5 h-3.5" />
                          Student agreed to be contacted
                        </span>
                        <p className="text-sm font-black">{selectedRequest.contactName}</p>
                        <a
                          href={contactHref(selectedRequest.contactDetail)}
                          className="inline-block font-mono font-bold text-emerald-800 underline underline-offset-2 break-all"
                        >
                          {selectedRequest.contactDetail}
                        </a>
                        <p className="text-[11px] text-emerald-800/80">
                          Deleted automatically when this case is marked Completed.
                        </p>
                      </div>
                    ) : selectedRequest.contactConsent ? (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Contact details were shared and have been deleted after completion.</span>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>
                          Anonymous request: the student did not share contact details. Reply by
                          assigning a time slot; they will see it on their dashboard.
                        </span>
                      </div>
                    )}

                    <div>
                      <span className="font-bold text-slate-700 block mb-1">
                        Student Consultation Preference:
                      </span>
                      <p className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800">
                        {selectedRequest.preference}
                      </p>
                    </div>

                    <div>
                      <span className="font-bold text-slate-700 block mb-1">Student Brief Note:</span>
                      <p className="p-3 rounded-xl bg-violet-50/50 border border-violet-100 text-slate-700 italic leading-relaxed">
                        &quot;{selectedRequest.studentNote}&quot;
                      </p>
                    </div>

                    {selectedRequest.scheduledSlot && (
                      <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-sky-600 shrink-0" />
                        <span>
                          <strong>Assigned Appointment Slot:</strong> {selectedRequest.scheduledSlot}
                        </span>
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-100 space-y-2.5">
                      <label className="font-bold text-slate-700 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-violet-600" />
                        <span>Propose / Update Consultation Time Slot:</span>
                      </label>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input
                          type="text"
                          value={slotInput}
                          onChange={(e) => setSlotInput(e.target.value)}
                          placeholder="e.g., Tomorrow, 14:00 • Online / AGU PDRM"
                          className="flex-1 p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs focus:border-violet-500 focus:bg-white outline-none"
                        />
                        <button
                          type="button"
                          disabled={updating}
                          onClick={handleAssignSlot}
                          className="px-4 py-2.5 rounded-xl bg-violet-600 text-white font-bold text-xs shadow-xs hover:bg-violet-700 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          {updating ? 'Saving...' : 'Assign Consultation Time'}
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-1 flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={updating}
                          onClick={handleMarkCompleted}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-800 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Mark Case as Completed</span>
                        </button>

                        <Link
                          href="/dashboard"
                          className="text-[11px] font-bold text-violet-700 hover:underline"
                        >
                          Check status on Student Dashboard →
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-3xl p-8 border border-purple-100 text-center text-xs text-slate-400">
                  Select a student request from the priority queue to review details and assign a
                  consultation slot.
                </div>
              )}
            </div>
          </div>

          {/* SDG 16 ANONYMOUS PEER SIGNALS DESK */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-sky-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-sky-100 text-sky-700">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    SDG 16 Anonymous Peer Signals ({peerSignals.length})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Name-free indicators when a student observes an isolated or distressed peer on
                    campus. Used for supportive community outreach — never disciplinary surveillance.
                  </p>
                </div>
              </div>

              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200 self-start sm:self-center">
                {unreviewedSignalsCount} Unreviewed
              </span>
            </div>

            {peerSignals.length === 0 ? (
              <p className="text-center py-6 text-xs text-slate-400">
                No anonymous Peer Signals recorded yet. When a student selects &quot;Yes, I noticed
                someone&quot; on Step 3 of Check-in, an anonymized signal appears here.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {peerSignals.slice(0, 9).map((signal) => (
                  <div
                    key={signal.id}
                    className={`p-3.5 rounded-2xl border flex flex-col justify-between gap-2.5 ${signal.reviewed
                      ? 'bg-slate-50 border-slate-200 opacity-75'
                      : 'bg-sky-50/50 border-sky-200'
                      }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-800">{signal.signalDate}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${signal.reviewed
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-sky-100 text-sky-800'
                            }`}
                        >
                          {signal.reviewed ? 'Reviewed' : 'New Signal'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        Reporter campus climate:{' '}
                        <strong className="capitalize">{signal.campusFeeling}</strong>
                      </p>
                      <p className="text-[10px] text-slate-400">Logged {signal.timeAgo} • Zero PII</p>
                    </div>

                    <button
                      type="button"
                      disabled={updating}
                      onClick={() => void handleTogglePeerSignal(signal)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-[11px] hover:border-sky-300 hover:text-sky-800 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {signal.reviewed ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Reopen Signal</span>
                        </>
                      ) : (
                        <>
                          <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Mark Reviewed</span>
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Compact Security Footnote */}
      <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400 pt-2">
        <Lock className="w-3.5 h-3.5 text-violet-500" />
        <span>
          Salted UUIDs • Supabase RLS • Weighted 60/25/15 Triage • Non-Diagnostic (KVKK / GDPR)
        </span>
      </div>
    </div>
  );
}