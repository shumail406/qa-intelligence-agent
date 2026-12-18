import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  auditLogCreate: vi.fn(),
}));

vi.mock('@/lib/db', async () => {
  const actual = await vi.importActual<typeof import('@/lib/db')>('@/lib/db');
  return {
    ...actual,
    prisma: {
      auditLog: { create: mocks.auditLogCreate },
    },
  };
});

import { recordAudit } from '@/lib/audit';

const ACTOR = { workspaceId: 'ws_1', userId: 'u_1' };

describe('recordAudit', () => {
  beforeEach(() => {
    mocks.auditLogCreate.mockReset().mockResolvedValue({});
  });

  it('writes workspace, actor, action and resource with serialized metadata', async () => {
    await recordAudit(ACTOR, 'project.create', 'project', 'proj_1', {
      name: 'Demo',
    });
    expect(mocks.auditLogCreate).toHaveBeenCalledWith({
      data: {
        workspaceId: 'ws_1',
        actorId: 'u_1',
        action: 'project.create',
        resourceType: 'project',
        resourceId: 'proj_1',
        metadata: JSON.stringify({ name: 'Demo' }),
      },
    });
  });

  it('allows a null resource id and omits metadata when not provided', async () => {
    await recordAudit(ACTOR, 'settings.update', 'setting');
    expect(mocks.auditLogCreate).toHaveBeenCalledWith({
      data: {
        workspaceId: 'ws_1',
        actorId: 'u_1',
        action: 'settings.update',
        resourceType: 'setting',
        resourceId: null,
        metadata: null,
      },
    });
  });
});
