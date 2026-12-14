import {
  AnonymizedExportCheckIn,
  AnonymizedExportParticipant,
  BaselineDemographics,
  CampusAggregateMetrics,
  CampusFeeling,
  CheckInEntry,
  CounselorRequest,
  CrisisAlert,
  CrisisAlertStatus,
  MOOD_CONFIGS,
  MoodLevel,
  PeerObservation,
  PeerSignalItem,
  PilotAnalyticsData,
  PilotFeedbackEntry,
  RequestStatus,
  StorageMode,
  TriageBand,
  TriggerSource,
} from '../types';
import {
  computeCheckInTriageScore,
  computeRequestPriorityScore,
  evaluateTier1Status,
} from '../triage';
import { getSupabaseAdmin, isSupabaseConfigured } from './supabase';
import type { SharedContact } from '../contact';
import {
  newUuid,
  readLocalDb,
  StoredBaselineRow,
  StoredCheckInRow,
  StoredCounselorRequestRow,
  StoredCrisisAlertRow,
  StoredPeerSignalRow,
  StoredStudentRow,
  StoredTelemetryRow,
  writeLocalDb,
} from './localFallbackStore';

export function getStorageMode(): StorageMode {
  return isSupabaseConfigured() ? 'supabase' : 'local-file';
}

function formatDisplayDate(dateStr: string): string {
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  if (dateStr === todayStr) return 'Today';
  if (dateStr === yesterdayStr) return 'Yesterday';

  const parsed = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function formatRelativeTime(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 60_000) return 'Just now';
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
}

function mapCheckInRow(row: StoredCheckInRow): CheckInEntry {
  const mood = row.mood as MoodLevel;
  const config = MOOD_CONFIGS[mood] || MOOD_CONFIGS[3];
  const triageScore =
    row.triage_score !== null && row.triage_score !== undefined
      ? Number(row.triage_score)
      : computeCheckInTriageScore({
          mood,
          campusFeeling: row.campus_feeling,
          peerObservation: row.peer_observation,
          crisisTriggered: row.crisis_triggered,
        }).score;

  return {
    id: row.id,
    studentId: row.student_id,
    timestamp: row.created_at,
    date: row.check_in_date,
    displayDate: formatDisplayDate(row.check_in_date),
    time: formatTime(row.created_at),
    mood,
    moodLabel: config.label,
    moodEmoji: config.emoji,
    campusFeeling: row.campus_feeling,
    peerObservation: row.peer_observation,
    reflection: row.reflection ?? undefined,
    completionSeconds: row.completion_seconds !== null ? Number(row.completion_seconds) : undefined,
    triageScore,
    crisisTriggered: row.crisis_triggered,
  };
}

function mapCounselorRequestRow(row: StoredCounselorRequestRow): CounselorRequest {
  const moodLevel = row.mood_level as MoodLevel;
  const config = MOOD_CONFIGS[moodLevel] || MOOD_CONFIGS[2];
  const dynamicPriority = computeRequestPriorityScore({
    triggerSource: row.trigger_source,
    moodLevel,
    createdAt: row.created_at,
    status: row.status,
  });

  return {
    id: row.id,
    studentId: row.student_id,
    pseudonym: row.pseudonym,
    topic: row.topic,
    preference: row.preference,
    timeAgo: formatRelativeTime(row.created_at),
    createdAt: row.created_at,
    moodLevel,
    moodEmoji: config.emoji,
    status: row.status,
    studentNote: row.student_note,
    scheduledSlot: row.scheduled_slot ?? undefined,
    triggerSource: row.trigger_source,
    priorityScore: dynamicPriority.score,
    priorityTier: dynamicPriority.tier,
    isLiveUserRequest: true,
    contactConsent: Boolean(row.contact_consent),
    contactName: row.contact_name ?? undefined,
    contactDetail: row.contact_detail ?? undefined,
  };
}

function mapCrisisAlertRow(row: StoredCrisisAlertRow): CrisisAlert {
  return {
    id: row.id,
    pseudonym: row.pseudonym,
    severity: row.severity,
    status: row.status,
    source: row.source,
    createdAt: row.created_at,
    timeAgo: formatRelativeTime(row.created_at),
    resolvedAt: row.resolved_at ?? undefined,
  };
}

function mapPeerSignalRow(row: StoredPeerSignalRow): PeerSignalItem {
  // Strictly anonymized for counselor desk: zero studentId or classmate identifiers
  return {
    id: row.id,
    signalDate: row.signal_date,
    campusFeeling: row.campus_feeling,
    reviewed: Boolean(row.reviewed),
    createdAt: row.created_at,
    timeAgo: formatRelativeTime(row.created_at),
  };
}

// -----------------------------------------------------------------------------
// Anonymous Students (Salted Cryptographic UUID)
// -----------------------------------------------------------------------------
export async function upsertAnonymousStudent(input: {
  id: string;
  pseudonym: string;
  cohort?: string;
}): Promise<StoredStudentRow> {
  const cohort = input.cohort || 'GLB300-2026';
  const now = new Date().toISOString();
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from('anonymous_students')
      .upsert(
        {
          id: input.id,
          pseudonym: input.pseudonym,
          cohort,
          last_active_at: now,
        },
        { onConflict: 'id' }
      )
      .select()
      .single();

    if (error) throw new Error(`Supabase upsertAnonymousStudent failed: ${error.message}`);
    return data as StoredStudentRow;
  }

  const db = readLocalDb();
  const existingIdx = db.anonymous_students.findIndex((s) => s.id === input.id);
  if (existingIdx >= 0) {
    db.anonymous_students[existingIdx].last_active_at = now;
    writeLocalDb(db);
    return db.anonymous_students[existingIdx];
  }

  const created: StoredStudentRow = {
    id: input.id,
    pseudonym: input.pseudonym,
    cohort,
    consent_accepted_at: null,
    created_at: now,
    last_active_at: now,
  };
  db.anonymous_students.push(created);
  writeLocalDb(db);
  return created;
}

