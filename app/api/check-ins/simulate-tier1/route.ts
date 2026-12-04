import { NextResponse } from 'next/server';
import { STUDENT_COOKIE_NAME } from '../../../../lib/server/crypto';
import {
  getCookieOptions,
  getOrCreateStudentSession,
  SESSION_MAX_AGE_STUDENT_SEC,
} from '../../../../lib/server/session';
import { seedFourLowMoodDays } from '../../../../lib/server/repository';

export async function POST() {
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    const entries = await seedFourLowMoodDays(session.studentId);

    const res = NextResponse.json({ entries, session });
    if (cookieToken) {
      res.cookies.set(
        STUDENT_COOKIE_NAME,
        cookieToken,
        getCookieOptions(SESSION_MAX_AGE_STUDENT_SEC)
      );
    }
    return res;
  } catch (err) {
    console.error('[POST /api/check-ins/simulate-tier1]', err);
    return NextResponse.json({ error: 'Failed to simulate Tier 1 data.' }, { status: 500 });
  }
}
