import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  memberFindMany: vi.fn(),
  userFindUnique: vi.fn(),
  ensureUserWorkspace: vi.fn(),
  ensureWorkspaceSlug: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: () => ({ getAll: () => [], set: () => {} }),
  headers: () => ({ get: () => undefined }),
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(),
  createBrowserClient: vi.fn(),
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(),
}));

vi.mock('@/lib/auth/session', async () => {
  const actual = await vi.importActual<typeof import('@/lib/auth/session')>(
    '@/lib/auth/session',
  );
  return { ...actual, requireSession: mocks.requireSession };
});

vi.mock('@/lib/auth/ensure-workspace', () => ({
  ensureUserWorkspace: mocks.ensureUserWorkspace,
  ensureWorkspaceSlug: mocks.ensureWorkspaceSlug,
}));

vi.mock('@/lib/db', async () => {
  const actual = await vi.importActual<typeof import('@/lib/db')>('@/lib/db');
  return {
    ...actual,
    prisma: {
      workspaceMember: { findMany: mocks.memberFindMany },
      user: { findUnique: mocks.userFindUnique },
    },
  };
});

import { GET } from '@/app/api/workspaces/route';

describe('GET /api/workspaces', () => {
  beforeEach(() => {
    mocks.requireSession.mockReset().mockResolvedValue({
      userId: 'u_1',
      email: 'dev@local',
    });
    mocks.memberFindMany.mockReset();
    mocks.userFindUnique.mockReset().mockResolvedValue({ role: 'USER' });
    mocks.ensureUserWorkspace.mockReset();
    mocks.ensureWorkspaceSlug.mockReset().mockImplementation(
      async (w: { id: string; name: string; slug?: string | null }) =>
        w.slug ?? `${w.name.toLowerCase().replace(/\s+/g, '-')}-slug`,
    );
  });

  it('returns the user memberships with their slugs', async () => {
    mocks.memberFindMany.mockResolvedValue([
      {
        role: 'OWNER',
        workspace: { id: 'ws_1', name: 'Acme', slug: 'acme' },
      },
    ]);
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      platformRole: 'USER',
      workspaces: [
        { id: 'ws_1', name: 'Acme', slug: 'acme', role: 'OWNER' },
      ],
    });
  });

  it('flags PLATFORM_ADMIN users', async () => {
    mocks.memberFindMany.mockResolvedValue([
      {
        role: 'OWNER',
        workspace: { id: 'ws_1', name: 'Acme', slug: 'acme' },
      },
    ]);
    mocks.userFindUnique.mockResolvedValue({ role: 'PLATFORM_ADMIN' });
    const res = await GET();
    const body = await res.json();
    expect(body.platformRole).toBe('PLATFORM_ADMIN');
  });

  it('lazily assigns a slug to a workspace that lacks one', async () => {
    mocks.memberFindMany.mockResolvedValue([
      {
        role: 'OWNER',
        workspace: { id: 'ws_old', name: 'Old Team', slug: null },
      },
    ]);
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.workspaces).toEqual([
      { id: 'ws_old', name: 'Old Team', slug: 'old-team-slug', role: 'OWNER' },
    ]);
    expect(mocks.ensureWorkspaceSlug).toHaveBeenCalledWith({
      id: 'ws_old',
      name: 'Old Team',
      slug: null,
    });
  });

  it('ensures a workspace when the user has none yet', async () => {
    mocks.memberFindMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          role: 'OWNER',
          workspace: { id: 'ws_new', name: 'New', slug: 'new' },
        },
      ]);
    mocks.ensureUserWorkspace.mockResolvedValue({
      userId: 'u_1',
      workspaceId: 'ws_new',
      workspaceSlug: 'new',
      created: true,
    });
    const res = await GET();
    expect(mocks.ensureUserWorkspace).toHaveBeenCalledTimes(1);
    const body = await res.json();
    expect(body.workspaces).toHaveLength(1);
    expect(body.workspaces[0].slug).toBe('new');
  });
});
