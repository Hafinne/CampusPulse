import { NextResponse } from 'next/server';
import { consentRequiredResponse } from '../../../lib/server/pilotGate';
import { STUDENT_COOKIE_NAME } from '../../../lib/server/crypto';
import {
  getCookieOptions,
  getOrCreateStudentSession,
  SESSION_MAX_AGE_STUDENT_SEC,
} from '../../../lib/server/session';
import { recordSupportTelemetryEvent } from '../../../lib/server/repository';

const ALLOWED_EVENTS = new Set(['support_referral_clicked', 'support_resource_clicked']);

export async function POST(request: Request) {
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    if (!session.consentAcceptedAt) return consentRequiredResponse();
    const body = (await request.json().catch(() => ({}))) as {
      eventType?: string;
      source?: string;
    };

    if (!body.eventType || !ALLOWED_EVENTS.has(body.eventType)) {
      return NextResponse.json({ error: 'Unsupported telemetry eventType.' }, { status: 400 });
    }

    const safeSource =
      typeof body.source === 'string' ? body.source.trim().slice(0, 60) : 'dashboard';

    await recordSupportTelemetryEvent({
      studentId: session.studentId,
      eventType: body.eventType as 'support_referral_clicked' | 'support_resource_clicked',
      metadata: { source: safeSource },
    });

    const res = NextResponse.json({ recorded: true }, { status: 201 });
    if (cookieToken) {
      res.cookies.set(
        STUDENT_COOKIE_NAME,
        cookieToken,
        getCookieOptions(SESSION_MAX_AGE_STUDENT_SEC)
      );
    }
    return res;
  } catch (err) {
    console.error('[POST /api/telemetry]', err);
    return NextResponse.json({ error: 'Failed to record telemetry event.' }, { status: 500 });
  }
}
