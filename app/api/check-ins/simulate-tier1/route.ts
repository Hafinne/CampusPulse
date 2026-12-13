import { NextResponse } from 'next/server';
import { STUDENT_COOKIE_NAME } from '../../../../lib/server/crypto';
import {
  getCookieOptions,
  getOrCreateStudentSession,
  SESSION_MAX_AGE_STUDENT_SEC,
} from '../../../../lib/server/session';
import { seedFourLowMoodDays } from '../../../../lib/server/repository';
import { evaluateTier1Status } from '../../../../lib/triage';
import { TEST_TOOLS_ENABLED } from '../../../../lib/featureFlags';

export async function POST() {
  // Seeds fake low-mood days: never allowed against the live pilot database
  if (!TEST_TOOLS_ENABLED) {
    return NextResponse.json({ error: 'Not available.' }, { status: 404 });
  }
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    const entries = await seedFourLowMoodDays(session.studentId);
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
    console.error('[POST /api/check-ins/simulate-tier1]', err);
    return NextResponse.json({ error: 'Failed to simulate Tier 1 data.' }, { status: 500 });
  }
}
