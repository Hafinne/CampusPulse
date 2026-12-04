import {
  CampusAggregateMetrics,
  CampusFeeling,
  CheckInEntry,
  CounselorRequest,
  MOOD_CONFIGS,
  MoodLevel,
  PeerObservation,
  RequestStatus,
  StorageMode,
  TriggerSource,
} from '../types';
import { getSupabaseAdmin, isSupabaseConfigured } from './supabase';
import {
  newUuid,
  readLocalDb,
  StoredCheckInRow,
  StoredCounselorRequestRow,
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
    crisisTriggered: row.crisis_triggered,
  };
}

function mapCounselorRequestRow(row: StoredCounselorRequestRow): CounselorRequest {
  const moodLevel = row.mood_level as MoodLevel;
  const config = MOOD_CONFIGS[moodLevel] || MOOD_CONFIGS[2];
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
    isLiveUserRequest: true,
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
// Check-Ins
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
        crisis_triggered: crisisTriggered,
      })
      .select()
      .single();

    if (error) throw new Error(`Supabase createStudentCheckIn failed: ${error.message}`);
    const inserted = data as StoredCheckInRow;

    // Update student's last_active_at
    await supabase
      .from('anonymous_students')
      .update({ last_active_at: createdAt })
      .eq('id', input.studentId);

    // Log anonymous Peer Signal if student flagged a distressed peer (SDG 16)
    if (input.peerObservation === 'yes') {
      await supabase.from('peer_signals').insert({
        student_id: input.studentId,
        check_in_id: inserted.id,
        signal_date: checkInDate,
        campus_feeling: input.campusFeeling,
      });
    }

    // Log pseudonymous Tier 2 Crisis Alert if crisis wording was detected
    if (crisisTriggered) {
      await supabase.from('crisis_alerts').insert({
        student_id: input.studentId,
        pseudonym: input.pseudonym,
        severity: 'high',
        status: 'Open',
        source: 'micro_vent_keyword',
      });
    }

    // Log completion telemetry
    await supabase.from('telemetry_events').insert({
      student_id: input.studentId,
      event_type: 'checkin_completed',
      metadata: {
        completion_seconds: completionSeconds,
        mood: input.mood,
        campus_feeling: input.campusFeeling,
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
    triage_score: null,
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

  if (crisisTriggered) {
    db.crisis_alerts.unshift({
      id: newUuid(),
      student_id: input.studentId,
      pseudonym: input.pseudonym,
      severity: 'high',
      status: 'Open',
      source: 'micro_vent_keyword',
      created_at: createdAt,
      resolved_at: null,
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
      peer_signal: input.peerObservation === 'yes',
      crisis_triggered: crisisTriggered,
    },
    created_at: createdAt,
  });

  writeLocalDb(db);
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
 * Helper for Demo / Jury Simulation: inserts 4 consecutive low-mood days
 * for the current student so evaluators can test the Tier 1 Soft-Nudge live.
 */
export async function seedFourLowMoodDays(
  studentId: string
): Promise<CheckInEntry[]> {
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
      return {
        student_id: studentId,
        check_in_date: ts.toISOString().split('T')[0],
        mood: s.mood,
        campus_feeling: s.feeling,
        peer_observation: 'no' as PeerObservation,
        reflection: s.note,
        completion_seconds: 9.4,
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
    db.check_ins.unshift({
      id: newUuid(),
      student_id: studentId,
      check_in_date: ts.toISOString().split('T')[0],
      mood: s.mood,
      campus_feeling: s.feeling,
      peer_observation: 'no',
      reflection: s.note,
      completion_seconds: 9.4,
      triage_score: null,
      crisis_triggered: false,
      created_at: ts.toISOString(),
    });
  }
  writeLocalDb(db);
  return listStudentCheckIns(studentId);
}

// -----------------------------------------------------------------------------
// Counselor Requests (Student Side + Counselor Triage Desk)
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
    'Tier 1 Soft-Nudge referral initiated after 4 consecutive low-mood check-ins.';
  const triggerSource = input.triggerSource || 'tier1_soft_nudge';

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
      })
      .select()
      .single();

    if (error) throw new Error(`Supabase createStudentCounselorRequest failed: ${error.message}`);

    await supabase.from('telemetry_events').insert({
      student_id: input.studentId,
      event_type: 'counselor_request_created',
      metadata: { trigger_source: triggerSource, preference: input.preference },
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
    priority_score: 0,
    created_at: now,
    updated_at: now,
  };
  db.counselor_requests.unshift(row);
  db.telemetry_events.unshift({
    id: newUuid(),
    student_id: input.studentId,
    event_type: 'counselor_request_created',
    metadata: { trigger_source: triggerSource, preference: input.preference },
    created_at: now,
  });
  writeLocalDb(db);
  return mapCounselorRequestRow(row);
}

export async function listAllCounselorRequests(): Promise<CounselorRequest[]> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('counselor_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw new Error(`Supabase listAllCounselorRequests failed: ${error.message}`);
    return ((data as StoredCounselorRequestRow[]) || []).map(mapCounselorRequestRow);
  }

  const db = readLocalDb();
  return db.counselor_requests
    .slice()
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map(mapCounselorRequestRow);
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
// Aggregate Campus Climate Metrics (Non-PII)
// -----------------------------------------------------------------------------
export async function getCampusAggregateMetrics(): Promise<CampusAggregateMetrics> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const [{ data: checkIns }, { count: openAlerts }] = await Promise.all([
      supabase
        .from('check_ins')
        .select('student_id, mood, campus_feeling, peer_observation, completion_seconds'),
      supabase
        .from('crisis_alerts')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'Open'),
    ]);

    const rows = (checkIns || []) as Pick<
      StoredCheckInRow,
      'student_id' | 'mood' | 'campus_feeling' | 'peer_observation' | 'completion_seconds'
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
    'student_id' | 'mood' | 'campus_feeling' | 'peer_observation' | 'completion_seconds'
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

  return {
    totalCheckIns,
    activeStudents,
    averageMood,
    belongingPct,
    peerSignalsCount,
    openCrisisAlerts,
    avgCompletionSeconds,
  };
}
