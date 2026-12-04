import { NextResponse } from 'next/server';
import {
  COUNSELOR_COOKIE_NAME,
  getCounselorAccessCode,
  safeCompareSecret,
} from '../../../../lib/server/crypto';
import {
  createCounselorSessionToken,
  getCookieOptions,
  getCounselorSession,
  SESSION_MAX_AGE_COUNSELOR_SEC,
} from '../../../../lib/server/session';
import { getStorageMode } from '../../../../lib/server/repository';
import { getSupabaseAdmin, getSupabaseAuthClient } from '../../../../lib/server/supabase';

export async function GET() {
  const session = await getCounselorSession();
  const storageMode = getStorageMode();

  if (!session) {
    return NextResponse.json({
      authenticated: false,
      storageMode,
    });
  }

  return NextResponse.json({
    authenticated: true,
    displayName: session.displayName,
    authMode: session.authMode,
    storageMode,
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      mode?: 'passcode' | 'supabase';
      passcode?: string;
      email?: string;
      password?: string;
      displayName?: string;
    };

    const storageMode = getStorageMode();

    // Option A: Licensed Counselor Supabase Auth (Email + Password + `counselors` RBAC table)
    if (body.mode === 'supabase') {
      const authClient = getSupabaseAuthClient();
      const adminClient = getSupabaseAdmin();
      if (!authClient || !adminClient) {
        return NextResponse.json(
          { error: 'Supabase Auth is not configured yet. Use Institutional Access Code or configure .env.local.' },
          { status: 400 }
        );
      }

      if (!body.email || !body.password) {
        return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
      }

      const { data, error } = await authClient.auth.signInWithPassword({
        email: body.email.trim(),
        password: body.password,
      });

      if (error || !data.user) {
        return NextResponse.json({ error: 'Invalid counselor email or password.' }, { status: 401 });
      }

      // Verify user has counselor RBAC record
      const { data: counselorRow } = await adminClient
        .from('counselors')
        .select('user_id, display_name, role')
        .eq('user_id', data.user.id)
        .maybeSingle();

      if (!counselorRow) {
        return NextResponse.json(
          { error: 'Account is authenticated, but not authorized in the counselors RBAC registry.' },
          { status: 403 }
        );
      }

      const token = createCounselorSessionToken({
        counselorId: data.user.id,
        displayName: counselorRow.display_name || data.user.email || 'Campus Counselor',
        authMode: 'supabase',
      });

      const res = NextResponse.json({
        authenticated: true,
        displayName: counselorRow.display_name || data.user.email,
        authMode: 'supabase',
        storageMode,
      });
      res.cookies.set(
        COUNSELOR_COOKIE_NAME,
        token,
        getCookieOptions(SESSION_MAX_AGE_COUNSELOR_SEC)
      );
      return res;
    }

    // Option B: Institutional Counselor Access Code
    const expectedCode = getCounselorAccessCode();
    const provided = (body.passcode || '').trim();
    if (!provided || !safeCompareSecret(provided, expectedCode)) {
      return NextResponse.json(
        { error: 'Invalid institutional counselor access code.' },
        { status: 401 }
      );
    }

    const displayName = (body.displayName || '').trim().slice(0, 60) || 'On-Duty Campus Counselor';
    const token = createCounselorSessionToken({
      counselorId: 'institutional-passcode',
      displayName,
      authMode: 'passcode',
    });

    const res = NextResponse.json({
      authenticated: true,
      displayName,
      authMode: 'passcode',
      storageMode,
    });
    res.cookies.set(
      COUNSELOR_COOKIE_NAME,
      token,
      getCookieOptions(SESSION_MAX_AGE_COUNSELOR_SEC)
    );
    return res;
  } catch (err) {
    console.error('[POST /api/counselor/auth]', err);
    return NextResponse.json({ error: 'Authentication failed.' }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.delete(COUNSELOR_COOKIE_NAME);
  return res;
}
