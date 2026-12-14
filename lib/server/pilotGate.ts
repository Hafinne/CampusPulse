import { NextResponse } from 'next/server';

/**
 * Pilot participation gate.
 * - PILOT_ACCESS_CODE (optional env): when set, the one-time onboarding asks for
 *   this short code (shared in class), so a forwarded link alone cannot join.
 * - Every data-writing student route requires accepted consent server-side,
 *   so the client-side onboarding modal cannot be skipped via direct API calls.
 */

export const DAILY_CHECKIN_LIMIT = 3;
export const CONSENT_REQUIRED_CODE = 'consent_required';

export function getPilotAccessCode(): string | null {
  const value = process.env.PILOT_ACCESS_CODE?.trim();
  return value ? value : null;
}

function normalize(code: string): string {
  return code.toUpperCase().replace(/[\s-]/g, '');
}

export function pilotCodeMatches(input: unknown): boolean {
  const expected = getPilotAccessCode();
  if (!expected) return true;
  return typeof input === 'string' && normalize(input) === normalize(expected);
}

export function consentRequiredResponse(): NextResponse {
  return NextResponse.json(
    {
      error: 'Please complete the one-time welcome step first.',
      code: CONSENT_REQUIRED_CODE,
    },
    { status: 403 }
  );
}
