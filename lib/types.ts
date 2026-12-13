export type MoodLevel = 1 | 2 | 3 | 4 | 5;

export type CampusFeeling = 'yes' | 'partially' | 'no';

export type PeerObservation = 'yes' | 'no' | 'prefer-not-to-say';

export type StorageMode = 'supabase' | 'local-file';

export type TriageBand = 'Routine' | 'Watch' | 'Tier 1 Elevated' | 'Tier 2 Acute';

export type PriorityTier = 'Urgent' | 'High' | 'Standard';

export type CrisisAlertStatus = 'Open' | 'Acknowledged' | 'Resolved';

export interface CheckInEntry {
  id: string;
  studentId?: string;
  timestamp: string; // ISO string
  date: string; // YYYY-MM-DD
  displayDate: string; // e.g. "Today" or "Mon, Nov 9"
  time: string; // e.g. "14:30"
  mood: MoodLevel;
  moodLabel: string;
  moodEmoji: string;
  campusFeeling: CampusFeeling;
  peerObservation: PeerObservation;
  reflection?: string;
  completionSeconds?: number;
  triageScore?: number;
  crisisTriggered?: boolean;
}

export interface Tier1Evaluation {
  triggered: boolean;
  consecutiveLowDays: number;
  thresholdDays: number;
  averageTriageScore: number;
  latestStreakDates: string[];
  reason: string;
}

export type RequestStatus = 'Pending Review' | 'Scheduled' | 'Completed';

export type TriggerSource = 'tier1_soft_nudge' | 'voluntary' | 'tier2_crisis';

export interface CounselorRequest {
  id: string;
  studentId?: string;
  pseudonym: string;
  topic: string;
  preference: string;
  timeAgo: string;
  createdAt: string;
  moodLevel: MoodLevel;
  moodEmoji: string;
  status: RequestStatus;
  studentNote: string;
  scheduledSlot?: string;
  triggerSource?: TriggerSource;
  priorityScore: number;
  priorityTier: PriorityTier;
  isLiveUserRequest?: boolean;
  /** Student explicitly allowed the counselor to contact them. */
  contactConsent?: boolean;
  contactName?: string;
  contactDetail?: string;
}

export interface CrisisAlert {
  id: string;
  pseudonym: string;
  severity: 'elevated' | 'high';
  status: CrisisAlertStatus;
  source: string;
  createdAt: string;
  timeAgo: string;
  resolvedAt?: string;
}

export interface PeerSignalItem {
  id: string;
  signalDate: string;
  campusFeeling: CampusFeeling;
  reviewed: boolean;
  createdAt: string;
  timeAgo: string;
}

export interface QueueCapacityMetrics {
  dailySlotCapacity: number;
  pendingCount: number;
  scheduledCount: number;
  completedCount: number;
  openCrisisCount: number;
  unreviewedPeerSignals: number;
  utilizationPct: number;
  estimatedWaitHours: number;
  estimatedWaitLabel: string;
  capacityStatus: 'Optimal' | 'Moderate Load' | 'High Demand';
}

/**
 * One-time, optional anonymous baseline questions requested by the psychology
 * team. Every field accepts 'prefer-not-to-say'. Age is collected as a range
 * (never an exact number) to reduce re-identification risk in a small cohort.
 */
export type AgeRange = '17-18' | '19-20' | '21-22' | '23-plus' | 'prefer-not-to-say';
export type SettlementType = 'village' | 'town' | 'city-center' | 'prefer-not-to-say';
export type IncomeLevel = 'low' | 'medium' | 'high' | 'prefer-not-to-say';
export type ParentsMaritalStatus =
  | 'married'
  | 'divorced-separated'
  | 'other'
  | 'prefer-not-to-say';
export type ParentsLivingStatus =
  | 'both-alive'
  | 'only-mother-alive'
  | 'only-father-alive'
  | 'neither-alive'
  | 'prefer-not-to-say';

export interface BaselineDemographics {
  ageRange?: AgeRange;
  settlementType?: SettlementType;
  incomeLevel?: IncomeLevel;
  parentsMaritalStatus?: ParentsMaritalStatus;
  parentsLivingStatus?: ParentsLivingStatus;
}

export const BASELINE_OPTIONS = {
  ageRange: ['17-18', '19-20', '21-22', '23-plus', 'prefer-not-to-say'],
  settlementType: ['village', 'town', 'city-center', 'prefer-not-to-say'],
  incomeLevel: ['low', 'medium', 'high', 'prefer-not-to-say'],
  parentsMaritalStatus: ['married', 'divorced-separated', 'other', 'prefer-not-to-say'],
  parentsLivingStatus: [
    'both-alive',
    'only-mother-alive',
    'only-father-alive',
    'neither-alive',
    'prefer-not-to-say',
  ],
} as const satisfies { [K in keyof Required<BaselineDemographics>]: readonly string[] };

