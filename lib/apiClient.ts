import {
  BaselineDemographics,
  CampusAggregateMetrics,
  CampusFeeling,
  CheckInEntry,
  CounselorRequest,
  CounselorSessionInfo,
  CrisisAlert,
  CrisisAlertStatus,
  MoodLevel,
  PeerObservation,
  PeerSignalItem,
  PilotAnalyticsData,
  PilotFeedbackEntry,
  QueueCapacityMetrics,
  RequestStatus,
  StorageMode,
  StudentSessionInfo,
  Tier1Evaluation,
  TriggerSource,
} from './types';
import type { ContactConsentInput } from './contact';
import { localizeError } from './i18n';

const RECOVERY_CODE_STORAGE_KEY = 'campuspulse_recovery_code_v1';

/** Fired when the server says this identity has not finished the welcome step. */
export const CONSENT_REQUIRED_EVENT = 'campuspulse:consent-required';

export function getCachedRecoveryCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(RECOVERY_CODE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setCachedRecoveryCode(code: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (code) {
      localStorage.setItem(RECOVERY_CODE_STORAGE_KEY, code);
    } else {
      localStorage.removeItem(RECOVERY_CODE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function captureRecoveryCode(session?: StudentSessionInfo): void {
  if (session?.recoveryCode) {
    setCachedRecoveryCode(session.recoveryCode);
  }
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const { error, code } = data as { error?: string; code?: string };
    if (res.status === 403 && code === 'consent_required' && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(CONSENT_REQUIRED_EVENT));
    }
    throw new Error(localizeError(error || `Request failed (${res.status})`));
  }
  return data as T;
}

// -----------------------------------------------------------------------------
// Student Anonymous Session & Recovery Code
// -----------------------------------------------------------------------------
export async function fetchAnonymousSession(): Promise<StudentSessionInfo> {
  const res = await fetch('/api/auth/anonymous', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  const data = await parseJson<{ session: StudentSessionInfo }>(res);
  captureRecoveryCode(data.session);
  return data.session;
}

export async function restoreAnonymousSession(
  recoveryCode: string
): Promise<{ session: StudentSessionInfo; existedBefore: boolean }> {
  const res = await fetch('/api/auth/anonymous', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'restore', recoveryCode }),
  });
  const data = await parseJson<{
    session: StudentSessionInfo;
    existedBefore: boolean;
  }>(res);
  captureRecoveryCode(data.session);
  return data;
}

export async function rotateAnonymousSession(): Promise<StudentSessionInfo> {
  const res = await fetch('/api/auth/anonymous', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'rotate' }),
  });
  const data = await parseJson<{ session: StudentSessionInfo }>(res);
  captureRecoveryCode(data.session);
  return data.session;
}

// -----------------------------------------------------------------------------
// Check-Ins
// -----------------------------------------------------------------------------
export async function fetchCheckIns(): Promise<{
  entries: CheckInEntry[];
  session: StudentSessionInfo;
  tier1: Tier1Evaluation;
}> {
  const res = await fetch('/api/check-ins', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  const data = await parseJson<{
    entries: CheckInEntry[];
    session: StudentSessionInfo;
    tier1: Tier1Evaluation;
  }>(res);
  captureRecoveryCode(data.session);
  return data;
}

export async function submitCheckIn(input: {
  mood: MoodLevel;
  campusFeeling: CampusFeeling;
  peerObservation: PeerObservation;
  reflection?: string;
  completionSeconds?: number;
  duration_seconds?: number;
  duration_ms?: number;
}): Promise<{
  entry: CheckInEntry;
  session: StudentSessionInfo;
  tier1: Tier1Evaluation;
}> {
  const durationSeconds = input.duration_seconds ?? input.completionSeconds;
  const res = await fetch('/api/check-ins', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...input,
      duration_seconds: durationSeconds,
      completionSeconds: durationSeconds,
    }),
  });
  const data = await parseJson<{
    entry: CheckInEntry;
    session: StudentSessionInfo;
    tier1: Tier1Evaluation;
  }>(res);
  captureRecoveryCode(data.session);
  return data;
}

export async function submitPilotFeedback(input: {
  rating: number;
  comment?: string;
  source?: 'check-in' | 'dashboard';
}): Promise<{ feedback: PilotFeedbackEntry; session: StudentSessionInfo }> {
  const res = await fetch('/api/feedback', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{
    feedback: PilotFeedbackEntry;
    session: StudentSessionInfo;
  }>(res);
  captureRecoveryCode(data.session);
  return data;
}

export async function trackSupportEvent(
  eventType: 'support_referral_clicked' | 'support_resource_clicked',
  source = 'dashboard'
): Promise<void> {
  try {
    await fetch('/api/telemetry', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventType, source }),
    });
  } catch {
    // Non-blocking telemetry
  }
}

