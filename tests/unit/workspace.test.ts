import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  userFindUnique: vi.fn(),
  memberFindUnique: vi.fn(),
  memberFindMany: vi.fn(),
  workspaceFindUnique: vi.fn(),
  headersGet: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: () => ({ getAll: () => [], set: () => {} }),
  headers: () => ({ get: mocks.headersGet }),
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

vi.mock('@/lib/db', async () => {
  const actual = await vi.importActual<typeof import('@/lib/db')>('@/lib/db');
  return {
    ...actual,
    prisma: {
      user: { findUnique: mocks.userFindUnique },
      workspace: { findUnique: mocks.workspaceFindUnique },
      workspaceMember: {
        findUnique: mocks.memberFindUnique,
        findMany: mocks.memberFindMany,
      },
    },
  };
});

import {
  requireWorkspace,
  requireWorkspaceBySlug,
  requirePlatformAdmin,
  assertWorkspaceAdmin,
} from '@/lib/auth/workspace';
import { WorkspaceAuthorizationError } from '@/lib/db';

describe('requireWorkspace', () => {
  beforeEach(() => {
    mocks.requireSession.mockReset();
    mocks.userFindUnique.mockReset();
    mocks.memberFindUnique.mockReset();
    mocks.memberFindMany.mockReset();
    mocks.workspaceFindUnique.mockReset();
    mocks.headersGet.mockReset().mockReturnValue(undefined);

    mocks.requireSession.mockResolvedValue({ userId: 'u_1', email: 'dev@local' });
    mocks.userFindUnique.mockResolvedValue({ role: 'USER' });
  });

  it('returns ctx for an explicit workspaceId when the user is a member', async () => {
    mocks.memberFindUnique.mockResolvedValue({ role: 'OWNER' });
    const ctx = await requireWorkspace('ws_1');
    expect(ctx).toEqual({
      workspaceId: 'ws_1',
      userId: 'u_1',
      role: 'OWNER',
      platformRole: 'USER',
    });
  });

  it('throws 403 when non-member asks for a specific workspace', async () => {
    mocks.memberFindUnique.mockResolvedValue(null);
    await expect(requireWorkspace('ws_1')).rejects.toBeInstanceOf(
      WorkspaceAuthorizationError,
    );
    await expect(requireWorkspace('ws_1')).rejects.toMatchObject({ status: 403 });
  });

  it('lets a PLATFORM_ADMIN access any workspace even without membership', async () => {
    mocks.userFindUnique.mockResolvedValue({ role: 'PLATFORM_ADMIN' });
    mocks.memberFindUnique.mockResolvedValue(null);
    const ctx = await requireWorkspace('ws_other');
    expect(ctx).toEqual({
      workspaceId: 'ws_other',
      userId: 'u_1',
      role: 'MEMBER',
      platformRole: 'PLATFORM_ADMIN',
    });
  });

  it('picks the user’s single workspace when none is specified', async () => {
    mocks.memberFindMany.mockResolvedValue([
      { workspaceId: 'ws_only', role: 'OWNER' },
    ]);
    const ctx = await requireWorkspace();
    expect(ctx.workspaceId).toBe('ws_only');
    expect(ctx.role).toBe('OWNER');
  });

  it('throws 403 when the user has no memberships', async () => {
    mocks.memberFindMany.mockResolvedValue([]);
    await expect(requireWorkspace()).rejects.toMatchObject({ status: 403 });
  });

  it('throws 400 when the user has more than one workspace and none is specified', async () => {
    mocks.memberFindMany.mockResolvedValue([
      { workspaceId: 'ws_a', role: 'OWNER' },
      { workspaceId: 'ws_b', role: 'MEMBER' },
    ]);
    await expect(requireWorkspace()).rejects.toMatchObject({ status: 400 });
  });

  it('resolves the workspace from the x-workspace-slug request header', async () => {
    mocks.headersGet.mockImplementation((name: string) =>
      name === 'x-workspace-slug' ? 'acme' : undefined,
    );
    mocks.workspaceFindUnique.mockResolvedValue({ id: 'ws_slug', name: 'Acme' });
    mocks.memberFindUnique.mockResolvedValue({ role: 'ADMIN' });
    const ctx = await requireWorkspace();
    expect(ctx).toMatchObject({
      workspaceId: 'ws_slug',
      role: 'ADMIN',
      platformRole: 'USER',
    });
  });

  it('treats a foreign header slug as 404', async () => {
    mocks.headersGet.mockImplementation((name: string) =>
      name === 'x-workspace-slug' ? 'other' : undefined,
    );
    mocks.workspaceFindUnique.mockResolvedValue({ id: 'ws_other', name: 'Other' });
    mocks.memberFindUnique.mockResolvedValue(null);
    await expect(requireWorkspace()).rejects.toMatchObject({ status: 404 });
  });
});

