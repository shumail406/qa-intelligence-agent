import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';

export class SupabaseConfigError extends Error {
  readonly status = 500;
  constructor(message: string) {
    super(message);
    this.name = 'SupabaseConfigError';
  }
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new SupabaseConfigError(`${name} is not set`);
  }
  return value;
}

/**
 * Server-side Supabase client bound to the incoming request's cookies.
 * Call from a Route Handler, Server Action, or Server Component. Cookie
 * writes are no-ops in RSC rendering, which is fine — the session is
 * refreshed on the next write-capable request.
 */
export function createSupabaseServerClient() {
  const url = requireEnv('NEXT_PUBLIC_SUPABASE_URL');
  const anonKey = requireEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY');
  const cookieStore = cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components can't set cookies; ignore.
        }
      },
    },
  });
}

/**
 * Service-role client for privileged server tasks (user mirror, admin
 * actions). Never expose this to the browser; it bypasses RLS.
 */
export function createSupabaseServiceRoleClient() {
  const url = requireEnv('NEXT_PUBLIC_SUPABASE_URL');
  const serviceKey = requireEnv('SUPABASE_SERVICE_ROLE_KEY');
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
