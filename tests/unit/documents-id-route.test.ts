import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  documentFindUnique: vi.fn(),
  documentDelete: vi.fn(),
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
        findUnique: mocks.documentFindUnique,
        delete: mocks.documentDelete,
      },
    },
  };
});

import { GET, DELETE } from '@/app/api/documents/[id]/route';
import { AuthenticationError } from '@/lib/auth/session';

const OWNER_CTX = {
  workspaceId: 'ws_1',
  userId: 'u_1',
  role: 'OWNER' as const,
  platformRole: 'USER' as const,
};
const MEMBER_CTX = { ...OWNER_CTX, role: 'MEMBER' as const };

const req = new Request('http://test.local/api/documents/d_1');

function docRow(workspaceId: string) {
  return {
    id: 'd_1',
    projectId: 'p_1',
    fileName: 'spec.md',
    mimeType: 'text/markdown',
    sizeBytes: 12,
    rawText: 'some extracted text',
    createdAt: new Date('2026-01-01'),
    project: { id: 'p_1', name: 'Project', workspaceId },
  };
}

describe('/api/documents/[id] GET', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.documentFindUnique.mockReset();
    mocks.documentDelete.mockReset();
  });

  it('returns the document without storedPath or project workspaceId', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.documentFindUnique.mockResolvedValue(docRow('ws_1'));
    const res = await GET(req, { params: { id: 'd_1' } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.document.storedPath).toBeUndefined();
    expect(body.document.project.workspaceId).toBeUndefined();
    expect(body.document.rawText).toBe('some extracted text');
  });

  it('returns 404 for a document in another workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.documentFindUnique.mockResolvedValue(docRow('ws_other'));
    const res = await GET(req, { params: { id: 'd_1' } });
    expect(res.status).toBe(404);
  });

  it('returns 404 when the document is unknown', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.documentFindUnique.mockResolvedValue(null);
    const res = await GET(req, { params: { id: 'd_missing' } });
    expect(res.status).toBe(404);
  });

  it('returns 401 when unauthenticated', async () => {
    mocks.requireWorkspace.mockRejectedValue(new AuthenticationError());
    const res = await GET(req, { params: { id: 'd_1' } });
    expect(res.status).toBe(401);
    expect(mocks.documentFindUnique).not.toHaveBeenCalled();
  });
});

describe('/api/documents/[id] DELETE', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.documentFindUnique.mockReset();
    mocks.documentDelete.mockReset();
  });

  it('rejects a plain MEMBER with 403', async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER_CTX);
    const res = await DELETE(req, { params: { id: 'd_1' } });
    expect(res.status).toBe(403);
    expect(mocks.documentFindUnique).not.toHaveBeenCalled();
    expect(mocks.documentDelete).not.toHaveBeenCalled();
  });

  it('allows an OWNER to delete a document in their workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.documentFindUnique.mockResolvedValue({
      id: 'd_1',
      storedPath: '/tmp/qa-intelligence-test-missing-file',
      project: { workspaceId: 'ws_1' },
    });
    mocks.documentDelete.mockResolvedValue({ id: 'd_1' });
    const res = await DELETE(req, { params: { id: 'd_1' } });
    expect(res.status).toBe(200);
    expect(mocks.documentDelete).toHaveBeenCalledWith({ where: { id: 'd_1' } });
  });

  it('refuses to delete a cross-workspace document (404)', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.documentFindUnique.mockResolvedValue({
      id: 'd_1',
      storedPath: '/tmp/qa-intelligence-test-missing-file',
      project: { workspaceId: 'ws_other' },
    });
    const res = await DELETE(req, { params: { id: 'd_1' } });
    expect(res.status).toBe(404);
    expect(mocks.documentDelete).not.toHaveBeenCalled();
  });
});
