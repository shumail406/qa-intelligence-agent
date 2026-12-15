import { NextResponse } from 'next/server';
import { WorkspaceAuthorizationError } from '@/lib/db';
import { AuthenticationError } from './session';
import { SupabaseConfigError } from './supabase-server';

/**
 * Translate known auth errors to generic HTTP responses. The bodies carry
 * only the status reason to avoid existence disclosure. Unknown errors
 * surface as 500.
 */
export function authErrorResponse(err: unknown): NextResponse {
  if (err instanceof AuthenticationError) {
    return NextResponse.json(
      { error: 'authentication required' },
      { status: 401 },
    );
  }
  if (err instanceof WorkspaceAuthorizationError) {
    const msg = err.status === 400 ? err.message : 'forbidden';
    return NextResponse.json({ error: msg }, { status: err.status });
  }
  if (err instanceof SupabaseConfigError) {
    console.error('[auth] supabase not configured:', err.message);
    return NextResponse.json(
      { error: 'auth not configured' },
      { status: 503 },
    );
  }
  console.error('[auth] unexpected error:', err);
  return NextResponse.json({ error: 'internal error' }, { status: 500 });
}
