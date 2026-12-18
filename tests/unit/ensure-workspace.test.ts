import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  recordAudit: vi.fn(),
  userUpsert: vi.fn(),
  memberFindFirst: vi.fn(),
  workspaceFindUnique: vi.fn(),
  workspaceUpdate: vi.fn(),
  workspaceCreate: vi.fn(),
}));

vi.mock('@/lib/audit', () => ({
  recordAudit: mocks.recordAudit,
}));

vi.mock('@/lib/db', async () => {
  const actual = await vi.importActual<typeof import('@/lib/db')>('@/lib/db');
  return {
    ...actual,
    prisma: {
      user: { upsert: mocks.userUpsert },
      workspace: {
        findUnique: mocks.workspaceFindUnique,
        update: mocks.workspaceUpdate,
        create: mocks.workspaceCreate,
      },
      workspaceMember: { findFirst: mocks.memberFindFirst },
    },
  };
});

import {
  ensureUserWorkspace,
  ensureWorkspaceSlug,
} from '@/lib/auth/ensure-workspace';

const SESSION = {
  userId: 'u_1',
  email: 'dev@example.com',
  name: 'Dev User',
};

describe('ensureWorkspaceSlug', () => {
  beforeEach(() => {
    mocks.workspaceFindUnique.mockReset();
    mocks.workspaceUpdate.mockReset();
  });

  it('returns an existing slug without writing', async () => {
    await expect(
      ensureWorkspaceSlug({ id: 'ws_1', name: 'Acme', slug: 'acme' }),
    ).resolves.toBe('acme');
    expect(mocks.workspaceUpdate).not.toHaveBeenCalled();
  });

  it('generates and persists a unique slug when missing', async () => {
    mocks.workspaceFindUnique
      .mockResolvedValueOnce({ id: 'other' })
      .mockResolvedValueOnce(null);
    await expect(
      ensureWorkspaceSlug({ id: 'ws_1', name: 'Acme', slug: null }),
    ).resolves.toBe('acme-2');
    expect(mocks.workspaceUpdate).toHaveBeenCalledWith({
      where: { id: 'ws_1' },
      data: { slug: 'acme-2' },
    });
  });

  it('recovers when a concurrent request claims the same slug', async () => {
    mocks.workspaceFindUnique.mockResolvedValue(null);
    const conflict = Object.assign(new Error('Unique constraint failed'), {
      code: 'P2002',
    });
    mocks.workspaceUpdate.mockRejectedValueOnce(conflict);
    await expect(
      ensureWorkspaceSlug({ id: 'ws_1', name: 'Acme', slug: null }),
    ).resolves.toBe('acme');
    expect(mocks.workspaceUpdate).toHaveBeenCalledTimes(2);
  });

  it('returns the slug another concurrent request already stored', async () => {
    mocks.workspaceFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ slug: 'acme' });
    const conflict = Object.assign(new Error('Unique constraint failed'), {
      code: 'P2002',
    });
    mocks.workspaceUpdate.mockRejectedValueOnce(conflict);
    await expect(
      ensureWorkspaceSlug({ id: 'ws_1', name: 'Acme', slug: null }),
    ).resolves.toBe('acme');
    expect(mocks.workspaceUpdate).toHaveBeenCalledTimes(1);
  });
});

describe('ensureUserWorkspace', () => {
  beforeEach(() => {
    mocks.recordAudit.mockReset().mockResolvedValue(undefined);
    mocks.userUpsert.mockReset();
    mocks.memberFindFirst.mockReset();
    mocks.workspaceFindUnique.mockReset();
    mocks.workspaceUpdate.mockReset();
    mocks.workspaceCreate.mockReset();
    mocks.userUpsert.mockResolvedValue({
      id: 'u_1',
      email: 'dev@example.com',
      name: null,
    });
  });

  it('backfills a slug on an existing membership without creating a workspace', async () => {
    mocks.memberFindFirst.mockResolvedValue({
      workspaceId: 'ws_1',
      workspace: { name: 'Acme', slug: null },
    });
    mocks.workspaceFindUnique.mockResolvedValue(null);
    mocks.workspaceUpdate.mockResolvedValue({});
    await expect(ensureUserWorkspace(SESSION)).resolves.toEqual({
      userId: 'u_1',
      workspaceId: 'ws_1',
      workspaceSlug: 'acme',
      created: false,
    });
    expect(mocks.workspaceCreate).not.toHaveBeenCalled();
    expect(mocks.workspaceUpdate).toHaveBeenCalledWith({
      where: { id: 'ws_1' },
      data: { slug: 'acme' },
    });
  });

  it('creates a workspace and audit entry for a brand-new user', async () => {
    mocks.memberFindFirst.mockResolvedValue(null);
    mocks.workspaceFindUnique.mockResolvedValue(null);
    mocks.workspaceCreate.mockResolvedValue({ id: 'ws_new' });
    await expect(ensureUserWorkspace(SESSION)).resolves.toEqual({
      userId: 'u_1',
      workspaceId: 'ws_new',
      workspaceSlug: 'devs-workspace',
      created: true,
    });
    expect(mocks.workspaceCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          slug: 'devs-workspace',
          ownerId: 'u_1',
        }),
      }),
    );
    expect(mocks.recordAudit).toHaveBeenCalledWith(
      { workspaceId: 'ws_new', userId: 'u_1' },
      'workspace.create',
      'workspace',
      'ws_new',
    );
  });
});
