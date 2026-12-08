import {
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
  RequestStatus,
  StorageMode,
  TriggerSource,
} from '../types';
import {
  computeCheckInTriageScore,
  computeRequestPriorityScore,
} from '../triage';
import { getSupabaseAdmin, isSupabaseConfigured } from './supabase';
import {
  newUuid,
  readLocalDb,
  StoredCheckInRow,
  StoredCounselorRequestRow,
  StoredCrisisAlertRow,
  StoredPeerSignalRow,
  StoredStudentRow,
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
}): Promise<CounselorRequest> {
  const now = new Date().toISOString();
  const note =
    input.studentNote.trim().slice(0, 300) ||
    'Tier 1 Soft-Nudge referral initiated after 4 consecutive low-mood days.';
  const triggerSource = input.triggerSource || 'tier1_soft_nudge';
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
