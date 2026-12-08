import type {
  CampusFeeling,
  CheckInEntry,
  CounselorRequest,
  MoodLevel,
  PeerObservation,
  PriorityTier,
  QueueCapacityMetrics,
  Tier1Evaluation,
  TriageBand,
  TriggerSource,
} from './types';

/**
 * CampusPulse Weighted Triage & Queue Prioritization Engine
 *
 * Interdisciplinary framework:
 * - Psychology Lead: Non-stigmatizing 3+1 thresholds & two-tier support protocol.
 * - Industrial Engineering Lead: Weighted scoring rules (0-100) + priority queue
 *   with waiting-time aging and counseling capacity modeling.
 *
 * Strictly non-diagnostic: these scores prioritize voluntary campus support queues
 * and never assign psychiatric labels or risk profiles.
 */

export const TIER1_CONSECUTIVE_DAYS_THRESHOLD = 4;
export const TIER1_DAILY_SCORE_THRESHOLD = 50;
export const DEFAULT_DAILY_COUNSELOR_SLOTS = 6; // 1 on-duty counselor x 6 x 45-min slots/day

const MOOD_WEIGHT_POINTS: Record<MoodLevel, number> = {
  1: 60, // Very Low (60% max weight)
  2: 42, // Low
  3: 18, // Okay
  4: 6, // Good
  5: 0, // Amazing
};

const CLIMATE_WEIGHT_POINTS: Record<CampusFeeling, number> = {
  no: 25, // Felt unsafe / excluded (25% max weight)
  partially: 12,
  yes: 0,
};

const PEER_SIGNAL_WEIGHT_POINTS: Record<PeerObservation, number> = {
  yes: 15, // Noticed isolated/distressed peer (15% max weight)
  'prefer-not-to-say': 3,
  no: 0,
};

export interface TriageScoreResult {
  score: number;
  band: TriageBand;
  breakdown: {
    moodPoints: number;
    climatePoints: number;
    peerPoints: number;
    acuteOverride: boolean;
  };
}

/**
 * Computes a transparent 0-100 weighted triage score for a single 3+1 check-in:
 *   60% Mood Baseline + 25% Campus Climate & Safety + 15% Peer Isolation Signal.
 * Explicit Tier 2 crisis wording elevates the score to at least 95.
 */
export function computeCheckInTriageScore(input: {
  mood: MoodLevel;
  campusFeeling: CampusFeeling;
  peerObservation: PeerObservation;
  crisisTriggered?: boolean;
}): TriageScoreResult {
  const moodPoints = MOOD_WEIGHT_POINTS[input.mood] ?? 18;
  const climatePoints = CLIMATE_WEIGHT_POINTS[input.campusFeeling] ?? 0;
  const peerPoints = PEER_SIGNAL_WEIGHT_POINTS[input.peerObservation] ?? 0;
  const acuteOverride = Boolean(input.crisisTriggered);

  const rawScore = moodPoints + climatePoints + peerPoints;
  const score = Math.min(100, acuteOverride ? Math.max(95, rawScore) : rawScore);

  let band: TriageBand = 'Routine';
  if (acuteOverride || score >= 85) {
    band = 'Tier 2 Acute';
  } else if (score >= TIER1_DAILY_SCORE_THRESHOLD) {
    band = 'Tier 1 Elevated';
  } else if (score >= 30) {
    band = 'Watch';
  }

  return {
    score,
    band,
    breakdown: {
      moodPoints,
      climatePoints,
      peerPoints,
      acuteOverride,
    },
  };
}

function parseUtcDateDayIndex(dateStr: string): number | null {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const ms = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.floor(ms / 86_400_000);
}

/**
 * Real Tier 1 Evaluator (4 Consecutive Calendar Days):
 * Groups check-ins by calendar date (YYYY-MM-DD) so multiple submissions on the
 * same day cannot artificially inflate the streak.
 *
 * A calendar day counts as an elevated low-mood day when:
 *   - that day's latest mood <= 2, OR
 *   - that day's weighted triage score >= 50.
 */
