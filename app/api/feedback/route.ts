import { NextResponse } from 'next/server';
import { consentRequiredResponse } from '../../../lib/server/pilotGate';
import { STUDENT_COOKIE_NAME } from '../../../lib/server/crypto';
import {
  getCookieOptions,
  getOrCreateStudentSession,
  SESSION_MAX_AGE_STUDENT_SEC,
} from '../../../lib/server/session';
import { createPilotFeedback } from '../../../lib/server/repository';

export async function POST(request: Request) {
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    if (!session.consentAcceptedAt) return consentRequiredResponse();
    const body = (await request.json().catch(() => ({}))) as {
      rating?: number;
      comment?: string;
      source?: 'check-in' | 'dashboard';
    };

    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: 'Pilot feedback rating must be an integer between 1 and 5.' },
        { status: 400 }
      );
    }

    const comment =
      typeof body.comment === 'string' ? body.comment.trim().slice(0, 200) : undefined;
    const source: 'check-in' | 'dashboard' =
      body.source === 'dashboard' ? 'dashboard' : 'check-in';

    const feedback = await createPilotFeedback({
      studentId: session.studentId,
      rating,
      comment,
      source,
    });

    const res = NextResponse.json({ feedback, session }, { status: 201 });
    if (cookieToken) {
      res.cookies.set(
        STUDENT_COOKIE_NAME,
        cookieToken,
        getCookieOptions(SESSION_MAX_AGE_STUDENT_SEC)
      );
    }
    return res;
  } catch (err) {
    console.error('[POST /api/feedback]', err);
    return NextResponse.json({ error: 'Failed to save pilot feedback.' }, { status: 500 });
  }
}
