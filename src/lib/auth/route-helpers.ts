import { NextResponse } from 'next/server';
import { WorkspaceAuthorizationError } from '@/lib/db';
import { AuthenticationError } from './session';
import { SupabaseConfigError } from './supabase-server';
import { RateLimitError } from '@/lib/rate-limit';

/**
 * Translate known auth/limit errors to generic HTTP responses. The bodies
 * carry only the status reason to avoid existence disclosure. Unknown errors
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
    let msg: string;
    if (err.status === 400) msg = err.message;
    else if (err.status === 404) msg = 'not found';
    else msg = 'forbidden';
    return NextResponse.json({ error: msg }, { status: err.status });
  }
  if (err instanceof RateLimitError) {
    return NextResponse.json(
      { error: err.message },
      {
        status: 429,
        headers: { 'Retry-After': String(err.retryAfterSeconds) },
      },
    );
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