export function evaluateTier1Status(entries: CheckInEntry[]): Tier1Evaluation {
  if (!entries || entries.length === 0) {
    return {
      triggered: false,
      consecutiveLowDays: 0,
      thresholdDays: TIER1_CONSECUTIVE_DAYS_THRESHOLD,
      averageTriageScore: 0,
      latestStreakDates: [],
      reason: 'No check-ins recorded yet.',
    };
  }

  // Group entries by date; entries are newest-first, so first seen per date is latest
  const byDate = new Map<
    string,
    { date: string; dayIndex: number; mood: MoodLevel; score: number; isLowDay: boolean }
  >();

  for (const entry of entries) {
    const dayIndex = parseUtcDateDayIndex(entry.date);
    if (dayIndex === null) continue;

    const score =
      typeof entry.triageScore === 'number' && Number.isFinite(entry.triageScore)
        ? entry.triageScore
        : computeCheckInTriageScore({
            mood: entry.mood,
            campusFeeling: entry.campusFeeling,
            peerObservation: entry.peerObservation,
            crisisTriggered: entry.crisisTriggered,
          }).score;

    const existing = byDate.get(entry.date);
    if (!existing) {
      byDate.set(entry.date, {
        date: entry.date,
        dayIndex,
        mood: entry.mood,
        score,
        isLowDay: entry.mood <= 2 || score >= TIER1_DAILY_SCORE_THRESHOLD,
      });
    } else {
      // Keep the highest distress score recorded on that same day while preserving latest mood
      const peakScore = Math.max(existing.score, score);
      existing.score = peakScore;
      existing.isLowDay = existing.mood <= 2 || peakScore >= TIER1_DAILY_SCORE_THRESHOLD;
    }
  }

  // Sort unique calendar days descending (most recent day first)
  const sortedDays = Array.from(byDate.values()).sort((a, b) => b.dayIndex - a.dayIndex);
  if (sortedDays.length === 0) {
    return {
      triggered: false,
      consecutiveLowDays: 0,
      thresholdDays: TIER1_CONSECUTIVE_DAYS_THRESHOLD,
      averageTriageScore: 0,
      latestStreakDates: [],
      reason: 'No valid dated entries found.',
    };
  }

  const streakDays: typeof sortedDays = [];
  for (let i = 0; i < sortedDays.length; i++) {
    const current = sortedDays[i];
    if (!current.isLowDay) break;
    if (i > 0) {
      const prev = sortedDays[i - 1];
      // Must be strictly consecutive calendar days (difference of exactly 1 day)
      if (prev.dayIndex - current.dayIndex !== 1) break;
    }
    streakDays.push(current);
  }

  const consecutiveLowDays = streakDays.length;
  const triggered = consecutiveLowDays >= TIER1_CONSECUTIVE_DAYS_THRESHOLD;
  const recentWindow = streakDays.length > 0 ? streakDays : sortedDays.slice(0, 4);
  const averageTriageScore = Number(
    (recentWindow.reduce((sum, d) => sum + d.score, 0) / recentWindow.length).toFixed(1)
  );

  let reason = 'Your recent daily well-being pattern is within the routine baseline.';
  if (triggered) {
    reason = `${consecutiveLowDays} consecutive calendar days with low mood or elevated distress index (avg ${averageTriageScore}/100). Voluntary counselor soft-nudge activated.`;
  } else if (consecutiveLowDays > 0) {
    reason = `${consecutiveLowDays} of ${TIER1_CONSECUTIVE_DAYS_THRESHOLD} consecutive low-mood days observed. Keep checking in daily.`;
  }

  return {
    triggered,
    consecutiveLowDays,
    thresholdDays: TIER1_CONSECUTIVE_DAYS_THRESHOLD,
    averageTriageScore,
    latestStreakDates: streakDays.map((d) => d.date),
    reason,
  };
}

/**
 * Industrial Engineering Priority Queue Scoring (0-100):
 * Orders pending counselor consultations by urgency + waiting-time aging so
 * acute Tier 2 & high-distress Tier 1 students receive timely attention without
 * starving standard requests.
 */
