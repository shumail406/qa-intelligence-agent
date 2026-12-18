import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  documentFindUnique: vi.fn(),
  requirementDeleteMany: vi.fn(),
  requirementCount: vi.fn(),
  requirementCreate: vi.fn(),
  transaction: vi.fn(),
  analyzeRequirements: vi.fn(),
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
      document: { findUnique: mocks.documentFindUnique },
      requirement: {
        deleteMany: mocks.requirementDeleteMany,
        count: mocks.requirementCount,
        create: mocks.requirementCreate,
      },
      $transaction: mocks.transaction,
    },
  };
});

vi.mock('@/lib/ai/modules/requirement-analyzer', () => ({
  analyzeRequirements: mocks.analyzeRequirements,
}));

import { POST } from '@/app/api/documents/[id]/analyze/route';
import { AuthenticationError } from '@/lib/auth/session';

const OWNER_CTX = {
  workspaceId: 'ws_1',
  userId: 'u_1',
  role: 'OWNER' as const,
  platformRole: 'USER' as const,
};

const req = new Request('http://test.local/api/documents/d_1/analyze', { method: 'POST' });

describe('/api/documents/[id]/analyze POST', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.documentFindUnique.mockReset();
    mocks.analyzeRequirements.mockReset();
    mocks.requirementDeleteMany.mockReset();
    mocks.requirementCount.mockReset();
    mocks.requirementCreate.mockReset();
    mocks.transaction.mockReset();
    mocks.transaction.mockImplementation(async (ops: unknown[]) => ops);
  });

  it('returns 401 when unauthenticated', async () => {
    mocks.requireWorkspace.mockRejectedValue(new AuthenticationError());
    const res = await POST(req, { params: { id: 'd_1' } });
    expect(res.status).toBe(401);
    expect(mocks.analyzeRequirements).not.toHaveBeenCalled();
  });

  it('returns 404 for a document in another workspace without calling AI', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.documentFindUnique.mockResolvedValue({
      id: 'd_1',
      projectId: 'p_1',
      rawText: 'x'.repeat(100),
      project: { workspaceId: 'ws_other' },
    });
    const res = await POST(req, { params: { id: 'd_1' } });
    expect(res.status).toBe(404);
    expect(mocks.analyzeRequirements).not.toHaveBeenCalled();
  });

  it('analyzes a document owned by the caller workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.documentFindUnique.mockResolvedValue({
      id: 'd_1',
      projectId: 'p_1',
      rawText: 'x'.repeat(100),
      project: { workspaceId: 'ws_1' },
    });
    mocks.analyzeRequirements.mockResolvedValue({
      summary: 'summary',
      requirements: [
        {
          refCode: 'REQ-001',
          title: 'Title',
          description: 'Desc',
          category: 'Functional',
          priority: 'HIGH',
          source: 'spec',
        },
      ],
    });
    mocks.requirementDeleteMany.mockResolvedValue({ count: 0 });
    mocks.requirementCount.mockResolvedValue(0);
    mocks.requirementCreate.mockResolvedValue({
      id: 'r_1',
      refCode: 'REQ-001',
      title: 'Title',
    });
    const res = await POST(req, { params: { id: 'd_1' } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.created).toBe(1);
    expect(mocks.requirementDeleteMany).toHaveBeenCalledWith({ where: { documentId: 'd_1' } });
  });
});