/** Anonymized research row: one per participant who answered the baseline. */
export interface AnonymizedExportParticipant extends BaselineDemographics {
  participantRef: string;
}

export interface StudentSessionInfo {
  studentId: string;
  pseudonym: string;
  cohort: string;
  storageMode: StorageMode;
  consentAcceptedAt?: string | null;
  recoveryCode?: string; // Only returned on initial creation or explicit restore
}

export interface CounselorSessionInfo {
  authenticated: boolean;
  displayName?: string;
  authMode?: 'supabase' | 'passcode';
  storageMode: StorageMode;
}

export interface CampusAggregateMetrics {
  totalCheckIns: number;
  activeStudents: number;
  averageMood: number | null;
  belongingPct: number | null;
  peerSignalsCount: number;
  openCrisisAlerts: number;
  avgCompletionSeconds: number | null;
  averageTriageScore: number | null;
}

export interface PilotFeedbackEntry {
  id: string;
  rating: number; // 1 to 5
  comment?: string;
  source: 'check-in' | 'dashboard';
  createdAt: string;
}

export interface AnonymizedExportCheckIn {
  recordRef: string;
  participantRef: string;
  checkInDate: string;
  timestamp: string;
  moodScore: MoodLevel;
  moodLabel: string;
  campusFeeling: CampusFeeling;
  peerObservation: PeerObservation;
  durationSeconds: number | null;
  triageScore: number;
  triageBand: TriageBand;
  crisisTriggered: boolean;
}

export interface PilotAnalyticsData {
  generatedAt: string;
  storageMode: StorageMode;
  cohort: string;
  kpis: {
    totalCohortStudents: number;
    weeklyActiveStudents: number;
    weeklyEngagedStudents: number;
    weeklyEngagementRatePct: number;
    weeklyEngagementTargetPct: number;
    totalCheckIns: number;
    timedCheckInsCount: number;
    avgCompletionSeconds: number | null;
    medianCompletionSeconds: number | null;
    under15sCount: number;
    under15sPct: number | null;
    completionTargetSeconds: number;
    tier1EligibleStudents: number;
    tier1ConvertedStudents: number;
    tier1ConversionRatePct: number | null;
    tier1ConversionTargetPct: number;
    peerSignalsTotal: number;
    peerSignalsUnreviewed: number;
    peerSignalsReviewed: number;
    supportReferralClicks: number;
    supportReferralSubmissions: number;
    tier1ReferralSubmissions: number;
    voluntaryReferralSubmissions: number;
    pilotFeedbackCount: number;
    pilotFeedbackAvgScore: number | null;
  };
  triageDistribution: Record<TriageBand, number>;
  checkIns: AnonymizedExportCheckIn[];
  participants: AnonymizedExportParticipant[];
  pilotFeedback: PilotFeedbackEntry[];
}

export interface MoodConfig {
  level: MoodLevel;
  label: string;
  emoji: string;
  subtitle: string;
  bgLight: string;
  textColor: string;
  borderColor: string;
  gradient: string;
  ringColor: string;
}

export const MOOD_CONFIGS: Record<MoodLevel, MoodConfig> = {
  1: {
    level: 1,
    label: 'Very Low',
    emoji: '😫',
    subtitle: 'Drained or overwhelmed',
    bgLight: 'bg-rose-50',
    textColor: 'text-rose-700',
    borderColor: 'border-rose-200',
    gradient: 'from-rose-400 to-pink-500',
    ringColor: 'ring-rose-400',
  },
  2: {
    level: 2,
    label: 'Low',
    emoji: '🙁',
    subtitle: 'A bit down or tired',
    bgLight: 'bg-amber-50',
    textColor: 'text-amber-800',
    borderColor: 'border-amber-200',
    gradient: 'from-amber-400 to-orange-400',
    ringColor: 'ring-amber-400',
  },
  3: {
    level: 3,
    label: 'Okay',
    emoji: '😐',
    subtitle: 'Neutral and steady',
    bgLight: 'bg-sky-50',
    textColor: 'text-sky-800',
    borderColor: 'border-sky-200',
    gradient: 'from-sky-400 to-blue-500',
    ringColor: 'ring-sky-400',
  },
  4: {
    level: 4,
    label: 'Good',
    emoji: '🙂',
    subtitle: 'Positive & energetic',
    bgLight: 'bg-emerald-50',
    textColor: 'text-emerald-800',
    borderColor: 'border-emerald-200',
    gradient: 'from-emerald-400 to-teal-500',
    ringColor: 'ring-emerald-400',
  },
  5: {
    level: 5,
    label: 'Amazing',
    emoji: '🤩',
    subtitle: 'Thriving & inspired',
    bgLight: 'bg-violet-50',
    textColor: 'text-violet-800',
    borderColor: 'border-violet-200',
    gradient: 'from-violet-500 to-purple-600',
    ringColor: 'ring-violet-400',
  },
};
