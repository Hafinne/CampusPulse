import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  AgeRange,
  CampusFeeling,
  IncomeLevel,
  ParentsLivingStatus,
  ParentsMaritalStatus,
  SettlementType,
  MoodLevel,
  PeerObservation,
  RequestStatus,
  TriggerSource,
} from '../types';

export interface StoredStudentRow {
  id: string;
  pseudonym: string;
  cohort: string;
  consent_accepted_at: string | null;
  created_at: string;
  last_active_at: string;
}

export interface StoredCheckInRow {
  id: string;
  student_id: string;
  check_in_date: string;
  mood: MoodLevel;
  campus_feeling: CampusFeeling;
  peer_observation: PeerObservation;
  reflection: string | null;
  completion_seconds: number | null;
  triage_score: number | null;
  crisis_triggered: boolean;
  created_at: string;
}

export interface StoredCounselorRequestRow {
  id: string;
  student_id: string;
  pseudonym: string;
  topic: string;
  preference: string;
  mood_level: MoodLevel;
  student_note: string;
  status: RequestStatus;
  scheduled_slot: string | null;
  trigger_source: TriggerSource;
  priority_score: number;
  // Optional: rows created before the contact-consent migration lack these
  contact_consent?: boolean;
  contact_name?: string | null;
  contact_detail?: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoredPeerSignalRow {
  id: string;
  student_id: string;
  check_in_id: string | null;
  signal_date: string;
  campus_feeling: CampusFeeling;
  reviewed: boolean;
  created_at: string;
}

export interface StoredCrisisAlertRow {
  id: string;
  student_id: string;
  pseudonym: string;
  severity: 'elevated' | 'high';
  status: 'Open' | 'Acknowledged' | 'Resolved';
  source: string;
  created_at: string;
  resolved_at: string | null;
}

export interface StoredTelemetryRow {
  id: string;
  student_id: string | null;
  event_type: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface StoredBaselineRow {
  student_id: string;
  age_range: AgeRange | null;
  settlement_type: SettlementType | null;
  income_level: IncomeLevel | null;
  parents_marital_status: ParentsMaritalStatus | null;
  parents_living_status: ParentsLivingStatus | null;
  created_at: string;
  updated_at: string;
}

export interface LocalDbSchema {
  anonymous_students: StoredStudentRow[];
  check_ins: StoredCheckInRow[];
  counselor_requests: StoredCounselorRequestRow[];
  peer_signals: StoredPeerSignalRow[];
  crisis_alerts: StoredCrisisAlertRow[];
  telemetry_events: StoredTelemetryRow[];
  student_baselines: StoredBaselineRow[];
}

const LOCAL_DB_PATH = path.join(process.cwd(), '.campuspulse-local-db.json');

function createEmptyDb(): LocalDbSchema {
  return {
    anonymous_students: [],
    check_ins: [],
    counselor_requests: [],
    peer_signals: [],
    crisis_alerts: [],
    telemetry_events: [],
    student_baselines: [],
  };
}

/**
 * The JSON file store is for local development only. On Vercel the filesystem
 * is ephemeral, so silently falling back would lose pilot data: fail instead.
 */
function assertLocalStoreAllowed(): void {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      '[CampusPulse] Supabase is not configured: local file storage is disabled in production.'
    );
  }
}

export function readLocalDb(): LocalDbSchema {
  assertLocalStoreAllowed();
  try {
    if (!fs.existsSync(LOCAL_DB_PATH)) {
      const initial = createEmptyDb();
      fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const raw = fs.readFileSync(LOCAL_DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalDbSchema>;
    return {
      anonymous_students: Array.isArray(parsed.anonymous_students) ? parsed.anonymous_students : [],
      check_ins: Array.isArray(parsed.check_ins) ? parsed.check_ins : [],
      counselor_requests: Array.isArray(parsed.counselor_requests) ? parsed.counselor_requests : [],
      peer_signals: Array.isArray(parsed.peer_signals) ? parsed.peer_signals : [],
      crisis_alerts: Array.isArray(parsed.crisis_alerts) ? parsed.crisis_alerts : [],
      telemetry_events: Array.isArray(parsed.telemetry_events) ? parsed.telemetry_events : [],
      student_baselines: Array.isArray(parsed.student_baselines) ? parsed.student_baselines : [],
    };
  } catch {
    return createEmptyDb();
  }
}

export function writeLocalDb(db: LocalDbSchema): void {
  assertLocalStoreAllowed();
  try {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(db, null, 2), 'utf8');
  } catch (err) {
    console.error('[CampusPulse] Failed to persist local fallback DB:', err);
  }
}

export function newUuid(): string {
  return crypto.randomUUID();
}
