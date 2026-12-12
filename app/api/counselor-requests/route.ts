import { NextResponse } from 'next/server';
import { MoodLevel, TriggerSource } from '../../../lib/types';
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
    const body = (await request.json().catch(() => ({}))) as {
      topic?: string;
      preference?: string;
      studentNote?: string;
      optionalContact?: string;
      moodLevel?: number;
      triggerSource?: TriggerSource;
    };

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

    const cleanContact =
      typeof body.optionalContact === 'string' ? body.optionalContact.trim().slice(0, 80) : '';
    const baseNote = typeof body.studentNote === 'string' ? body.studentNote.trim() : '';
    const combinedNote = cleanContact
      ? `${baseNote ? `${baseNote} ` : ''}[Optional Contact: ${cleanContact}]`.slice(0, 300)
      : baseNote;

    const created = await createStudentCounselorRequest({
      studentId: session.studentId,
      pseudonym: session.pseudonym,
      topic: body.topic,
      preference: body.preference,
      moodLevel,
      studentNote: combinedNote,
      triggerSource: body.triggerSource || 'tier1_soft_nudge',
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
