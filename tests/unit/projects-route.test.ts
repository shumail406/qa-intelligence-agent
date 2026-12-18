import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  projectFindMany: vi.fn(),
  projectCreate: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: () => ({ getAll: () => [], set: () => {} }),
}));
vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(),
  createBrowserClient: vi.fn(),
}));
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn() }));

vi.mock('@/lib/auth/workspace', async () => {
  const actual = await vi.importActual<typeof import('@/lib/auth/workspace')>(
    '@/lib/auth/workspace',
  );
  return { ...actual, requireWorkspace: mocks.requireWorkspace };
});

vi.mock('@/lib/db', async () => {
  const actual = await vi.importActual<typeof import('@/lib/db')>('@/lib/db');
  return {
    ...actual,
    prisma: {
      auditLog: { create: vi.fn() },
      project: {
        findMany: mocks.projectFindMany,
        create: mocks.projectCreate,
      },
    },
  };
});

import { GET, POST } from '@/app/api/projects/route';
import { AuthenticationError } from '@/lib/auth/session';

const OWNER_CTX = {
  workspaceId: 'ws_1',
  userId: 'u_1',
  role: 'OWNER' as const,
  platformRole: 'USER' as const,
};

describe('/api/projects GET', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.projectFindMany.mockReset();
  });

  it('scopes the findMany query to the caller workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.projectFindMany.mockResolvedValue([]);
    const res = await GET();
    expect(res.status).toBe(200);
    const callArg = mocks.projectFindMany.mock.calls[0][0];
    expect(callArg.where).toEqual({ workspaceId: 'ws_1' });
  });

  it('returns 401 when unauthenticated', async () => {
    mocks.requireWorkspace.mockRejectedValue(new AuthenticationError());
    const res = await GET();
    expect(res.status).toBe(401);
    expect(mocks.projectFindMany).not.toHaveBeenCalled();
  });
});

describe('/api/projects POST', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.projectCreate.mockReset();
  });

  function post(body: unknown) {
    return new NextRequest('http://test.local/api/projects', {
      method: 'POST',
      body: body == null ? undefined : JSON.stringify(body),
    });
  }

  it('creates a project in the caller workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.projectCreate.mockResolvedValue({
      id: 'p_1',
      name: 'My App',
      description: null,
      workspaceId: 'ws_1',
    });
    const res = await POST(post({ name: 'My App' }));
    expect(res.status).toBe(200);
    const callArg = mocks.projectCreate.mock.calls[0][0];
    expect(callArg.data).toEqual({
      name: 'My App',
      description: undefined,
      workspaceId: 'ws_1',
    });
  });

  it('returns 400 on invalid body', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    const res = await POST(post({ name: '' }));
    expect(res.status).toBe(400);
    expect(mocks.projectCreate).not.toHaveBeenCalled();
  });
});