export async function removeCheckIn(id: string): Promise<void> {
  const res = await fetch(`/api/check-ins/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  await parseJson<{ deleted: boolean }>(res);
}

export async function clearCheckIns(): Promise<void> {
  const res = await fetch('/api/check-ins', {
    method: 'DELETE',
    credentials: 'include',
  });
  await parseJson<{ cleared: boolean }>(res);
}

export async function simulateTier1CheckIns(): Promise<{
  entries: CheckInEntry[];
  session: StudentSessionInfo;
  tier1: Tier1Evaluation;
}> {
  const res = await fetch('/api/check-ins/simulate-tier1', {
    method: 'POST',
    credentials: 'include',
  });
  const data = await parseJson<{
    entries: CheckInEntry[];
    session: StudentSessionInfo;
    tier1: Tier1Evaluation;
  }>(res);
  captureRecoveryCode(data.session);
  return data;
}

// -----------------------------------------------------------------------------
// Tier 2 Crisis Escalation (Student Side -> On-Duty Counselor Alert)
// -----------------------------------------------------------------------------
export async function dispatchCrisisAlert(input?: {
  source?: string;
  alsoRequestCallback?: boolean;
  preference?: string;
} & ContactConsentInput): Promise<{
  alert: CrisisAlert;
  deduplicated: boolean;
  callbackRequest: CounselorRequest | null;
  session: StudentSessionInfo;
  contactError: string | null;
}> {
  const res = await fetch('/api/crisis-alerts', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input || {}),
  });
  const data = await parseJson<{
    alert: CrisisAlert;
    deduplicated: boolean;
    callbackRequest: CounselorRequest | null;
    session: StudentSessionInfo;
    contactError: string | null;
  }>(res);
  captureRecoveryCode(data.session);
  return data;
}

// -----------------------------------------------------------------------------
// Student Counselor Requests
// -----------------------------------------------------------------------------
export async function fetchMyCounselorRequests(): Promise<{
  requests: CounselorRequest[];
  session: StudentSessionInfo;
}> {
  const res = await fetch('/api/counselor-requests', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  const data = await parseJson<{
    requests: CounselorRequest[];
    session: StudentSessionInfo;
  }>(res);
  captureRecoveryCode(data.session);
  return data;
}

export async function submitCounselorRequest(input: {
  topic: string;
  preference: string;
  studentNote: string;
  moodLevel: MoodLevel;
  triggerSource?: TriggerSource;
} & ContactConsentInput): Promise<{ request: CounselorRequest; session: StudentSessionInfo }> {
  const res = await fetch('/api/counselor-requests', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{
    request: CounselorRequest;
    session: StudentSessionInfo;
  }>(res);
  captureRecoveryCode(data.session);
  return data;
}

// -----------------------------------------------------------------------------
// Counselor Auth & Triage Desk
// -----------------------------------------------------------------------------
export async function fetchCounselorAuth(): Promise<CounselorSessionInfo> {
  const res = await fetch('/api/counselor/auth', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  return parseJson<CounselorSessionInfo>(res);
}

export async function loginCounselor(
  payload:
    | { mode: 'passcode'; passcode: string; displayName?: string }
    | { mode: 'supabase'; email: string; password: string }
): Promise<CounselorSessionInfo> {
  const res = await fetch('/api/counselor/auth', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson<CounselorSessionInfo>(res);
}

export async function logoutCounselor(): Promise<void> {
  await fetch('/api/counselor/auth', {
    method: 'DELETE',
    credentials: 'include',
  });
}

export async function fetchCounselorDesk(): Promise<{
  requests: CounselorRequest[];
  crisisAlerts: CrisisAlert[];
  peerSignals: PeerSignalItem[];
  metrics: CampusAggregateMetrics;
  queueCapacity: QueueCapacityMetrics;
  storageMode: StorageMode;
  counselor: { displayName: string; authMode: 'supabase' | 'passcode' };
}> {
  const res = await fetch('/api/counselor/requests', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  return parseJson(res);
}

export async function patchCounselorRequest(
  id: string,
  input: { status: RequestStatus; scheduledSlot?: string }
): Promise<{ request: CounselorRequest }> {
  const res = await fetch(`/api/counselor/requests/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJson<{ request: CounselorRequest }>(res);
}

export async function patchCrisisAlert(
  id: string,
  status: CrisisAlertStatus
): Promise<{ alert: CrisisAlert }> {
  const res = await fetch(`/api/counselor/crisis-alerts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  return parseJson<{ alert: CrisisAlert }>(res);
}

export async function patchPeerSignal(
  id: string,
  reviewed: boolean
): Promise<{ signal: PeerSignalItem }> {
  const res = await fetch(`/api/counselor/peer-signals/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reviewed }),
  });
  return parseJson<{ signal: PeerSignalItem }>(res);
}

export async function fetchCounselorAnalytics(): Promise<PilotAnalyticsData> {
  const res = await fetch('/api/counselor/analytics', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  return parseJson<PilotAnalyticsData>(res);
}

// -----------------------------------------------------------------------------
// One-Time Privacy Consent & Optional Anonymous Baseline Demographics
// -----------------------------------------------------------------------------
export async function fetchOnboardingStatus(): Promise<{
  consentAccepted: boolean;
  pilotCodeRequired: boolean;
  session: StudentSessionInfo;
}> {
  const res = await fetch('/api/onboarding', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  const data = await parseJson<{
    consentAccepted: boolean;
    pilotCodeRequired: boolean;
    session: StudentSessionInfo;
  }>(res);
  captureRecoveryCode(data.session);
  return data;
}

export async function submitOnboarding(input: {
  consentAccepted: boolean;
  baseline?: BaselineDemographics;
  pilotCode?: string;
}): Promise<{ ok: boolean; session: StudentSessionInfo }> {
  const res = await fetch('/api/onboarding', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ ok: boolean; session: StudentSessionInfo }>(res);
  captureRecoveryCode(data.session);
  return data;
}
