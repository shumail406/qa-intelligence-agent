import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: () => ({
    getAll: () => [],
    set: () => {},
  }),
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(() => ({
    auth: { getUser: mocks.getUser },
  })),
  createBrowserClient: vi.fn(),
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(),
}));

import {
  getSession,
  requireSession,
  AuthenticationError,
} from '@/lib/auth/session';

describe('session helpers', () => {
  beforeAll(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  });

  beforeEach(() => {
    mocks.getUser.mockReset();
  });

  it('getSession returns the session when Supabase returns a user', async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { id: 'u_1', email: 'dev@local' } },
      error: null,
    });
    const session = await getSession();
    expect(session).toEqual({ userId: 'u_1', email: 'dev@local', name: null });
  });

  it('getSession lifts user_metadata.name into session.name', async () => {
    mocks.getUser.mockResolvedValue({
      data: {
        user: {
          id: 'u_1',
          email: 'dev@local',
          user_metadata: { name: '  Shumail  ' },
        },
      },
      error: null,
    });
    const session = await getSession();
    expect(session?.name).toBe('Shumail');
  });

  it('getSession falls back to null when user_metadata.name is blank', async () => {
    mocks.getUser.mockResolvedValue({
      data: {
        user: {
          id: 'u_1',
          email: 'dev@local',
          user_metadata: { name: '   ' },
        },
      },
      error: null,
    });
    const session = await getSession();
    expect(session?.name).toBeNull();
  });

  it('getSession returns null when Supabase reports an error', async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'JWT expired' },
    });
    expect(await getSession()).toBeNull();
  });

  it('getSession returns null when no user is present', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    expect(await getSession()).toBeNull();
  });

  it('getSession returns null when email is missing', async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { id: 'u_1' } },
      error: null,
    });
    expect(await getSession()).toBeNull();
  });

  it('requireSession returns the session when authenticated', async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { id: 'u_1', email: 'dev@local' } },
      error: null,
    });
    const session = await requireSession();
    expect(session.userId).toBe('u_1');
  });

  it('requireSession throws AuthenticationError(401) when signed out', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(requireSession()).rejects.toBeInstanceOf(AuthenticationError);
    await expect(requireSession()).rejects.toMatchObject({ status: 401 });
  });
});