describe('requireWorkspaceBySlug', () => {
  beforeEach(() => {
    mocks.requireSession.mockReset().mockResolvedValue({
      userId: 'u_1',
      email: 'dev@local',
    });
    mocks.userFindUnique.mockReset().mockResolvedValue({ role: 'USER' });
    mocks.workspaceFindUnique.mockReset();
    mocks.memberFindUnique.mockReset();
    mocks.headersGet.mockReset().mockReturnValue(undefined);
  });

  it('returns the slug and name for a member', async () => {
    mocks.workspaceFindUnique.mockResolvedValue({ id: 'ws_1', name: 'Acme' });
    mocks.memberFindUnique.mockResolvedValue({ role: 'OWNER' });
    await expect(requireWorkspaceBySlug('acme')).resolves.toMatchObject({
      workspaceId: 'ws_1',
      workspaceSlug: 'acme',
      workspaceName: 'Acme',
      role: 'OWNER',
    });
  });

  it('returns 404 for an unknown slug', async () => {
    mocks.workspaceFindUnique.mockResolvedValue(null);
    await expect(requireWorkspaceBySlug('missing')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('returns 404 for a workspace the caller does not belong to', async () => {
    mocks.workspaceFindUnique.mockResolvedValue({ id: 'ws_2', name: 'Other' });
    mocks.memberFindUnique.mockResolvedValue(null);
    await expect(requireWorkspaceBySlug('other')).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('requirePlatformAdmin', () => {
  beforeEach(() => {
    mocks.requireSession.mockReset().mockResolvedValue({
      userId: 'u_1',
      email: 'dev@local',
    });
    mocks.userFindUnique.mockReset();
  });

  it('returns the session for a PLATFORM_ADMIN', async () => {
    mocks.userFindUnique.mockResolvedValue({ role: 'PLATFORM_ADMIN' });
    await expect(requirePlatformAdmin()).resolves.toMatchObject({
      userId: 'u_1',
    });
  });

  it('returns 404 for a regular user', async () => {
    mocks.userFindUnique.mockResolvedValue({ role: 'USER' });
    await expect(requirePlatformAdmin()).rejects.toMatchObject({ status: 404 });
  });
});

describe('assertWorkspaceAdmin', () => {
  function ctx(overrides: {
    role?: 'OWNER' | 'ADMIN' | 'MEMBER';
    platformRole?: 'USER' | 'PLATFORM_ADMIN';
  } = {}) {
    return {
      workspaceId: 'ws_1',
      userId: 'u_1',
      role: overrides.role ?? 'MEMBER',
      platformRole: overrides.platformRole ?? 'USER',
    } as const;
  }

  it('allows an OWNER', () => {
    expect(() => assertWorkspaceAdmin(ctx({ role: 'OWNER' }))).not.toThrow();
  });

  it('allows an ADMIN', () => {
    expect(() => assertWorkspaceAdmin(ctx({ role: 'ADMIN' }))).not.toThrow();
  });

  it('allows a PLATFORM_ADMIN even when workspace role is MEMBER', () => {
    expect(() =>
      assertWorkspaceAdmin(
        ctx({ role: 'MEMBER', platformRole: 'PLATFORM_ADMIN' }),
      ),
    ).not.toThrow();
  });

  it('throws 403 for a plain MEMBER', () => {
    expect(() => assertWorkspaceAdmin(ctx({ role: 'MEMBER' }))).toThrowError(
      expect.objectContaining({ status: 403 }),
    );
  });
});
