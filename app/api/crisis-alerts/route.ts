import { NextResponse } from 'next/server';
import { consentRequiredResponse } from '../../../lib/server/pilotGate';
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
import { parseContactConsent } from '../../../lib/contact';
import { TEST_TOOLS_ENABLED } from '../../../lib/featureFlags';

/**
 * POST /api/crisis-alerts
 * Dispatches a secure, pseudonymous Tier 2 acute distress alert to on-duty
 * campus counselors (no real name, student ID, or IP address stored).
 * Optionally also creates an urgent callback slot in the counselor triage queue.
 */
export async function POST(request: Request) {
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    if (!session.consentAcceptedAt) return consentRequiredResponse();
    const body = (await request.json().catch(() => ({}))) as {
      source?: string;
      alsoRequestCallback?: boolean;
      preference?: string;
      contactConsent?: boolean;
      contactName?: string;
      contactDetail?: string;
    };

    // A crisis alert must never be blocked by a form mistake: invalid contact
    // details are dropped (and reported back) while the alert still goes out.
    const parsedContact = parseContactConsent(body);
    const contact = parsedContact.contact ?? null;

    const { alert, deduplicated } = await createCrisisAlert({
      studentId: session.studentId,
      pseudonym: session.pseudonym,
      severity: 'high',
      // Only the known sources are accepted; demo previews only when test tools are on
      source:
        TEST_TOOLS_ENABLED && body.source === 'tier2_demo_preview'
          ? 'tier2_demo_preview'
          : 'crisis_modal_escalation',
    });

    let callbackRequest = null;
    if (body.alsoRequestCallback || contact) {
      const baseNote =
        'Student requested immediate anonymous counselor follow-up from the Tier 2 24/7 support protocol.';
      callbackRequest = await createStudentCounselorRequest({
        studentId: session.studentId,
        pseudonym: session.pseudonym,
        topic: 'Urgent Tier 2 Acute Support Request',
        preference: body.preference || 'Immediate On-Duty Counselor Outreach (Online / AGU PDRM)',
        moodLevel: 1,
        studentNote: baseNote,
        triggerSource: 'tier2_crisis',
        contact,
      });
    }

    const res = NextResponse.json(
      { alert, deduplicated, callbackRequest, session, contactError: parsedContact.error ?? null },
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