export async function findAnonymousStudent(id: string): Promise<StoredStudentRow | null> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('anonymous_students')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(`Supabase findAnonymousStudent failed: ${error.message}`);
    return (data as StoredStudentRow) || null;
  }

  const db = readLocalDb();
  return db.anonymous_students.find((s) => s.id === id) || null;
}

function toBaselineRow(
  studentId: string,
  baseline: BaselineDemographics,
  now: string
): Omit<StoredBaselineRow, 'created_at'> {
  return {
    student_id: studentId,
    age_range: baseline.ageRange ?? null,
    settlement_type: baseline.settlementType ?? null,
    income_level: baseline.incomeLevel ?? null,
    parents_marital_status: baseline.parentsMaritalStatus ?? null,
    parents_living_status: baseline.parentsLivingStatus ?? null,
    updated_at: now,
  };
}

export async function saveStudentConsentAndBaseline(input: {
  studentId: string;
  baseline?: BaselineDemographics;
}): Promise<string> {
  const now = new Date().toISOString();
  const supabase = getSupabaseAdmin();
  const hasBaseline = Boolean(input.baseline && Object.keys(input.baseline).length > 0);

  if (supabase) {
    const { error } = await supabase
      .from('anonymous_students')
      .update({ consent_accepted_at: now, last_active_at: now })
      .eq('id', input.studentId);

    if (error) {
      throw new Error(`Supabase saveStudentConsentAndBaseline failed: ${error.message}`);
    }

    if (hasBaseline && input.baseline) {
      const { error: baselineError } = await supabase
        .from('student_baselines')
        .upsert(toBaselineRow(input.studentId, input.baseline, now), { onConflict: 'student_id' });
      if (baselineError) {
        throw new Error(`Supabase student_baselines upsert failed: ${baselineError.message}`);
      }
    }

    return now;
  }

  const db = readLocalDb();
  const student = db.anonymous_students.find((s) => s.id === input.studentId);
  if (student) {
    student.consent_accepted_at = now;
    student.last_active_at = now;
  }
  if (hasBaseline && input.baseline) {
    const row = toBaselineRow(input.studentId, input.baseline, now);
    const existing = db.student_baselines.find((b) => b.student_id === input.studentId);
    if (existing) {
      Object.assign(existing, row);
    } else {
      db.student_baselines.push({ ...row, created_at: now });
    }
  }
  writeLocalDb(db);
  return now;
}

// -----------------------------------------------------------------------------
// Check-Ins (with Weighted Triage Score + Automatic Peer Signal & Tier 2 Logging)
// -----------------------------------------------------------------------------
export async function listStudentCheckIns(studentId: string, limit = 30): Promise<CheckInEntry[]> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('check_ins')
      .select('*')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw new Error(`Supabase listStudentCheckIns failed: ${error.message}`);
    return ((data as StoredCheckInRow[]) || []).map(mapCheckInRow);
  }

  const db = readLocalDb();
  return db.check_ins
    .filter((c) => c.student_id === studentId)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, limit)
    .map(mapCheckInRow);
}

export async function createStudentCheckIn(input: {
  studentId: string;
  pseudonym: string;
  mood: MoodLevel;
  campusFeeling: CampusFeeling;
  peerObservation: PeerObservation;
  reflection?: string;
  completionSeconds?: number;
  durationMs?: number;
  crisisTriggered?: boolean;
  dateOverride?: string;
}): Promise<CheckInEntry> {
  const now = new Date();
  const createdAt = now.toISOString();
  const checkInDate = input.dateOverride || createdAt.split('T')[0];
  const cleanReflection = input.reflection?.trim().slice(0, 140) || null;
  const crisisTriggered = Boolean(input.crisisTriggered);
  const completionSeconds =
    typeof input.completionSeconds === 'number' && Number.isFinite(input.completionSeconds)
      ? Math.max(0.1, Number(input.completionSeconds.toFixed(2)))
      : null;
  const durationMs =
    typeof input.durationMs === 'number' && Number.isFinite(input.durationMs)
      ? Math.max(100, Math.round(input.durationMs))
      : completionSeconds !== null
      ? Math.round(completionSeconds * 1000)
      : null;

  const triage = computeCheckInTriageScore({
    mood: input.mood,
    campusFeeling: input.campusFeeling,
    peerObservation: input.peerObservation,
    crisisTriggered,
  });

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('check_ins')
      .insert({
        student_id: input.studentId,
        check_in_date: checkInDate,
        mood: input.mood,
        campus_feeling: input.campusFeeling,
        peer_observation: input.peerObservation,
        reflection: cleanReflection,
        completion_seconds: completionSeconds,
        triage_score: triage.score,
        crisis_triggered: crisisTriggered,
      })
      .select()
      .single();

    if (error) throw new Error(`Supabase createStudentCheckIn failed: ${error.message}`);
    const inserted = data as StoredCheckInRow;

    await supabase
      .from('anonymous_students')
      .update({ last_active_at: createdAt })
      .eq('id', input.studentId);

    if (input.peerObservation === 'yes') {
      await supabase.from('peer_signals').insert({
        student_id: input.studentId,
        check_in_id: inserted.id,
        signal_date: checkInDate,
        campus_feeling: input.campusFeeling,
      });
    }

    if (crisisTriggered) {
      await createCrisisAlert({
        studentId: input.studentId,
        pseudonym: input.pseudonym,
        severity: 'high',
        source: 'micro_vent_keyword',
      });
    }

    await supabase.from('telemetry_events').insert({
      student_id: input.studentId,
      event_type: 'checkin_completed',
      metadata: {
        completion_seconds: completionSeconds,
        duration_seconds: completionSeconds,
        duration_ms: durationMs,
        mood: input.mood,
        campus_feeling: input.campusFeeling,
        triage_score: triage.score,
        triage_band: triage.band,
        peer_signal: input.peerObservation === 'yes',
        crisis_triggered: crisisTriggered,
      },
    });

    return mapCheckInRow(inserted);
  }

  // Local file fallback
  const db = readLocalDb();
  const row: StoredCheckInRow = {
    id: newUuid(),
    student_id: input.studentId,
    check_in_date: checkInDate,
    mood: input.mood,
    campus_feeling: input.campusFeeling,
    peer_observation: input.peerObservation,
    reflection: cleanReflection,
    completion_seconds: completionSeconds,
    triage_score: triage.score,
    crisis_triggered: crisisTriggered,
    created_at: createdAt,
  };
  db.check_ins.unshift(row);

  const student = db.anonymous_students.find((s) => s.id === input.studentId);
  if (student) student.last_active_at = createdAt;

  if (input.peerObservation === 'yes') {
    db.peer_signals.unshift({
      id: newUuid(),
      student_id: input.studentId,
      check_in_id: row.id,
      signal_date: checkInDate,
      campus_feeling: input.campusFeeling,
      reviewed: false,
      created_at: createdAt,
    });
  }

  db.telemetry_events.unshift({
    id: newUuid(),
    student_id: input.studentId,
    event_type: 'checkin_completed',
    metadata: {
      completion_seconds: completionSeconds,
      duration_seconds: completionSeconds,
      duration_ms: durationMs,
      mood: input.mood,
      campus_feeling: input.campusFeeling,
      triage_score: triage.score,
      triage_band: triage.band,
      peer_signal: input.peerObservation === 'yes',
      crisis_triggered: crisisTriggered,
    },
    created_at: createdAt,
  });

  writeLocalDb(db);

  if (crisisTriggered) {
    await createCrisisAlert({
      studentId: input.studentId,
      pseudonym: input.pseudonym,
      severity: 'high',
      source: 'micro_vent_keyword',
    });
  }

  return mapCheckInRow(row);
}