export function computeRequestPriorityScore(input: {
  triggerSource?: TriggerSource;
  moodLevel: MoodLevel;
  createdAt?: string;
  status?: 'Pending Review' | 'Scheduled' | 'Completed';
}): { score: number; tier: PriorityTier } {
  const sourceBase: Record<TriggerSource, number> = {
    tier2_crisis: 58,
    tier1_soft_nudge: 34,
    voluntary: 18,
  };
  const base = sourceBase[input.triggerSource || 'tier1_soft_nudge'] ?? 30;
  const moodBoost = (6 - input.moodLevel) * 7; // Level 1 -> +35, Level 2 -> +28

  // Waiting-time aging (+1.5 pts/hr, capped at +15) for pending requests
  let agingBonus = 0;
  if (input.createdAt && (!input.status || input.status === 'Pending Review')) {
    const waitingHours = Math.max(
      0,
      (Date.now() - new Date(input.createdAt).getTime()) / 3_600_000
    );
    agingBonus = Math.min(15, Number((waitingHours * 1.5).toFixed(1)));
  }

  const score = Math.min(100, Math.round(base + moodBoost + agingBonus));
  const tier: PriorityTier = score >= 75 ? 'Urgent' : score >= 55 ? 'High' : 'Standard';
  return { score, tier };
}

/**
 * Models university counseling unit capacity & estimated wait times
 * (M/M/1-inspired deterministic queue utilization snapshot for pilot planning).
 */
export function computeQueueCapacityMetrics(input: {
  requests: CounselorRequest[];
  openCrisisCount: number;
  unreviewedPeerSignals: number;
  dailySlotCapacity?: number;
}): QueueCapacityMetrics {
  const dailySlotCapacity = input.dailySlotCapacity || DEFAULT_DAILY_COUNSELOR_SLOTS;
  const pendingCount = input.requests.filter((r) => r.status === 'Pending Review').length;
  const scheduledCount = input.requests.filter((r) => r.status === 'Scheduled').length;
  const completedCount = input.requests.filter((r) => r.status === 'Completed').length;

  // Active demand includes pending requests + open Tier 2 crisis escalations (weighted 1.5x)
  const effectiveLoad = pendingCount + input.openCrisisCount * 1.5;
  const utilizationPct = Math.min(
    100,
    Math.round(((effectiveLoad + scheduledCount * 0.5) / dailySlotCapacity) * 100)
  );

  // Average session + intake triage time ~1.25 hours/slot (8h workday / 6 slots)
  const estimatedWaitHours =
    effectiveLoad === 0 ? 0 : Number(((effectiveLoad / dailySlotCapacity) * 8).toFixed(1));

  let estimatedWaitLabel = 'Immediate availability';
  if (input.openCrisisCount > 0) {
    estimatedWaitLabel = 'Priority crisis triage active (< 1h target)';
  } else if (estimatedWaitHours > 0 && estimatedWaitHours <= 4) {
    estimatedWaitLabel = `~${Math.max(1, Math.round(estimatedWaitHours))}h (Same day)`;
  } else if (estimatedWaitHours > 4 && estimatedWaitHours <= 12) {
    estimatedWaitLabel = '~1 business day';
  } else if (estimatedWaitHours > 12) {
    estimatedWaitLabel = `~${Math.ceil(estimatedWaitHours / 8)} business days (Add capacity)`;
  }

  let capacityStatus: QueueCapacityMetrics['capacityStatus'] = 'Optimal';
  if (utilizationPct >= 85 || input.openCrisisCount > 0) {
    capacityStatus = 'High Demand';
  } else if (utilizationPct >= 55) {
    capacityStatus = 'Moderate Load';
  }

  return {
    dailySlotCapacity,
    pendingCount,
    scheduledCount,
    completedCount,
    openCrisisCount: input.openCrisisCount,
    unreviewedPeerSignals: input.unreviewedPeerSignals,
    utilizationPct,
    estimatedWaitHours,
    estimatedWaitLabel,
    capacityStatus,
  };
}
