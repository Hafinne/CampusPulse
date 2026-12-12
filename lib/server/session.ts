import { cookies } from 'next/headers';
import {
  COUNSELOR_COOKIE_NAME,
  CounselorTokenPayload,
  deriveSaltedIdentity,
  generateRecoveryCode,
  signSessionToken,
  STUDENT_COOKIE_NAME,
  StudentTokenPayload,
  verifySessionToken,
} from './crypto';
import { getStorageMode, upsertAnonymousStudent } from './repository';
import { StudentSessionInfo } from '../types';

const THIRTY_DAYS_MS = 1000 * 60 * 60 * 24 * 30;
const TWELVE_HOURS_MS = 1000 * 60 * 60 * 12;

export function getCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

export async function getStudentSession(): Promise<StudentTokenPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(STUDENT_COOKIE_NAME)?.value;
  return verifySessionToken<StudentTokenPayload>(raw, 'student');
}

/**
 * Ensures the requesting browser has a valid anonymous student session.
 * If none exists yet, zero-friction auto-provisions a new cryptographic
 * recovery code + server-salted UUID, persists the anonymous student record,
 * and sets a signed HTTP-only cookie.
 */
export async function getOrCreateStudentSession(): Promise<{
  session: StudentSessionInfo;
  cookieToken?: string;
}> {
  const existing = await getStudentSession();
  if (existing) {
    // Ensure student record exists in current backend (e.g. after switching local -> Supabase)
    const row = await upsertAnonymousStudent({
      id: existing.studentId,
      pseudonym: existing.pseudonym,
      cohort: existing.cohort,
    });
    return {
      session: {
        studentId: existing.studentId,
        pseudonym: existing.pseudonym,
        cohort: existing.cohort,
        storageMode: getStorageMode(),
        consentAcceptedAt: row.consent_accepted_at,
      },
    };
  }

  const recoveryCode = generateRecoveryCode();
  const { saltedUuid, pseudonym } = deriveSaltedIdentity(recoveryCode);
  const cohort = 'GLB300-2026';

  const row = await upsertAnonymousStudent({ id: saltedUuid, pseudonym, cohort });

  const payload: StudentTokenPayload = {
    role: 'student',
    studentId: saltedUuid,
    pseudonym,
    cohort,
    exp: Date.now() + THIRTY_DAYS_MS,
  };
  const cookieToken = signSessionToken(payload);

  return {
    session: {
      studentId: saltedUuid,
      pseudonym,
      cohort,
      storageMode: getStorageMode(),
      consentAcceptedAt: row.consent_accepted_at,
      recoveryCode,
    },
    cookieToken,
  };
}

export function createStudentSessionToken(input: {
  studentId: string;
  pseudonym: string;
  cohort: string;
}): string {
  const payload: StudentTokenPayload = {
    role: 'student',
    studentId: input.studentId,
    pseudonym: input.pseudonym,
    cohort: input.cohort,
    exp: Date.now() + THIRTY_DAYS_MS,
  };
  return signSessionToken(payload);
}

export async function getCounselorSession(): Promise<CounselorTokenPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(COUNSELOR_COOKIE_NAME)?.value;
  return verifySessionToken<CounselorTokenPayload>(raw, 'counselor');
}

export function createCounselorSessionToken(input: {
  counselorId: string;
  displayName: string;
  authMode: 'supabase' | 'passcode';
}): string {
  const payload: CounselorTokenPayload = {
    role: 'counselor',
    counselorId: input.counselorId,
    displayName: input.displayName,
    authMode: input.authMode,
    exp: Date.now() + TWELVE_HOURS_MS,
  };
  return signSessionToken(payload);
}

export const SESSION_MAX_AGE_STUDENT_SEC = Math.floor(THIRTY_DAYS_MS / 1000);
export const SESSION_MAX_AGE_COUNSELOR_SEC = Math.floor(TWELVE_HOURS_MS / 1000);
