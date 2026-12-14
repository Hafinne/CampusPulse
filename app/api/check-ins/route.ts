import { NextResponse } from 'next/server';
import {
  consentRequiredResponse,
  DAILY_CHECKIN_LIMIT,
} from '../../../lib/server/pilotGate';
import {
  CampusFeeling,
  MoodLevel,
  PeerObservation,
} from '../../../lib/types';
import { STUDENT_COOKIE_NAME } from '../../../lib/server/crypto';
import {
  getCookieOptions,
  getOrCreateStudentSession,
  SESSION_MAX_AGE_STUDENT_SEC,
} from '../../../lib/server/session';
import {
  clearStudentCheckIns,
  createStudentCheckIn,
  listStudentCheckIns,
} from '../../../lib/server/repository';
import { scanForCrisisKeywords } from '../../../lib/crisisScanner';
import { evaluateTier1Status } from '../../../lib/triage';

const VALID_FEELINGS: CampusFeeling[] = ['yes', 'partially', 'no'];
const VALID_PEER: PeerObservation[] = ['yes', 'no', 'prefer-not-to-say'];

export async function GET() {
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    const entries = await listStudentCheckIns(session.studentId);
    const tier1 = evaluateTier1Status(entries);

    const res = NextResponse.json({ entries, session, tier1 });
    if (cookieToken) {
      res.cookies.set(
        STUDENT_COOKIE_NAME,
        cookieToken,
        getCookieOptions(SESSION_MAX_AGE_STUDENT_SEC)
      );
    }
    return res;
  } catch (err) {
    console.error('[GET /api/check-ins]', err);
    return NextResponse.json({ error: 'Failed to load check-ins.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    if (!session.consentAcceptedAt) return consentRequiredResponse();
    const body = (await request.json().catch(() => ({}))) as {
      mood?: number;
      campusFeeling?: CampusFeeling;
      peerObservation?: PeerObservation;
      reflection?: string;
      completionSeconds?: number;
      duration_seconds?: number;
      duration_ms?: number;
    };

    const mood = Number(body.mood);
    if (!Number.isInteger(mood) || mood < 1 || mood > 5) {
      return NextResponse.json({ error: 'Mood must be an integer between 1 and 5.' }, { status: 400 });
    }

    if (!body.campusFeeling || !VALID_FEELINGS.includes(body.campusFeeling)) {
      return NextResponse.json({ error: 'Invalid campusFeeling value.' }, { status: 400 });
    }

    const peerObservation: PeerObservation =
      body.peerObservation && VALID_PEER.includes(body.peerObservation)
        ? body.peerObservation
        : 'prefer-not-to-say';

    const reflection = typeof body.reflection === 'string' ? body.reflection.trim().slice(0, 140) : undefined;
    const crisisScan = reflection ? scanForCrisisKeywords(reflection) : { triggered: false };

    const rawDurationSeconds =
      typeof body.duration_seconds === 'number' && Number.isFinite(body.duration_seconds)
        ? body.duration_seconds
        : typeof body.completionSeconds === 'number' && Number.isFinite(body.completionSeconds)
        ? body.completionSeconds
        : undefined;

    const rawDurationMs =
      typeof body.duration_ms === 'number' && Number.isFinite(body.duration_ms)
        ? body.duration_ms
        : undefined;

    // Anti-spam: at most DAILY_CHECKIN_LIMIT check-ins per anonymous ID per (UTC) day
    const todayUtc = new Date().toISOString().split('T')[0];
    const existingEntries = await listStudentCheckIns(session.studentId);
    if (existingEntries.filter((e) => e.date === todayUtc).length >= DAILY_CHECKIN_LIMIT) {
      return NextResponse.json(
        { error: `You have already checked in ${DAILY_CHECKIN_LIMIT} times today. See you tomorrow!` },
        { status: 429 }
      );
    }

    const entry = await createStudentCheckIn({
      studentId: session.studentId,
      pseudonym: session.pseudonym,
      mood: mood as MoodLevel,
      campusFeeling: body.campusFeeling,
      peerObservation,
      reflection,
      completionSeconds: rawDurationSeconds,
      durationMs: rawDurationMs,
      crisisTriggered: crisisScan.triggered,
    });

    const allEntries = await listStudentCheckIns(session.studentId);
    const tier1 = evaluateTier1Status(allEntries);

    const res = NextResponse.json({ entry, session, tier1 }, { status: 201 });
    if (cookieToken) {
      res.cookies.set(
        STUDENT_COOKIE_NAME,
        cookieToken,
        getCookieOptions(SESSION_MAX_AGE_STUDENT_SEC)
      );
    }
    return res;
  } catch (err) {
    console.error('[POST /api/check-ins]', err);
    return NextResponse.json({ error: 'Failed to save check-in.' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    await clearStudentCheckIns(session.studentId);
    const res = NextResponse.json({ cleared: true });
    if (cookieToken) {
      res.cookies.set(
        STUDENT_COOKIE_NAME,
        cookieToken,
        getCookieOptions(SESSION_MAX_AGE_STUDENT_SEC)
      );
    }
    return res;
  } catch (err) {
    console.error('[DELETE /api/check-ins]', err);
    return NextResponse.json({ error: 'Failed to clear check-ins.' }, { status: 500 });
  }
}
