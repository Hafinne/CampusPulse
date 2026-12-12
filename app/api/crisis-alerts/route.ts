import { NextResponse } from 'next/server';
import { STUDENT_COOKIE_NAME } from '../../../lib/server/crypto';
import {
  getCookieOptions,
  getOrCreateStudentSession,
  SESSION_MAX_AGE_STUDENT_SEC,
} from '../../../lib/server/session';
import {
  createCrisisAlert,
  createStudentCounselorRequest,
} from '../../../lib/server/repository';

/**
 * POST /api/crisis-alerts
 * Dispatches a secure, pseudonymous Tier 2 acute distress alert to on-duty
 * campus counselors (no real name, student ID, or IP address stored).
 * Optionally also creates an urgent callback slot in the counselor triage queue.
 */
export async function POST(request: Request) {
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    const body = (await request.json().catch(() => ({}))) as {
      source?: string;
      alsoRequestCallback?: boolean;
      preference?: string;
      optionalContact?: string;
    };

    const { alert, deduplicated } = await createCrisisAlert({
      studentId: session.studentId,
      pseudonym: session.pseudonym,
      severity: 'high',
      source: body.source || 'crisis_modal_escalation',
    });

    const cleanContact =
      typeof body.optionalContact === 'string' ? body.optionalContact.trim().slice(0, 80) : '';

    let callbackRequest = null;
    if (body.alsoRequestCallback || cleanContact) {
      const baseNote =
        'Student requested immediate anonymous counselor follow-up from the Tier 2 24/7 support protocol.';
      callbackRequest = await createStudentCounselorRequest({
        studentId: session.studentId,
        pseudonym: session.pseudonym,
        topic: 'Urgent Tier 2 Acute Support Request',
        preference: body.preference || 'Immediate On-Duty Counselor Outreach (Online / AGU PDRM)',
        moodLevel: 1,
        studentNote: cleanContact
          ? `${baseNote} [Optional Contact: ${cleanContact}]`.slice(0, 300)
          : baseNote,
        triggerSource: 'tier2_crisis',
      });
    }

    const res = NextResponse.json(
      { alert, deduplicated, callbackRequest, session },
      { status: 201 }
    );
    if (cookieToken) {
      res.cookies.set(
        STUDENT_COOKIE_NAME,
        cookieToken,
        getCookieOptions(SESSION_MAX_AGE_STUDENT_SEC)
      );
    }
    return res;
  } catch (err) {
    console.error('[POST /api/crisis-alerts]', err);
    return NextResponse.json(
      { error: 'Unable to dispatch anonymous counselor alert.' },
      { status: 500 }
    );
  }
}
