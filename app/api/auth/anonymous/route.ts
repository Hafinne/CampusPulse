import { NextResponse } from 'next/server';
import {
  deriveSaltedIdentity,
  generateRecoveryCode,
  normalizeRecoveryCode,
  STUDENT_COOKIE_NAME,
} from '../../../../lib/server/crypto';
import {
  createStudentSessionToken,
  getCookieOptions,
  getOrCreateStudentSession,
  SESSION_MAX_AGE_STUDENT_SEC,
} from '../../../../lib/server/session';
import {
  findAnonymousStudent,
  getStorageMode,
  upsertAnonymousStudent,
} from '../../../../lib/server/repository';

export async function GET() {
  try {
    const { session, cookieToken } = await getOrCreateStudentSession();
    const res = NextResponse.json({ session });
    if (cookieToken) {
      res.cookies.set(
        STUDENT_COOKIE_NAME,
        cookieToken,
        getCookieOptions(SESSION_MAX_AGE_STUDENT_SEC)
      );
    }
    return res;
  } catch (err) {
    console.error('[GET /api/auth/anonymous]', err);
    return NextResponse.json(
      { error: 'Unable to initialize anonymous session.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: 'restore' | 'rotate';
      recoveryCode?: string;
    };

    if (body.action === 'restore') {
      const normalized = normalizeRecoveryCode(body.recoveryCode || '');
      if (!normalized) {
        return NextResponse.json(
          {
            error:
              'Invalid recovery code format. Expected format: CP-XXXX-XXXX-XXXX (letters & digits without 0/O/1/I/L).',
          },
          { status: 400 }
        );
      }

      const { saltedUuid, pseudonym } = deriveSaltedIdentity(normalized);
      const existing = await findAnonymousStudent(saltedUuid);
      const student = await upsertAnonymousStudent({
        id: saltedUuid,
        pseudonym,
        cohort: existing?.cohort || 'GLB300-2026',
      });

      const token = createStudentSessionToken({
        studentId: student.id,
        pseudonym: student.pseudonym,
        cohort: student.cohort,
      });

      const res = NextResponse.json({
        restored: true,
        existedBefore: Boolean(existing),
        session: {
          studentId: student.id,
          pseudonym: student.pseudonym,
          cohort: student.cohort,
          storageMode: getStorageMode(),
          recoveryCode: normalized,
        },
      });
      res.cookies.set(
        STUDENT_COOKIE_NAME,
        token,
        getCookieOptions(SESSION_MAX_AGE_STUDENT_SEC)
      );
      return res;
    }

    if (body.action === 'rotate') {
      const recoveryCode = generateRecoveryCode();
      const { saltedUuid, pseudonym } = deriveSaltedIdentity(recoveryCode);
      const cohort = 'GLB300-2026';

      await upsertAnonymousStudent({ id: saltedUuid, pseudonym, cohort });

      const token = createStudentSessionToken({
        studentId: saltedUuid,
        pseudonym,
        cohort,
      });

      const res = NextResponse.json({
        rotated: true,
        session: {
          studentId: saltedUuid,
          pseudonym,
          cohort,
          storageMode: getStorageMode(),
          recoveryCode,
        },
      });
      res.cookies.set(
        STUDENT_COOKIE_NAME,
        token,
        getCookieOptions(SESSION_MAX_AGE_STUDENT_SEC)
      );
      return res;
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  } catch (err) {
    console.error('[POST /api/auth/anonymous]', err);
    return NextResponse.json(
      { error: 'Unable to process anonymous token request.' },
      { status: 500 }
    );
  }
}
