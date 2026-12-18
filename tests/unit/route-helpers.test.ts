import { describe, it, expect, vi } from 'vitest';

vi.mock('next/headers', () => ({
  cookies: () => ({ getAll: () => [], set: () => {} }),
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(),
  createBrowserClient: vi.fn(),
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(),
}));

import { authErrorResponse } from '@/lib/auth/route-helpers';
import { AuthenticationError } from '@/lib/auth/session';
import { WorkspaceAuthorizationError } from '@/lib/db';
import { SupabaseConfigError } from '@/lib/auth/supabase-server';
import { RateLimitError } from '@/lib/rate-limit';

describe('authErrorResponse', () => {
  it('returns 401 for AuthenticationError', async () => {
    const res = authErrorResponse(new AuthenticationError());
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'authentication required' });
  });

  it('returns 403 "forbidden" for a 403 WorkspaceAuthorizationError', async () => {
    const res = authErrorResponse(
      new WorkspaceAuthorizationError('resource not found', 403),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'forbidden' });
  });

  it('returns 400 with the original message for a 400 ambiguity error', async () => {
    const res = authErrorResponse(
      new WorkspaceAuthorizationError('workspace must be specified', 400),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'workspace must be specified' });
  });

  it('returns 404 "not found" for a 404 WorkspaceAuthorizationError', async () => {
    const res = authErrorResponse(new WorkspaceAuthorizationError('not found', 404));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not found' });
  });

  it('returns 429 with Retry-After for a rate limit error', async () => {
    const res = authErrorResponse(new RateLimitError(25_000));
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('25');
    expect(await res.json()).toEqual({
      error: 'too many AI requests; retry in 25s',
    });
  });

  it('returns 503 for a Supabase configuration error', async () => {
    const res = authErrorResponse(
      new SupabaseConfigError('NEXT_PUBLIC_SUPABASE_URL is not set'),
    );
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'auth not configured' });
  });

  it('returns 500 for an unknown error', async () => {
    // Silence the console.error the helper emits for unknown errors.
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = authErrorResponse(new Error('surprise'));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'internal error' });
    spy.mockRestore();
  });
});
