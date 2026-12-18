import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  testCaseFindMany: vi.fn(),
  testCaseFindUnique: vi.fn(),
  testCaseDelete: vi.fn(),
  testCaseUpdate: vi.fn(),
  reviewTestCase: vi.fn(),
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
      testCase: {
        findMany: mocks.testCaseFindMany,
        findUnique: mocks.testCaseFindUnique,
        delete: mocks.testCaseDelete,
        update: mocks.testCaseUpdate,
      },
    },
  };
});

vi.mock('@/lib/ai/modules/test-case-reviewer', () => ({
  reviewTestCase: mocks.reviewTestCase,
}));

import { GET as listGET } from '@/app/api/test-cases/route';
import { GET, DELETE } from '@/app/api/test-cases/[id]/route';
import { POST as reviewPOST } from '@/app/api/test-cases/[id]/review/route';
import { AuthenticationError } from '@/lib/auth/session';

const OWNER_CTX = {
  workspaceId: 'ws_1',
  userId: 'u_1',
  role: 'OWNER' as const,
  platformRole: 'USER' as const,
};
const MEMBER_CTX = { ...OWNER_CTX, role: 'MEMBER' as const };

const req = new Request('http://test.local/api/test-cases/tc_1');

function testCaseRow(workspaceId: string) {
  return {
    id: 'tc_1',
    projectId: 'p_1',
    requirementId: 'r_1',
    refCode: 'TC-001',
    title: 'Title',
    objective: 'Objective',
    preconditions: 'None',
    stepsJson: JSON.stringify(['step 1', 'step 2']),
    expected: 'Expected',
    priority: 'HIGH',
    type: 'Functional',
    project: { id: 'p_1', name: 'Project', workspaceId },
    requirement: { id: 'r_1', refCode: 'REQ-001', title: 'Req' },
  };
}

describe('/api/test-cases GET', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.testCaseFindMany.mockReset();
    mocks.testCaseFindUnique.mockReset();
    mocks.testCaseDelete.mockReset();
    mocks.testCaseUpdate.mockReset();
    mocks.reviewTestCase.mockReset();
  });

  it('scopes the list to the caller workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.testCaseFindMany.mockResolvedValue([]);
    const res = await listGET(new Request('http://test.local/api/test-cases'));
    expect(res.status).toBe(200);
    const callArg = mocks.testCaseFindMany.mock.calls[0][0];
    expect(callArg.where).toEqual({ project: { workspaceId: 'ws_1' } });
  });

  it('narrows to a projectId filter when provided', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.testCaseFindMany.mockResolvedValue([]);
    await listGET(new Request('http://test.local/api/test-cases?projectId=p_1'));
    const callArg = mocks.testCaseFindMany.mock.calls[0][0];
    expect(callArg.where).toEqual({
      project: { workspaceId: 'ws_1' },
      projectId: 'p_1',
    });
  });

  it('returns 401 when unauthenticated', async () => {
    mocks.requireWorkspace.mockRejectedValue(new AuthenticationError());
    const res = await listGET(new Request('http://test.local/api/test-cases'));
    expect(res.status).toBe(401);
  });
});

describe('/api/test-cases/[id] GET', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.testCaseFindUnique.mockReset();
    mocks.testCaseDelete.mockReset();
  });

  it('returns a test case in the caller workspace with parsed steps and no workspaceId', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.testCaseFindUnique.mockResolvedValue(testCaseRow('ws_1'));
    const res = await GET(req, { params: { id: 'tc_1' } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.testCase.steps).toEqual(['step 1', 'step 2']);
    expect(body.testCase.project.workspaceId).toBeUndefined();
  });

  it('returns 404 for a test case in another workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.testCaseFindUnique.mockResolvedValue(testCaseRow('ws_other'));
    const res = await GET(req, { params: { id: 'tc_1' } });
    expect(res.status).toBe(404);
  });

  it('returns 404 when the test case is unknown', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.testCaseFindUnique.mockResolvedValue(null);
    const res = await GET(req, { params: { id: 'tc_missing' } });
    expect(res.status).toBe(404);
  });
});

describe('/api/test-cases/[id] DELETE', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.testCaseFindUnique.mockReset();
    mocks.testCaseDelete.mockReset();
  });

  it('rejects a plain MEMBER with 403', async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER_CTX);
    const res = await DELETE(req, { params: { id: 'tc_1' } });
    expect(res.status).toBe(403);
    expect(mocks.testCaseFindUnique).not.toHaveBeenCalled();
    expect(mocks.testCaseDelete).not.toHaveBeenCalled();
  });

  it('allows an OWNER to delete a test case in their workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.testCaseFindUnique.mockResolvedValue({
      id: 'tc_1',
      project: { workspaceId: 'ws_1' },
    });
    mocks.testCaseDelete.mockResolvedValue({ id: 'tc_1' });
    const res = await DELETE(req, { params: { id: 'tc_1' } });
    expect(res.status).toBe(200);
    expect(mocks.testCaseDelete).toHaveBeenCalledWith({ where: { id: 'tc_1' } });
  });

  it('refuses to delete a cross-workspace test case (404)', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.testCaseFindUnique.mockResolvedValue({
      id: 'tc_1',
      project: { workspaceId: 'ws_other' },
    });
    const res = await DELETE(req, { params: { id: 'tc_1' } });
    expect(res.status).toBe(404);
    expect(mocks.testCaseDelete).not.toHaveBeenCalled();
  });
});

describe('/api/test-cases/[id]/review POST', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.testCaseFindUnique.mockReset();
    mocks.reviewTestCase.mockReset();
    mocks.testCaseUpdate.mockReset();
  });

  it('returns 401 when unauthenticated', async () => {
    mocks.requireWorkspace.mockRejectedValue(new AuthenticationError());
    const res = await reviewPOST(req, { params: { id: 'tc_1' } });
    expect(res.status).toBe(401);
    expect(mocks.reviewTestCase).not.toHaveBeenCalled();
  });

  it('returns 404 for a test case in another workspace without calling AI', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.testCaseFindUnique.mockResolvedValue({
      ...testCaseRow('ws_other'),
      project: { workspaceId: 'ws_other' },
    });
    const res = await reviewPOST(req, { params: { id: 'tc_1' } });
    expect(res.status).toBe(404);
    expect(mocks.reviewTestCase).not.toHaveBeenCalled();
  });

  it('reviews a test case owned by the caller workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.testCaseFindUnique.mockResolvedValue({
      ...testCaseRow('ws_1'),
      project: { workspaceId: 'ws_1' },
    });
    mocks.reviewTestCase.mockResolvedValue({ score: 90, issues: [] });
    mocks.testCaseUpdate.mockResolvedValue({});
    const res = await reviewPOST(req, { params: { id: 'tc_1' } });
    expect(res.status).toBe(200);
    expect(mocks.reviewTestCase).toHaveBeenCalled();
    expect(mocks.testCaseUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'tc_1' },
        data: expect.objectContaining({ reviewScore: 90 }),
      }),
    );
  });
});
