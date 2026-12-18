import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  projectFindUnique: vi.fn(),
  projectDelete: vi.fn(),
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
        findUnique: mocks.projectFindUnique,
        delete: mocks.projectDelete,
      },
    },
  };
});

import { GET, DELETE } from '@/app/api/projects/[id]/route';

const OWNER_CTX = {
  workspaceId: 'ws_1',
  userId: 'u_1',
  role: 'OWNER' as const,
  platformRole: 'USER' as const,
};
const MEMBER_CTX = { ...OWNER_CTX, role: 'MEMBER' as const };

const req = new Request('http://test.local/api/projects/p_1');

describe('/api/projects/[id] GET', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.projectFindUnique.mockReset();
    mocks.projectDelete.mockReset();
  });

  it('returns the project when it belongs to the caller workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.projectFindUnique.mockResolvedValue({
      id: 'p_1',
      name: 'Own',
      workspaceId: 'ws_1',
    });
    const res = await GET(req, { params: { id: 'p_1' } });
    expect(res.status).toBe(200);
  });

  it('returns 404 for a project in another workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.projectFindUnique.mockResolvedValue({
      id: 'p_1',
      name: 'Foreign',
      workspaceId: 'ws_other',
    });
    const res = await GET(req, { params: { id: 'p_1' } });
    // assertWorkspaceOwns surfaces both missing and foreign-workspace as 404
    // so the endpoint can't be used to enumerate project ids.
    expect(res.status).toBe(404);
  });

  it('returns 404 when the project id is unknown', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.projectFindUnique.mockResolvedValue(null);
    const res = await GET(req, { params: { id: 'p_missing' } });
    expect(res.status).toBe(404);
  });
});

describe('/api/projects/[id] DELETE', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.projectFindUnique.mockReset();
    mocks.projectDelete.mockReset();
  });

  it('rejects a plain MEMBER with 403', async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER_CTX);
    const res = await DELETE(req, { params: { id: 'p_1' } });
    expect(res.status).toBe(403);
    expect(mocks.projectDelete).not.toHaveBeenCalled();
  });

  it('allows an OWNER to delete their own project', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.projectFindUnique.mockResolvedValue({ workspaceId: 'ws_1' });
    mocks.projectDelete.mockResolvedValue({ id: 'p_1' });
    const res = await DELETE(req, { params: { id: 'p_1' } });
    expect(res.status).toBe(200);
    expect(mocks.projectDelete).toHaveBeenCalledWith({ where: { id: 'p_1' } });
  });

  it('refuses to delete a cross-workspace project (404)', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.projectFindUnique.mockResolvedValue({ workspaceId: 'ws_other' });
    const res = await DELETE(req, { params: { id: 'p_1' } });
    expect(res.status).toBe(404);
    expect(mocks.projectDelete).not.toHaveBeenCalled();
  });
});
