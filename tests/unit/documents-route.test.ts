import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  documentFindMany: vi.fn(),
  documentCreate: vi.fn(),
  projectFindUnique: vi.fn(),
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
      document: {
        findMany: mocks.documentFindMany,
        create: mocks.documentCreate,
      },
      project: {
        findUnique: mocks.projectFindUnique,
      },
    },
  };
});

import { GET, POST } from '@/app/api/documents/route';
import { AuthenticationError } from '@/lib/auth/session';

const OWNER_CTX = {
  workspaceId: 'ws_1',
  userId: 'u_1',
  role: 'OWNER' as const,
  platformRole: 'USER' as const,
};

describe('/api/documents GET', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.documentFindMany.mockReset();
  });

  it('scopes the list to the caller workspace and omits rawText/storedPath', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.documentFindMany.mockResolvedValue([]);
    const res = await GET(new Request('http://test.local/api/documents'));
    expect(res.status).toBe(200);
    const callArg = mocks.documentFindMany.mock.calls[0][0];
    expect(callArg.where).toEqual({ project: { workspaceId: 'ws_1' } });
    expect(callArg.select.rawText).toBeUndefined();
    expect(callArg.select.storedPath).toBeUndefined();
  });

  it('narrows to a projectId filter when provided', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.documentFindMany.mockResolvedValue([]);
    await GET(new Request('http://test.local/api/documents?projectId=p_1'));
    const callArg = mocks.documentFindMany.mock.calls[0][0];
    expect(callArg.where).toEqual({
      project: { workspaceId: 'ws_1' },
      projectId: 'p_1',
    });
  });

  it('returns 401 when unauthenticated', async () => {
    mocks.requireWorkspace.mockRejectedValue(new AuthenticationError());
    const res = await GET(new Request('http://test.local/api/documents'));
    expect(res.status).toBe(401);
    expect(mocks.documentFindMany).not.toHaveBeenCalled();
  });
});

describe('/api/documents POST', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.documentCreate.mockReset();
    mocks.projectFindUnique.mockReset();
  });

  function uploadReq(projectId: string) {
    const form = new FormData();
    form.append('projectId', projectId);
    form.append('file', new File(['hello world'], 'spec.md', { type: 'text/markdown' }));
    return new Request('http://test.local/api/documents', { method: 'POST', body: form });
  }

  it('returns 401 when unauthenticated', async () => {
    mocks.requireWorkspace.mockRejectedValue(new AuthenticationError());
    const res = await POST(uploadReq('p_1'));
    expect(res.status).toBe(401);
    expect(mocks.projectFindUnique).not.toHaveBeenCalled();
  });

  it('returns 404 when uploading into a project in another workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.projectFindUnique.mockResolvedValue({ id: 'p_other', workspaceId: 'ws_other' });
    const res = await POST(uploadReq('p_other'));
    expect(res.status).toBe(404);
    expect(mocks.documentCreate).not.toHaveBeenCalled();
  });

  it('returns 404 when the project does not exist', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.projectFindUnique.mockResolvedValue(null);
    const res = await POST(uploadReq('p_missing'));
    expect(res.status).toBe(404);
    expect(mocks.documentCreate).not.toHaveBeenCalled();
  });
});