export async function deleteStudentCheckIn(studentId: string, checkInId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase
      .from('check_ins')
      .delete()
      .eq('id', checkInId)
      .eq('student_id', studentId);
    if (error) throw new Error(`Supabase deleteStudentCheckIn failed: ${error.message}`);
    return;
  }

  const db = readLocalDb();
  db.check_ins = db.check_ins.filter((c) => !(c.id === checkInId && c.student_id === studentId));
  writeLocalDb(db);
}

export async function clearStudentCheckIns(studentId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from('check_ins').delete().eq('student_id', studentId);
    if (error) throw new Error(`Supabase clearStudentCheckIns failed: ${error.message}`);
    return;
  }

  const db = readLocalDb();
  db.check_ins = db.check_ins.filter((c) => c.student_id !== studentId);
  writeLocalDb(db);
}

/**
 * Helper for Demo / Jury Simulation: inserts 4 strictly consecutive calendar days
 * of low-mood check-ins for the current student to test the Tier 1 Soft-Nudge live.
 */
export async function seedFourLowMoodDays(studentId: string): Promise<CheckInEntry[]> {
  const now = Date.now();
  const sampleDays: { daysAgo: number; mood: MoodLevel; feeling: CampusFeeling; note: string }[] = [
    {
      daysAgo: 3,
      mood: 2,
      feeling: 'no',
      note: 'Felt isolated in the study hall today.',
    },
    {
      daysAgo: 2,
      mood: 2,
      feeling: 'partially',
      note: 'Could not sleep well, hard to focus during lectures.',
    },
    {
      daysAgo: 1,
      mood: 1,
      feeling: 'no',
      note: 'Very exhausted and stressed about midterms.',
    },
    {
      daysAgo: 0,
      mood: 2,
      feeling: 'partially',
      note: 'Struggling to keep up with lab reports. Feeling drained.',
    },
  ];

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const rows = sampleDays.map((s) => {
      const ts = new Date(now - s.daysAgo * 86_400_000);
      const triage = computeCheckInTriageScore({
        mood: s.mood,
        campusFeeling: s.feeling,
        peerObservation: 'no',
      });
      return {
        student_id: studentId,
        check_in_date: ts.toISOString().split('T')[0],
        mood: s.mood,
        campus_feeling: s.feeling,
        peer_observation: 'no' as PeerObservation,
        reflection: s.note,
        completion_seconds: 9.4,
        triage_score: triage.score,
        crisis_triggered: false,
        created_at: ts.toISOString(),
      };
    });

    const { error } = await supabase.from('check_ins').insert(rows);
    if (error) throw new Error(`Supabase seedFourLowMoodDays failed: ${error.message}`);
    return listStudentCheckIns(studentId);
  }

  const db = readLocalDb();
  for (const s of sampleDays) {
    const ts = new Date(now - s.daysAgo * 86_400_000);
    const triage = computeCheckInTriageScore({
      mood: s.mood,
      campusFeeling: s.feeling,
      peerObservation: 'no',
    });
    db.check_ins.unshift({
      id: newUuid(),
      student_id: studentId,
      check_in_date: ts.toISOString().split('T')[0],
      mood: s.mood,
      campus_feeling: s.feeling,
      peer_observation: 'no',
      reflection: s.note,
      completion_seconds: 9.4,
      triage_score: triage.score,
      crisis_triggered: false,
      created_at: ts.toISOString(),
    });
  }
  writeLocalDb(db);
  return listStudentCheckIns(studentId);
}

// -----------------------------------------------------------------------------
// Counselor Requests (Priority-Sorted Triage Queue)
// -----------------------------------------------------------------------------
export async function listStudentCounselorRequests(
  studentId: string
): Promise<CounselorRequest[]> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('counselor_requests')
      .select('*')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false });

    if (error) throw new Error(`Supabase listStudentCounselorRequests failed: ${error.message}`);
    return ((data as StoredCounselorRequestRow[]) || []).map(mapCounselorRequestRow);
  }

  const db = readLocalDb();
  return db.counselor_requests
    .filter((r) => r.student_id === studentId)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map(mapCounselorRequestRow);
}

