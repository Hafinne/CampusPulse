import { NextResponse } from 'next/server';
import { consentRequiredResponse } from '../../../lib/server/pilotGate';
import { MoodLevel, TriggerSource } from '../../../lib/types';
import { parseContactConsent } from '../../../lib/contact';
import { STUDENT_COOKIE_NAME } from '../../../lib/server/crypto';
import {
  getCookieOptions,
  getOrCreateStudentSession,
  SESSION_MAX_AGE_STUDENT_SEC,
} from '../../../lib/server/session';
import {
  createStudentCounselorRequest,
  listStudentCounselorRequests,
} from '../../../lib/server/repository';

export async function GET() {
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    const requests = await listStudentCounselorRequests(session.studentId);
    const res = NextResponse.json({ requests, session });
    if (cookieToken) {
      res.cookies.set(
        STUDENT_COOKIE_NAME,
        cookieToken,
        getCookieOptions(SESSION_MAX_AGE_STUDENT_SEC)
      );
    }
    return res;
  } catch (err) {
    console.error('[GET /api/counselor-requests]', err);
    return NextResponse.json({ error: 'Failed to fetch counselor requests.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    if (!session.consentAcceptedAt) return consentRequiredResponse();
    const body = (await request.json().catch(() => ({}))) as {
      topic?: string;
      preference?: string;
      studentNote?: string;
      contactConsent?: boolean;
      contactName?: string;
      contactDetail?: string;
      moodLevel?: number;
      triggerSource?: TriggerSource;
    };

    const existing = await listStudentCounselorRequests(session.studentId);
    if (existing.some((r) => r.status !== 'Completed')) {
      return NextResponse.json(
        {
          error:
            'You already have an open request. A counselor will respond to it; you can send a new one once it is completed.',
        },
        { status: 409 }
      );
    }

    if (!body.topic || !body.preference) {
      return NextResponse.json(
        { error: 'Topic and consultation preference are required.' },
        { status: 400 }
      );
    }

    const moodNum = Number(body.moodLevel);
    const moodLevel: MoodLevel =
      Number.isInteger(moodNum) && moodNum >= 1 && moodNum <= 5
        ? (moodNum as MoodLevel)
        : 2;

    const parsedContact = parseContactConsent(body);
    if (parsedContact.error !== undefined) {
      return NextResponse.json({ error: parsedContact.error }, { status: 400 });
    }
    const studentNote = typeof body.studentNote === 'string' ? body.studentNote.trim() : '';

    const created = await createStudentCounselorRequest({
      studentId: session.studentId,
      pseudonym: session.pseudonym,
      topic: body.topic,
      preference: body.preference,
      moodLevel,
      studentNote,
      // Tier 2 requests only come from /api/crisis-alerts; students cannot self-escalate here
      triggerSource: body.triggerSource === 'voluntary' ? 'voluntary' : 'tier1_soft_nudge',
      contact: parsedContact.contact,
    });

    const res = NextResponse.json({ request: created, session }, { status: 201 });
    if (cookieToken) {
      res.cookies.set(
        STUDENT_COOKIE_NAME,
        cookieToken,
        getCookieOptions(SESSION_MAX_AGE_STUDENT_SEC)
      );
    }
    return res;
  } catch (err) {
    console.error('[POST /api/counselor-requests]', err);
    return NextResponse.json({ error: 'Failed to create counselor request.' }, { status: 500 });
  }
}
