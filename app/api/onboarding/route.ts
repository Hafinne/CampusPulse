import { NextResponse } from 'next/server';
import type { BaselineDemographics } from '../../../lib/types';
import { STUDENT_COOKIE_NAME } from '../../../lib/server/crypto';
import {
  getCookieOptions,
  getOrCreateStudentSession,
  SESSION_MAX_AGE_STUDENT_SEC,
} from '../../../lib/server/session';
import { saveStudentConsentAndBaseline } from '../../../lib/server/repository';

const VALID_YEARS = new Set([
  'prep',
  'year-1',
  'year-2',
  'year-3',
  'year-4',
  'grad',
  'prefer-not-to-say',
]);
const VALID_LIVING = new Set(['dorm', 'family', 'shared', 'alone', 'prefer-not-to-say']);
const VALID_ECON = new Set(['tight', 'moderate', 'comfortable', 'prefer-not-to-say']);

export async function GET() {
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    const res = NextResponse.json({
      consentAccepted: Boolean(session.consentAcceptedAt),
      session,
    });
    if (cookieToken) {
      res.cookies.set(
        STUDENT_COOKIE_NAME,
        cookieToken,
        getCookieOptions(SESSION_MAX_AGE_STUDENT_SEC)
      );
    }
    return res;
  } catch (err) {
    console.error('[GET /api/onboarding]', err);
    return NextResponse.json({ error: 'Unable to check onboarding status.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    const body = (await request.json().catch(() => ({}))) as {
      consentAccepted?: boolean;
      baseline?: BaselineDemographics;
    };

    if (body.consentAccepted !== true) {
      return NextResponse.json(
        { error: 'Please confirm that you understand the anonymous check-in notice.' },
        { status: 400 }
      );
    }

    let cleanBaseline: BaselineDemographics | undefined;
    if (body.baseline && typeof body.baseline === 'object') {
      const candidate: BaselineDemographics = {};
      if (body.baseline.academicYear && VALID_YEARS.has(body.baseline.academicYear)) {
        candidate.academicYear = body.baseline.academicYear;
      }
      if (body.baseline.livingArrangement && VALID_LIVING.has(body.baseline.livingArrangement)) {
        candidate.livingArrangement = body.baseline.livingArrangement;
      }
      if (body.baseline.economicComfort && VALID_ECON.has(body.baseline.economicComfort)) {
        candidate.economicComfort = body.baseline.economicComfort;
      }
      if (Object.keys(candidate).length > 0) {
        cleanBaseline = candidate;
      }
    }

    const consentAcceptedAt = await saveStudentConsentAndBaseline({
      studentId: session.studentId,
      baseline: cleanBaseline,
    });

    const res = NextResponse.json({
      ok: true,
      session: {
        ...session,
        consentAcceptedAt,
      },
    });
    if (cookieToken) {
      res.cookies.set(
        STUDENT_COOKIE_NAME,
        cookieToken,
        getCookieOptions(SESSION_MAX_AGE_STUDENT_SEC)
      );
    }
    return res;
  } catch (err) {
    console.error('[POST /api/onboarding]', err);
    return NextResponse.json({ error: 'Unable to save onboarding preferences.' }, { status: 500 });
  }
}