export async function createStudentCounselorRequest(input: {
  studentId: string;
  pseudonym: string;
  topic: string;
  preference: string;
  moodLevel: MoodLevel;
  studentNote: string;
  triggerSource?: TriggerSource;
  contact?: SharedContact | null;
}): Promise<CounselorRequest> {
  const now = new Date().toISOString();
  const triggerSource = input.triggerSource || 'tier1_soft_nudge';
  // Voluntary requests without a note stay empty instead of claiming a Tier 1 streak
  const note =
    input.studentNote.trim().slice(0, 300) ||
    (triggerSource === 'tier1_soft_nudge'
      ? 'Tier 1 Soft-Nudge referral initiated after 4 consecutive low-mood days.'
      : '');
  const priority = computeRequestPriorityScore({
    triggerSource,
    moodLevel: input.moodLevel,
    createdAt: now,
    status: 'Pending Review',
  });

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('counselor_requests')
      .insert({
        student_id: input.studentId,
        pseudonym: input.pseudonym,
        topic: input.topic.trim().slice(0, 120),
        preference: input.preference.trim().slice(0, 120),
        mood_level: input.moodLevel,
        student_note: note,
        status: 'Pending Review',
        trigger_source: triggerSource,
        priority_score: priority.score,
        contact_consent: Boolean(input.contact),
        contact_name: input.contact?.name ?? null,
        contact_detail: input.contact?.detail ?? null,
      })
      .select()
      .single();

    if (error) throw new Error(`Supabase createStudentCounselorRequest failed: ${error.message}`);

    await supabase.from('telemetry_events').insert({
      student_id: input.studentId,
      event_type: 'counselor_request_created',
      metadata: {
        trigger_source: triggerSource,
        preference: input.preference,
        priority_score: priority.score,
      },
    });

    return mapCounselorRequestRow(data as StoredCounselorRequestRow);
  }

  const db = readLocalDb();
  const row: StoredCounselorRequestRow = {
    id: newUuid(),
    student_id: input.studentId,
    pseudonym: input.pseudonym,
    topic: input.topic.trim().slice(0, 120),
    preference: input.preference.trim().slice(0, 120),
    mood_level: input.moodLevel,
    student_note: note,
    status: 'Pending Review',
    scheduled_slot: null,
    trigger_source: triggerSource,
    priority_score: priority.score,
    contact_consent: Boolean(input.contact),
    contact_name: input.contact?.name ?? null,
    contact_detail: input.contact?.detail ?? null,
    created_at: now,
    updated_at: now,
  };
  db.counselor_requests.unshift(row);
  db.telemetry_events.unshift({
    id: newUuid(),
    student_id: input.studentId,
    event_type: 'counselor_request_created',
    metadata: {
      trigger_source: triggerSource,
      preference: input.preference,
      priority_score: priority.score,
    },
    created_at: now,
  });
  writeLocalDb(db);
  return mapCounselorRequestRow(row);
}

const STATUS_RANK: Record<RequestStatus, number> = {
  'Pending Review': 0,
  Scheduled: 1,
  Completed: 2,
};

