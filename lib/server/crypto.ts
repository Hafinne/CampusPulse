import crypto from 'node:crypto';

export const STUDENT_COOKIE_NAME = 'cp_student_session';
export const COUNSELOR_COOKIE_NAME = 'cp_counselor_session';

const DEV_FALLBACK_SALT = 'campuspulse-dev-pseudonym-salt-change-in-production-2026';
const DEV_FALLBACK_SESSION_SECRET = 'campuspulse-dev-session-secret-change-in-production-2026';

// Unambiguous Base32-like alphabet (excludes 0, O, 1, I, L)
const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const DEV_FALLBACK_COUNSELOR_CODE = 'AGU-PDRM-2026';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

/**
 * Dev fallbacks are public (they are in this repo). In production a missing or
 * weak secret must fail loudly instead of silently using a known value.
 */
function requireSecret(name: string, minLength: number, devFallback: string): string {
  const value = process.env[name];
  if (value && value.length >= minLength && value !== devFallback) return value;
  if (IS_PRODUCTION) {
    throw new Error(
      `[CampusPulse] ${name} must be set to a private value (min ${minLength} chars) in production.`
    );
  }
  return value || devFallback;
}

function getPseudonymSalt(): string {
  return requireSecret('CAMPUSPULSE_PSEUDONYM_SALT', 32, DEV_FALLBACK_SALT);
}

function getSessionSecret(): string {
  return requireSecret('CAMPUSPULSE_SESSION_SECRET', 32, DEV_FALLBACK_SESSION_SECRET);
}

export function getCounselorAccessCode(): string {
  return requireSecret('COUNSELOR_ACCESS_CODE', 12, DEV_FALLBACK_COUNSELOR_CODE);
}

/**
 * Generates a high-entropy, human-readable anonymous recovery code:
 * e.g. "CP-7F4A-9B2K-3M8Q" (12 chars -> ~60 bits entropy).
 * The raw code is ONLY shown to the student once and NEVER stored in the DB.
 */
export function generateRecoveryCode(): string {
  const bytes = crypto.randomBytes(12);
  let chars = '';
  for (let i = 0; i < 12; i++) {
    chars += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  }
  return `CP-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

/**
 * Normalizes and validates a user-entered recovery code.
 * Accepts "CP-XXXX-XXXX-XXXX" or "CPXXXXXXXXXXXX" or "XXXX-XXXX-XXXX" (case-insensitive).
 */
export function normalizeRecoveryCode(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = cleaned.startsWith('CP') ? cleaned.slice(2) : cleaned;
  if (body.length !== 12) return null;
  for (const ch of body) {
    if (!RECOVERY_ALPHABET.includes(ch)) return null;
  }
  return `CP-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}`;
}

/**
 * Derives a deterministic, irreversible Server-Salted Cryptographic UUID
 * and human-friendly display pseudonym ("Student #XXXX") from a recovery code.
 * Uses HMAC-SHA256 with the server-side secret salt.
 */
export function deriveSaltedIdentity(recoveryCode: string): {
  saltedUuid: string;
  pseudonym: string;
} {
  const normalized = normalizeRecoveryCode(recoveryCode);
  if (!normalized) {
    throw new Error('Invalid recovery code format');
  }

  const digest = crypto
    .createHmac('sha256', getPseudonymSalt())
    .update(`campuspulse:v1:${normalized}`)
    .digest();

  // Format first 16 bytes into a valid RFC 4122 UUID (version 5, variant RFC 4122)
  const uuidBytes = Buffer.from(digest.subarray(0, 16));
  uuidBytes[6] = (uuidBytes[6] & 0x0f) | 0x50; // version 5
  uuidBytes[8] = (uuidBytes[8] & 0x3f) | 0x80; // variant 10xx

  const hex = uuidBytes.toString('hex');
  const saltedUuid = [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');

  // Short display label from separate digest bytes
  const shortTag = digest.subarray(16, 18).toString('hex').toUpperCase();
  const pseudonym = `Student #${shortTag}`;

  return { saltedUuid, pseudonym };
}

export interface StudentTokenPayload {
  role: 'student';
  studentId: string;
  pseudonym: string;
  cohort: string;
  exp: number;
}

export interface CounselorTokenPayload {
  role: 'counselor';
  counselorId: string;
  displayName: string;
  authMode: 'supabase' | 'passcode';
  exp: number;
}

export type SessionTokenPayload = StudentTokenPayload | CounselorTokenPayload;

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export function signSessionToken(payload: SessionTokenPayload): string {
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest();
  return `${encodedPayload}.${base64UrlEncode(signature)}`;
}

export function verifySessionToken<T extends SessionTokenPayload>(
  token: string | undefined | null,
  expectedRole: T['role']
): T | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, encodedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest();

  const expectedSigStr = base64UrlEncode(expectedSig);
  const actualBuf = Buffer.from(encodedSig);
  const expectedBuf = Buffer.from(expectedSigStr);

  if (actualBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(actualBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as SessionTokenPayload;
    if (!parsed || parsed.role !== expectedRole) return null;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed as T;
  } catch {
    return null;
  }
}

export function safeCompareSecret(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}
