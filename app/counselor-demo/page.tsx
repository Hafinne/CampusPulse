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
} from 'lucide-react';
import {
  fetchCounselorAuth,
  fetchCounselorDesk,
  loginCounselor,
  logoutCounselor,
  patchCounselorRequest,
} from '../../lib/apiClient';
import {
  CampusAggregateMetrics,
  CounselorRequest,
  CounselorSessionInfo,
} from '../../lib/types';

export default function CounselorDemoPage() {
  const [auth, setAuth] = useState<CounselorSessionInfo | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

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
  const [metrics, setMetrics] = useState<CampusAggregateMetrics | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<CounselorRequest | null>(null);
  const [filter, setFilter] = useState<'all' | 'Pending Review' | 'Scheduled'>('all');
  const [slotInput, setSlotInput] = useState<string>('Tomorrow, 14:00 • Online / AGU PDRM');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [deskLoading, setDeskLoading] = useState<boolean>(false);
  const [updating, setUpdating] = useState<boolean>(false);

  const loadDesk = useCallback(async () => {
    setDeskLoading(true);
    try {
      const data = await fetchCounselorDesk();
      setRequests(data.requests);
      setMetrics(data.metrics);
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
  }, []);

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
    setSelectedRequest(null);
    setMetrics(null);
    setFeedbackBanner(null);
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
    } catch (err) {
      setFeedbackBanner(err instanceof Error ? err.message : 'Failed to schedule slot.');
    } finally {
      setUpdating(false);
    }
  };

  const handleMarkCompleted = async () => {
    if (!selectedRequest) return;
    setUpdating(true);
    try {
      const { request: updatedItem } = await patchCounselorRequest(selectedRequest.id, {
        status: 'Completed',
      });
      setRequests((prev) => prev.map((r) => (r.id === updatedItem.id ? updatedItem : r)));
      setSelectedRequest(updatedItem);
      setFeedbackBanner(`Marked ${updatedItem.pseudonym}'s request as Completed.`);
    } catch (err) {
      setFeedbackBanner(err instanceof Error ? err.message : 'Failed to update case.');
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
              personnel may access voluntary pseudonymous referrals.
            </p>
          </div>

          {/* Auth Mode Switch */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setLoginMode('passcode');
                setLoginError(null);
              }}
              className={`py-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                loginMode === 'passcode'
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
              className={`py-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                loginMode === 'supabase'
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

  return (
    <div className="py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-6">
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
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border ${
              auth.storageMode === 'supabase'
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

      {/* Header Banner */}
      <div className="bg-violet-50 border-2 border-violet-200 rounded-3xl p-5 sm:p-6 text-slate-900 space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <ShieldAlert className="w-5 h-5 text-violet-700 shrink-0" />
          <span className="text-xs font-black uppercase tracking-wider bg-violet-200 text-violet-950 px-2 py-0.5 rounded-md">
            Authenticated Counselor Portal • Live Backend Sync
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-black">
          University Counselor Triage &amp; Referral Desk
        </h1>
        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
          All metrics and voluntary referrals below are computed live from anonymized student
          records under salted cryptographic UUIDs. Zero student names or ID numbers are exposed.
        </p>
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

      {/* LIVE Campus Climate Aggregate Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-purple-100 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide block">
            Active Support Queue
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black text-slate-900">{requests.length}</span>
            <span className="text-xs text-violet-700 font-bold">
              {requests.filter((r) => r.status === 'Pending Review').length} pending
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            {metrics?.activeStudents ?? 0} active anonymous students
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-purple-100 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide block">
            Average Campus Energy
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black text-slate-900">
              {metrics?.averageMood !== null && metrics?.averageMood !== undefined
                ? `${metrics.averageMood} / 5.0`
                : '—'}
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            Across {metrics?.totalCheckIns ?? 0} total check-ins
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-purple-100 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide block">
            Campus Belonging Index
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
            Peer signals logged: {metrics?.peerSignalsCount ?? 0}
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-purple-100 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide block flex items-center gap-1">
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
            Open Tier 2 alerts: {metrics?.openCrisisAlerts ?? 0}
          </span>
        </div>
      </div>

      {/* Main Support Request Desk (Split View) */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        {/* Left: Queue List */}
        <div className="md:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-violet-600" />
              <span>Voluntary Requests ({filteredRequests.length})</span>
            </h3>

            {/* Filter pills */}
            <div className="flex items-center gap-1 text-[11px]">
              {(['all', 'Pending Review', 'Scheduled'] as const).map((statusKey) => (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setFilter(statusKey)}
                  className={`px-2 py-0.5 rounded-md cursor-pointer ${
                    filter === statusKey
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
              <p className="text-[11px]">
                Try triggering <strong>Test Tier 1 Rule</strong> on{' '}
                <Link href="/dashboard" className="text-violet-600 font-bold underline">
                  My Progress
                </Link>{' '}
                and sending an anonymous request!
              </p>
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
                    className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-violet-50/90 border-violet-400 ring-2 ring-violet-200 shadow-xs'
                        : 'bg-white border-slate-200 hover:border-violet-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1 gap-1 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-violet-800">
                          {req.pseudonym}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase bg-violet-600 text-white px-1.5 py-0.5 rounded-full">
                          <Sparkles className="w-2.5 h-2.5 text-yellow-300" />
                          Live
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          req.status === 'Pending Review'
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
                    <p className="text-[11px] text-slate-400 mt-0.5">{req.timeAgo}</p>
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
              <div className="flex items-start justify-between pb-3 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-slate-400 uppercase">
                      Pseudonymous Case File
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        selectedRequest.status === 'Pending Review'
                          ? 'bg-amber-100 text-amber-800'
                          : selectedRequest.status === 'Scheduled'
                          ? 'bg-sky-100 text-sky-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {selectedRequest.status}
                    </span>
                  </div>
                  <h2 className="text-lg font-black text-slate-900 mt-1">
                    {selectedRequest.topic}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Pseudonym: <strong>{selectedRequest.pseudonym}</strong> &bull; Received{' '}
                    {selectedRequest.timeAgo}
                  </p>
                </div>

                <div className="text-right">
                  <span className="text-2xl block">{selectedRequest.moodEmoji}</span>
                  <span className="text-[10px] font-bold text-slate-500">
                    Level {selectedRequest.moodLevel} Mood
                  </span>
                </div>
              </div>

              <div className="space-y-3 text-xs">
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

                {/* Interactive Counselor Scheduling Box */}
                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  <label className="block font-bold text-slate-700 flex items-center gap-1.5">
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

                  <div className="flex items-center justify-between pt-1">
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
              Select a student request from the queue to review details and assign a consultation
              slot.
            </div>
          )}
        </div>
      </div>

      {/* Security & Privacy Architecture */}
      <div className="bg-slate-900 text-slate-300 rounded-3xl p-6 text-xs space-y-3">
        <div className="flex items-center gap-2 text-white font-bold">
          <Lock className="w-4 h-4 text-violet-400" />
          <span>Active Security &amp; Privacy Architecture</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-slate-400">
          <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/60">
            <strong className="text-slate-200 block mb-1">Salted Cryptographic UUIDs</strong>
            Student recovery codes are hashed server-side via HMAC-SHA256 with a secret salt; raw
            tokens are never stored in PostgreSQL.
          </div>
          <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/60">
            <strong className="text-slate-200 block mb-1">Row Level Security &amp; RBAC</strong>
            Direct public database reads are denied by RLS; counselor access requires authenticated
            HTTP-only signed sessions.
          </div>
          <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/60">
            <strong className="text-slate-200 block mb-1">Strictly Non-Diagnostic</strong>
            No psychiatric diagnosis or algorithmic risk profiling; supports voluntary early care
            under KVKK / GDPR principles.
          </div>
        </div>
      </div>
    </div>
  );
}