export async function listAllCounselorRequests(): Promise<CounselorRequest[]> {
  const supabase = getSupabaseAdmin();
  let mapped: CounselorRequest[] = [];

  if (supabase) {
    const { data, error } = await supabase
      .from('counselor_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw new Error(`Supabase listAllCounselorRequests failed: ${error.message}`);
    mapped = ((data as StoredCounselorRequestRow[]) || []).map(mapCounselorRequestRow);
  } else {
    const db = readLocalDb();
    mapped = db.counselor_requests.map(mapCounselorRequestRow);
  }

  // Industrial Engineering Priority Sort:
  // Pending Review (highest priorityScore first) -> Scheduled -> Completed
  return mapped.sort((a, b) => {
    const statusDiff = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (statusDiff !== 0) return statusDiff;
    if (a.status === 'Pending Review') {
      const prioDiff = b.priorityScore - a.priorityScore;
      if (prioDiff !== 0) return prioDiff;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export async function updateCounselorRequestById(input: {
  id: string;
  status: RequestStatus;
  scheduledSlot?: string;
}): Promise<CounselorRequest | null> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const updatePayload: Record<string, unknown> = { status: input.status };
    // Data minimization: voluntary contact details are deleted once the case is closed
    if (input.status === 'Completed') {
      updatePayload.contact_name = null;
      updatePayload.contact_detail = null;
    }
    if (input.scheduledSlot !== undefined) {
      updatePayload.scheduled_slot = input.scheduledSlot.trim() || null;
    }

    const { data, error } = await supabase
      .from('counselor_requests')
      .update(updatePayload)
      .eq('id', input.id)
      .select()
      .maybeSingle();

    if (error) throw new Error(`Supabase updateCounselorRequestById failed: ${error.message}`);
    return data ? mapCounselorRequestRow(data as StoredCounselorRequestRow) : null;
  }

  const db = readLocalDb();
  const target = db.counselor_requests.find((r) => r.id === input.id);
  if (!target) return null;
  target.status = input.status;
  if (input.status === 'Completed') {
    target.contact_name = null;
    target.contact_detail = null;
  }
  if (input.scheduledSlot !== undefined) {
    target.scheduled_slot = input.scheduledSlot.trim() || null;
  }
  target.updated_at = new Date().toISOString();
  writeLocalDb(db);
  return mapCounselorRequestRow(target);
}

// -----------------------------------------------------------------------------
// Tier 2 Crisis Alerts (Pseudonymous On-Duty Counselor Alert Desk)
// -----------------------------------------------------------------------------
const ALERT_STATUS_RANK: Record<CrisisAlertStatus, number> = {
  Open: 0,
  Acknowledged: 1,
  Resolved: 2,
};

export async function createCrisisAlert(input: {
  studentId: string;
  pseudonym: string;
  severity?: 'elevated' | 'high';
  source?: string;
}): Promise<{ alert: CrisisAlert; deduplicated: boolean }> {
  const now = new Date();
  const nowIso = now.toISOString();
  const tenMinutesAgoIso = new Date(now.getTime() - 10 * 60_000).toISOString();
  const severity = input.severity || 'high';
  const source = input.source || 'crisis_modal_escalation';

  const supabase = getSupabaseAdmin();
  if (supabase) {
    // Avoid duplicate spam if the same student already dispatched an Open alert within 10 mins
    const { data: recent } = await supabase
      .from('crisis_alerts')
      .select('*')
      .eq('student_id', input.studentId)
      .eq('status', 'Open')
      .gte('created_at', tenMinutesAgoIso)
      .order('created_at', { ascending: false })
      .limit(1);

    if (recent && recent.length > 0) {
      return {
        alert: mapCrisisAlertRow(recent[0] as StoredCrisisAlertRow),
        deduplicated: true,
      };
    }

    const { data, error } = await supabase
      .from('crisis_alerts')
      .insert({
        student_id: input.studentId,
        pseudonym: input.pseudonym,
        severity,
        status: 'Open',
        source,
      })
      .select()
      .single();

    if (error) throw new Error(`Supabase createCrisisAlert failed: ${error.message}`);

    await supabase.from('telemetry_events').insert({
      student_id: input.studentId,
      event_type: 'tier2_crisis_alert_dispatched',
      metadata: { severity, source },
    });

    return { alert: mapCrisisAlertRow(data as StoredCrisisAlertRow), deduplicated: false };
  }

  const db = readLocalDb();
  const recent = db.crisis_alerts.find(
    (a) =>
      a.student_id === input.studentId &&
      a.status === 'Open' &&
      a.created_at >= tenMinutesAgoIso
  );
  if (recent) {
    return { alert: mapCrisisAlertRow(recent), deduplicated: true };
  }

  const row: StoredCrisisAlertRow = {
    id: newUuid(),
    student_id: input.studentId,
    pseudonym: input.pseudonym,
    severity,
    status: 'Open',
    source,
    created_at: nowIso,
    resolved_at: null,
  };
  db.crisis_alerts.unshift(row);
  db.telemetry_events.unshift({
    id: newUuid(),
    student_id: input.studentId,
    event_type: 'tier2_crisis_alert_dispatched',
    metadata: { severity, source },
    created_at: nowIso,
  });
  writeLocalDb(db);
  return { alert: mapCrisisAlertRow(row), deduplicated: false };
}

export async function listCrisisAlerts(limit = 50): Promise<CrisisAlert[]> {
  const supabase = getSupabaseAdmin();
  let rows: StoredCrisisAlertRow[] = [];

  if (supabase) {
    const { data, error } = await supabase
      .from('crisis_alerts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw new Error(`Supabase listCrisisAlerts failed: ${error.message}`);
    rows = (data as StoredCrisisAlertRow[]) || [];
  } else {
    rows = readLocalDb().crisis_alerts.slice(0, limit);
  }

  return rows.map(mapCrisisAlertRow).sort((a, b) => {
    const rankDiff = ALERT_STATUS_RANK[a.status] - ALERT_STATUS_RANK[b.status];
    if (rankDiff !== 0) return rankDiff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export async function updateCrisisAlertStatusById(input: {
  id: string;
  status: CrisisAlertStatus;
}): Promise<CrisisAlert | null> {
  const resolvedAt = input.status === 'Resolved' ? new Date().toISOString() : null;
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from('crisis_alerts')
      .update({ status: input.status, resolved_at: resolvedAt })
      .eq('id', input.id)
      .select()
      .maybeSingle();

    if (error) throw new Error(`Supabase updateCrisisAlertStatusById failed: ${error.message}`);
    return data ? mapCrisisAlertRow(data as StoredCrisisAlertRow) : null;
  }

  const db = readLocalDb();
  const target = db.crisis_alerts.find((a) => a.id === input.id);
  if (!target) return null;
  target.status = input.status;
  target.resolved_at = resolvedAt;
  writeLocalDb(db);
  return mapCrisisAlertRow(target);
}

// -----------------------------------------------------------------------------
// SDG 16 Anonymous Peer Signals (Counselor View — Zero Names/IDs)
// -----------------------------------------------------------------------------
export async function listPeerSignals(limit = 50): Promise<PeerSignalItem[]> {
  const supabase = getSupabaseAdmin();
  let rows: StoredPeerSignalRow[] = [];

  if (supabase) {
    const { data, error } = await supabase
      .from('peer_signals')
      .select('id, signal_date, campus_feeling, reviewed, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw new Error(`Supabase listPeerSignals failed: ${error.message}`);
    rows = (data as StoredPeerSignalRow[]) || [];
  } else {
    rows = readLocalDb().peer_signals.slice(0, limit);
  }

  return rows.map(mapPeerSignalRow).sort((a, b) => {
    if (a.reviewed !== b.reviewed) return a.reviewed ? 1 : -1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export async function updatePeerSignalReviewedById(input: {
  id: string;
  reviewed: boolean;
}): Promise<PeerSignalItem | null> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('peer_signals')
      .update({ reviewed: input.reviewed })
      .eq('id', input.id)
      .select('id, signal_date, campus_feeling, reviewed, created_at')
      .maybeSingle();

    if (error) throw new Error(`Supabase updatePeerSignalReviewedById failed: ${error.message}`);
    return data ? mapPeerSignalRow(data as StoredPeerSignalRow) : null;
  }

  const db = readLocalDb();
  const target = db.peer_signals.find((s) => s.id === input.id);
  if (!target) return null;
  target.reviewed = input.reviewed;
  writeLocalDb(db);
  return mapPeerSignalRow(target);
}

// -----------------------------------------------------------------------------
// Aggregate Campus Climate Metrics (Non-PII)
// -----------------------------------------------------------------------------
export async function getCampusAggregateMetrics(): Promise<CampusAggregateMetrics> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const [{ data: checkIns }, { count: openAlerts }] = await Promise.all([
      supabase
        .from('check_ins')
        .select(
          'student_id, mood, campus_feeling, peer_observation, completion_seconds, triage_score, crisis_triggered'
        ),
      supabase
        .from('crisis_alerts')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'Open'),
    ]);

    const rows = (checkIns || []) as Pick<
      StoredCheckInRow,
      | 'student_id'
      | 'mood'
      | 'campus_feeling'
      | 'peer_observation'
      | 'completion_seconds'
      | 'triage_score'
      | 'crisis_triggered'
    >[];

    return computeMetrics(rows, openAlerts ?? 0);
  }

  const db = readLocalDb();
  const openAlerts = db.crisis_alerts.filter((a) => a.status === 'Open').length;
  return computeMetrics(db.check_ins, openAlerts);
}

function computeMetrics(
  rows: Pick<
    StoredCheckInRow,
    | 'student_id'
    | 'mood'
    | 'campus_feeling'
    | 'peer_observation'
    | 'completion_seconds'
    | 'triage_score'
    | 'crisis_triggered'
  >[],
  openCrisisAlerts: number
): CampusAggregateMetrics {
  const totalCheckIns = rows.length;
  const activeStudents = new Set(rows.map((r) => r.student_id)).size;

  const averageMood =
    totalCheckIns > 0
      ? Number((rows.reduce((sum, r) => sum + Number(r.mood), 0) / totalCheckIns).toFixed(1))
      : null;

  const belongingPct =
    totalCheckIns > 0
      ? Math.round(
          (rows.filter((r) => r.campus_feeling === 'yes').length / totalCheckIns) * 100
        )
      : null;

  const peerSignalsCount = rows.filter((r) => r.peer_observation === 'yes').length;

  const timed = rows
    .map((r) => (r.completion_seconds !== null ? Number(r.completion_seconds) : null))
    .filter((v): v is number => v !== null && Number.isFinite(v));

  const avgCompletionSeconds =
    timed.length > 0
      ? Number((timed.reduce((sum, v) => sum + v, 0) / timed.length).toFixed(1))
      : null;

  const triageScores = rows.map((r) =>
    r.triage_score !== null && r.triage_score !== undefined
      ? Number(r.triage_score)
      : computeCheckInTriageScore({
          mood: r.mood as MoodLevel,
          campusFeeling: r.campus_feeling,
          peerObservation: r.peer_observation,
          crisisTriggered: r.crisis_triggered,
        }).score
  );

  const averageTriageScore =
    triageScores.length > 0
      ? Number((triageScores.reduce((sum, v) => sum + v, 0) / triageScores.length).toFixed(1))
      : null;

  return {
    totalCheckIns,
    activeStudents,
    averageMood,
    belongingPct,
    peerSignalsCount,
    openCrisisAlerts,
    avgCompletionSeconds,
    averageTriageScore,
  };
}

// -----------------------------------------------------------------------------
// Session 2: Pilot Usability Feedback, Support Telemetry & Anonymized Analytics
// -----------------------------------------------------------------------------
export async function createPilotFeedback(input: {
  studentId: string;
  rating: number;
  comment?: string;
  source?: 'check-in' | 'dashboard';
}): Promise<PilotFeedbackEntry> {
  const createdAt = new Date().toISOString();
  const rating = Math.min(5, Math.max(1, Math.round(input.rating)));
  const cleanComment = input.comment?.trim().slice(0, 200) || undefined;
  const source: 'check-in' | 'dashboard' =
    input.source === 'dashboard' ? 'dashboard' : 'check-in';

  const metadata: Record<string, unknown> = {
    rating,
    source,
    ...(cleanComment ? { comment: cleanComment } : {}),
  };

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('telemetry_events')
      .insert({
        student_id: input.studentId,
        event_type: 'pilot_feedback',
        metadata,
      })
      .select('id, created_at')
      .single();

    if (error) throw new Error(`Supabase createPilotFeedback failed: ${error.message}`);
    const row = data as { id: string; created_at: string };
    return {
      id: row.id,
      rating,
      comment: cleanComment,
      source,
      createdAt: row.created_at,
    };
  }

  const db = readLocalDb();
  const id = newUuid();
  db.telemetry_events.unshift({
    id,
    student_id: input.studentId,
    event_type: 'pilot_feedback',
    metadata,
    created_at: createdAt,
  });
  writeLocalDb(db);

  return {
    id,
    rating,
    comment: cleanComment,
    source,
    createdAt,
  };
}

export async function recordSupportTelemetryEvent(input: {
  studentId: string;
  eventType: 'support_referral_clicked' | 'support_resource_clicked';
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const createdAt = new Date().toISOString();
  const safeMetadata = input.metadata ? { ...input.metadata } : {};
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { error } = await supabase.from('telemetry_events').insert({
      student_id: input.studentId,
      event_type: input.eventType,
      metadata: safeMetadata,
    });
    if (error) throw new Error(`Supabase recordSupportTelemetryEvent failed: ${error.message}`);
    return;
  }

  const db = readLocalDb();
  db.telemetry_events.unshift({
    id: newUuid(),
    student_id: input.studentId,
    event_type: input.eventType,
    metadata: safeMetadata,
    created_at: createdAt,
  });
  writeLocalDb(db);
}

export async function getPilotAnalytics(): Promise<PilotAnalyticsData> {
  const supabase = getSupabaseAdmin();
  let students: Pick<StoredStudentRow, 'id' | 'cohort' | 'created_at' | 'last_active_at'>[] = [];
  let checkIns: StoredCheckInRow[] = [];
  let requests: Pick<
    StoredCounselorRequestRow,
    'id' | 'student_id' | 'trigger_source' | 'status' | 'created_at'
  >[] = [];
  let peerSignals: Pick<StoredPeerSignalRow, 'id' | 'reviewed' | 'created_at'>[] = [];
  let telemetryEvents: StoredTelemetryRow[] = [];
  let baselines: StoredBaselineRow[] = [];

  if (supabase) {
    const [studentsRes, checkInsRes, requestsRes, peerRes, telemetryRes, baselinesRes] =
      await Promise.all([
      supabase.from('anonymous_students').select('id, cohort, created_at, last_active_at'),
      supabase
        .from('check_ins')
        .select(
          'id, student_id, check_in_date, mood, campus_feeling, peer_observation, reflection, completion_seconds, triage_score, crisis_triggered, created_at'
        )
        .order('created_at', { ascending: false })
        .limit(1000),
      supabase
        .from('counselor_requests')
        .select('id, student_id, trigger_source, status, created_at')
        .limit(1000),
      supabase.from('peer_signals').select('id, reviewed, created_at').limit(1000),
      supabase
        .from('telemetry_events')
        .select('id, student_id, event_type, metadata, created_at')
        .order('created_at', { ascending: false })
        .limit(2000),
      supabase.from('student_baselines').select('*'),
    ]);

    if (studentsRes.error) throw new Error(`Supabase analytics students failed: ${studentsRes.error.message}`);
    if (checkInsRes.error) throw new Error(`Supabase analytics check_ins failed: ${checkInsRes.error.message}`);
    if (requestsRes.error) throw new Error(`Supabase analytics requests failed: ${requestsRes.error.message}`);
    if (peerRes.error) throw new Error(`Supabase analytics peer_signals failed: ${peerRes.error.message}`);
    if (telemetryRes.error) throw new Error(`Supabase analytics telemetry failed: ${telemetryRes.error.message}`);
    if (baselinesRes.error) throw new Error(`Supabase analytics student_baselines failed: ${baselinesRes.error.message}`);

    students = (studentsRes.data || []) as typeof students;
    checkIns = (checkInsRes.data || []) as StoredCheckInRow[];
    requests = (requestsRes.data || []) as typeof requests;
    peerSignals = (peerRes.data || []) as typeof peerSignals;
    telemetryEvents = (telemetryRes.data || []) as StoredTelemetryRow[];
    baselines = (baselinesRes.data || []) as StoredBaselineRow[];
  } else {
    const db = readLocalDb();
    students = db.anonymous_students;
    checkIns = [...db.check_ins].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    requests = db.counselor_requests;
    peerSignals = db.peer_signals;
    telemetryEvents = [...db.telemetry_events].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    baselines = db.student_baselines;
  }

  // Anonymous participant refs (P-001, P-002, ...) ordered by enrollment time.
  // Lets researchers join check-ins with baseline answers without exposing
  // UUIDs or pseudonyms. Refs stay stable across exports.
  const participantRefById = new Map<string, string>();
  const participantRefOf = (sid: string): string => {
    let ref = participantRefById.get(sid);
    if (!ref) {
      ref = `P-${String(participantRefById.size + 1).padStart(3, '0')}`;
      participantRefById.set(sid, ref);
    }
    return ref;
  };
  [...students]
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .forEach((s) => participantRefOf(s.id));

  // 1. Weekly Cohort Engagement Rate (>= 40% active users with >= 3 check-ins/week)
  const sevenDaysAgoDate = new Date(Date.now() - 7 * 86_400_000).toISOString().split('T')[0];
  const weeklyCountsByStudent = new Map<string, number>();
  for (const c of checkIns) {
    if (c.check_in_date >= sevenDaysAgoDate) {
      weeklyCountsByStudent.set(c.student_id, (weeklyCountsByStudent.get(c.student_id) ?? 0) + 1);
    }
  }
  const allKnownStudentIds = new Set<string>([
    ...students.map((s) => s.id),
    ...checkIns.map((c) => c.student_id),
  ]);
  const totalCohortStudents = allKnownStudentIds.size;
  const weeklyActiveStudents = weeklyCountsByStudent.size;
  const weeklyEngagedStudents = Array.from(weeklyCountsByStudent.values()).filter(
    (count) => count >= 3
  ).length;
  const weeklyEngagementRatePct =
    totalCohortStudents > 0
      ? Number(((weeklyEngagedStudents / totalCohortStudents) * 100).toFixed(1))
      : 0;

  // 2. Average Check-In Completion Time (< 15.0s target)
  const durations = checkIns
    .map((c) => (c.completion_seconds !== null && c.completion_seconds !== undefined ? Number(c.completion_seconds) : null))
    .filter((v): v is number => v !== null && Number.isFinite(v) && v > 0);
  const sortedDurations = [...durations].sort((a, b) => a - b);
  const avgCompletionSeconds =
    durations.length > 0
      ? Number((durations.reduce((s, v) => s + v, 0) / durations.length).toFixed(1))
      : null;
  const medianCompletionSeconds =
    sortedDurations.length > 0
      ? Number(
          (sortedDurations.length % 2 === 1
            ? sortedDurations[(sortedDurations.length - 1) / 2]
            : (sortedDurations[sortedDurations.length / 2 - 1] +
                sortedDurations[sortedDurations.length / 2]) /
              2
          ).toFixed(1)
        )
      : null;
  const under15sCount = durations.filter((d) => d < 15).length;
  const under15sPct =
    durations.length > 0 ? Number(((under15sCount / durations.length) * 100).toFixed(1)) : null;

  // 3. Tier-1 Soft-Nudge to Counselor Appointment Conversion Rate (>= 30% target)
  const checkInsByStudent = new Map<string, CheckInEntry[]>();
  for (const row of checkIns) {
    const mapped = mapCheckInRow(row);
    const list = checkInsByStudent.get(row.student_id) || [];
    list.push(mapped);
    checkInsByStudent.set(row.student_id, list);
  }
  const tier1EligibleSet = new Set<string>();
  for (const [sid, list] of checkInsByStudent.entries()) {
    if (evaluateTier1Status(list).triggered) {
      tier1EligibleSet.add(sid);
    }
  }
  const tier1ConvertedSet = new Set<string>();
  let tier1ReferralSubmissions = 0;
  let voluntaryReferralSubmissions = 0;
  for (const req of requests) {
    if (req.trigger_source === 'tier1_soft_nudge') {
      tier1ReferralSubmissions += 1;
      tier1EligibleSet.add(req.student_id);
      tier1ConvertedSet.add(req.student_id);
    } else if (req.trigger_source === 'voluntary') {
      voluntaryReferralSubmissions += 1;
    }
  }
  const tier1EligibleStudents = tier1EligibleSet.size;
  const tier1ConvertedStudents = tier1ConvertedSet.size;
  const tier1ConversionRatePct =
    tier1EligibleStudents > 0
      ? Number(((tier1ConvertedStudents / tier1EligibleStudents) * 100).toFixed(1))
      : null;

  // 4. Peer Signal & Support Referral click/submission counts
  const peerSignalsTotal = peerSignals.length;
  const peerSignalsReviewed = peerSignals.filter((s) => Boolean(s.reviewed)).length;
  const peerSignalsUnreviewed = peerSignalsTotal - peerSignalsReviewed;
  const supportReferralClicks = telemetryEvents.filter(
    (e) => e.event_type === 'support_referral_clicked' || e.event_type === 'support_resource_clicked'
  ).length;
  const supportReferralSubmissions = requests.length;

  // 5. Pilot Feedback average score & anonymized entries
  const pilotFeedback: PilotFeedbackEntry[] = telemetryEvents
    .filter((e) => e.event_type === 'pilot_feedback')
    .map((e, idx) => {
      const meta = e.metadata || {};
      const rawRating = Number(meta.rating);
      const rating = Number.isFinite(rawRating)
        ? Math.min(5, Math.max(1, Math.round(rawRating)))
        : 5;
      const comment =
        typeof meta.comment === 'string' && meta.comment.trim()
          ? meta.comment.trim().slice(0, 200)
          : undefined;
      const source: 'check-in' | 'dashboard' =
        meta.source === 'dashboard' ? 'dashboard' : 'check-in';
      return {
        id: `FB-${String(idx + 1).padStart(3, '0')}`,
        rating,
        comment,
        source,
        createdAt: e.created_at,
      };
    });

  const pilotFeedbackCount = pilotFeedback.length;
  const pilotFeedbackAvgScore =
    pilotFeedbackCount > 0
      ? Number(
          (
            pilotFeedback.reduce((sum, item) => sum + item.rating, 0) / pilotFeedbackCount
          ).toFixed(2)
        )
      : null;

  // Build strictly anonymized check-ins export (zero student_id, zero pseudonym, zero free-text reflection)
  const triageDistribution: Record<TriageBand, number> = {
    Routine: 0,
    Watch: 0,
    'Tier 1 Elevated': 0,
    'Tier 2 Acute': 0,
  };

  const anonymizedCheckIns: AnonymizedExportCheckIn[] = checkIns.map((row, index) => {
    const moodScore = row.mood as MoodLevel;
    const config = MOOD_CONFIGS[moodScore] || MOOD_CONFIGS[3];
    const computedTriage = computeCheckInTriageScore({
      mood: moodScore,
      campusFeeling: row.campus_feeling,
      peerObservation: row.peer_observation,
      crisisTriggered: row.crisis_triggered,
    });
    const triageScore =
      row.triage_score !== null && row.triage_score !== undefined
        ? Number(row.triage_score)
        : computedTriage.score;
    const triageBand = computedTriage.band;
    triageDistribution[triageBand] += 1;

    return {
      recordRef: `CHK-${String(index + 1).padStart(4, '0')}`,
      participantRef: participantRefOf(row.student_id),
      checkInDate: row.check_in_date,
      timestamp: row.created_at,
      moodScore,
      moodLabel: config.label,
      campusFeeling: row.campus_feeling,
      peerObservation: row.peer_observation,
      durationSeconds:
        row.completion_seconds !== null && row.completion_seconds !== undefined
          ? Number(row.completion_seconds)
          : null,
      triageScore,
      triageBand,
      crisisTriggered: Boolean(row.crisis_triggered),
    };
  });

  const participants: AnonymizedExportParticipant[] = baselines
    .map((b) => ({
      participantRef: participantRefOf(b.student_id),
      ageRange: b.age_range ?? undefined,
      settlementType: b.settlement_type ?? undefined,
      incomeLevel: b.income_level ?? undefined,
      parentsMaritalStatus: b.parents_marital_status ?? undefined,
      parentsLivingStatus: b.parents_living_status ?? undefined,
    }))
    .sort((a, b) => a.participantRef.localeCompare(b.participantRef));

  return {
    generatedAt: new Date().toISOString(),
    storageMode: getStorageMode(),
    cohort: students[0]?.cohort || 'GLB300-2026',
    kpis: {
      totalCohortStudents,
      weeklyActiveStudents,
      weeklyEngagedStudents,
      weeklyEngagementRatePct,
      weeklyEngagementTargetPct: 40,
      totalCheckIns: checkIns.length,
      timedCheckInsCount: durations.length,
      avgCompletionSeconds,
      medianCompletionSeconds,
      under15sCount,
      under15sPct,
      completionTargetSeconds: 15,
      tier1EligibleStudents,
      tier1ConvertedStudents,
      tier1ConversionRatePct,
      tier1ConversionTargetPct: 30,
      peerSignalsTotal,
      peerSignalsUnreviewed,
      peerSignalsReviewed,
      supportReferralClicks,
      supportReferralSubmissions,
      tier1ReferralSubmissions,
      voluntaryReferralSubmissions,
      pilotFeedbackCount,
      pilotFeedbackAvgScore,
    },
    triageDistribution,
    checkIns: anonymizedCheckIns,
    participants,
    pilotFeedback,
  };
}
