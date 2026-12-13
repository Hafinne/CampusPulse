import { createClient, SupabaseClient } from '@supabase/supabase-js';

let cachedAdminClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  // Local dev opt-out: keep localhost experiments out of the live pilot database
  if (process.env.CAMPUSPULSE_FORCE_LOCAL_DB === '1' && process.env.NODE_ENV !== 'production') {
    return false;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Boolean(
    url &&
      serviceKey &&
      !url.includes('YOUR_PROJECT_REF') &&
      !serviceKey.includes('your-supabase-') &&
      !serviceKey.startsWith('BURAYA_')
  );
}

/**
 * Server-only Supabase admin client (bypasses RLS strictly inside authenticated
 * Next.js Route Handlers after verifying signed HTTP-only session cookies).
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;

  if (!cachedAdminClient) {
    cachedAdminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );
  }

  return cachedAdminClient;
}

/**
 * Ephemeral Supabase anon client used strictly for verifying licensed counselor
 * email + password credentials against Supabase Auth.
 */
export function getSupabaseAuthClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey || url.includes('YOUR_PROJECT_REF')) return null;

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
