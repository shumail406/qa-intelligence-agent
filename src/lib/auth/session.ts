import { createSupabaseServerClient } from './supabase-server';

export class AuthenticationError extends Error {
  readonly status = 401;
  constructor(message = 'authentication required') {
    super(message);
    this.name = 'AuthenticationError';
  }
}

export type Session = {
  userId: string;
  email: string;
  name?: string | null;
};

/**
 * Resolve the current Supabase session on the server. Returns null if the
 * user is signed out or the token has lapsed. Does not throw.
 */
export async function getSession(): Promise<Session | null> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.id || !data.user.email) {
    return null;
  }
  const metadataName =
    typeof data.user.user_metadata?.name === 'string'
      ? data.user.user_metadata.name.trim() || null
      : null;
  return {
    userId: data.user.id,
    email: data.user.email,
    name: metadataName,
  };
}

/**
 * Same as getSession but throws AuthenticationError(401) when the caller
 * is signed out. Use at the top of route handlers.
 */
export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) throw new AuthenticationError();
  return session;
}
