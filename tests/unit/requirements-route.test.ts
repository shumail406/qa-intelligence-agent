import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  requirementFindMany: vi.fn(),
  requirementFindUnique: vi.fn(),
  requirementDelete: vi.fn(),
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
      requirement: {
        findMany: mocks.requirementFindMany,
        findUnique: mocks.requirementFindUnique,
        delete: mocks.requirementDelete,
      },
    },
  };
});

import { GET as listGET } from '@/app/api/requirements/route';
import { GET, DELETE } from '@/app/api/requirements/[id]/route';
import { AuthenticationError } from '@/lib/auth/session';

const OWNER_CTX = {
  workspaceId: 'ws_1',
  userId: 'u_1',
  role: 'OWNER' as const,
  platformRole: 'USER' as const,
};
const MEMBER_CTX = { ...OWNER_CTX, role: 'MEMBER' as const };

const req = new Request('http://test.local/api/requirements/r_1');

function requirementRow(workspaceId: string) {
  return {
    id: 'r_1',
    projectId: 'p_1',
    refCode: 'REQ-001',
    title: 'Title',
    description: 'Desc',
    category: 'Functional',
    priority: 'HIGH',
    project: { id: 'p_1', name: 'Project', workspaceId },
    document: null,
    scenarios: [],
    testCases: [],
    risks: [],
  };
}

describe('/api/requirements GET', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.requirementFindMany.mockReset();
  });

  it('scopes the list to the caller workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.requirementFindMany.mockResolvedValue([]);
    const res = await listGET(new Request('http://test.local/api/requirements'));
    expect(res.status).toBe(200);
    const callArg = mocks.requirementFindMany.mock.calls[0][0];
    expect(callArg.where).toEqual({ project: { workspaceId: 'ws_1' } });
  });

  it('narrows to a projectId filter when provided', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.requirementFindMany.mockResolvedValue([]);
    await listGET(new Request('http://test.local/api/requirements?projectId=p_1'));
    const callArg = mocks.requirementFindMany.mock.calls[0][0];
    expect(callArg.where).toEqual({
      project: { workspaceId: 'ws_1' },
      projectId: 'p_1',
    });
  });

  it('returns 401 when unauthenticated', async () => {
    mocks.requireWorkspace.mockRejectedValue(new AuthenticationError());
    const res = await listGET(new Request('http://test.local/api/requirements'));
    expect(res.status).toBe(401);
    expect(mocks.requirementFindMany).not.toHaveBeenCalled();
  });
});

describe('/api/requirements/[id] GET', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.requirementFindUnique.mockReset();
    mocks.requirementDelete.mockReset();
  });

  it('returns a requirement in the caller workspace without project workspaceId', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.requirementFindUnique.mockResolvedValue(requirementRow('ws_1'));
    const res = await GET(req, { params: { id: 'r_1' } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.requirement.project.workspaceId).toBeUndefined();
  });

  it('returns 404 for a requirement in another workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.requirementFindUnique.mockResolvedValue(requirementRow('ws_other'));
    const res = await GET(req, { params: { id: 'r_1' } });
    expect(res.status).toBe(404);
  });

  it('returns 404 when the requirement is unknown', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.requirementFindUnique.mockResolvedValue(null);
    const res = await GET(req, { params: { id: 'r_missing' } });
    expect(res.status).toBe(404);
  });
});

describe('/api/requirements/[id] DELETE', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.requirementFindUnique.mockReset();
    mocks.requirementDelete.mockReset();
  });

  it('rejects a plain MEMBER with 403', async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER_CTX);
    const res = await DELETE(req, { params: { id: 'r_1' } });
    expect(res.status).toBe(403);
    expect(mocks.requirementFindUnique).not.toHaveBeenCalled();
    expect(mocks.requirementDelete).not.toHaveBeenCalled();
  });

  it('allows an OWNER to delete a requirement in their workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.requirementFindUnique.mockResolvedValue({
      id: 'r_1',
      project: { workspaceId: 'ws_1' },
    });
    mocks.requirementDelete.mockResolvedValue({ id: 'r_1' });
    const res = await DELETE(req, { params: { id: 'r_1' } });
    expect(res.status).toBe(200);
    expect(mocks.requirementDelete).toHaveBeenCalledWith({ where: { id: 'r_1' } });
  });

  it('refuses to delete a cross-workspace requirement (404)', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.requirementFindUnique.mockResolvedValue({
      id: 'r_1',
      project: { workspaceId: 'ws_other' },
    });
    const res = await DELETE(req, { params: { id: 'r_1' } });
    expect(res.status).toBe(404);
    expect(mocks.requirementDelete).not.toHaveBeenCalled();
  });
});
