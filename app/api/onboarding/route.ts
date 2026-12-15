import { NextResponse } from 'next/server';
import { BASELINE_OPTIONS, type BaselineDemographics } from '../../../lib/types';
import { STUDENT_COOKIE_NAME } from '../../../lib/server/crypto';
import {
  getCookieOptions,
  getOrCreateStudentSession,
  SESSION_MAX_AGE_STUDENT_SEC,
} from '../../../lib/server/session';
import { saveStudentConsentAndBaseline } from '../../../lib/server/repository';
import { getPilotAccessCode, pilotCodeMatches } from '../../../lib/server/pilotGate';

function pickBaseline(raw: unknown): BaselineDemographics | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const input = raw as Record<string, unknown>;
  const clean: Record<string, string> = {};
  for (const [field, allowed] of Object.entries(BASELINE_OPTIONS)) {
    const value = input[field];
    if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) {
      clean[field] = value;
    }
  }
  return Object.keys(clean).length > 0 ? (clean as BaselineDemographics) : undefined;
}

export async function GET() {
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    const res = NextResponse.json({
      consentAccepted: Boolean(session.consentAcceptedAt),
      pilotCodeRequired: Boolean(getPilotAccessCode()),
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
      baseline?: unknown;
      pilotCode?: unknown;
    };

    if (!pilotCodeMatches(body.pilotCode)) {
      return NextResponse.json(
        { error: 'That pilot code is not correct. Please check it with your class.', code: 'invalid_pilot_code' },
        { status: 403 }
      );
    }

    if (body.consentAccepted !== true) {
      return NextResponse.json(
        { error: 'Please confirm that you understand the anonymous check-in notice.' },
        { status: 400 }
      );
    }

    const cleanBaseline = pickBaseline(body.baseline);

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
