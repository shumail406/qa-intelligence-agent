import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  requirementFindUnique: vi.fn(),
  requirementUpdate: vi.fn(),
  scenarioDeleteMany: vi.fn(),
  scenarioCreate: vi.fn(),
  testCaseCount: vi.fn(),
  testCaseCreate: vi.fn(),
  riskItemDeleteMany: vi.fn(),
  riskItemCreate: vi.fn(),
  transaction: vi.fn(),
  validateClarity: vi.fn(),
  generateScenarios: vi.fn(),
  generateTestCases: vi.fn(),
  analyzeRisk: vi.fn(),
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
        findUnique: mocks.requirementFindUnique,
        update: mocks.requirementUpdate,
      },
      scenario: {
        deleteMany: mocks.scenarioDeleteMany,
        create: mocks.scenarioCreate,
      },
      testCase: {
        count: mocks.testCaseCount,
        create: mocks.testCaseCreate,
      },
      riskItem: {
        deleteMany: mocks.riskItemDeleteMany,
        create: mocks.riskItemCreate,
      },
      $transaction: mocks.transaction,
    },
  };
});

vi.mock('@/lib/ai/modules/clarity-validator', () => ({
  validateClarity: mocks.validateClarity,
}));
vi.mock('@/lib/ai/modules/scenario-generator', () => ({
  generateScenarios: mocks.generateScenarios,
}));
vi.mock('@/lib/ai/modules/test-case-generator', () => ({
  generateTestCases: mocks.generateTestCases,
}));
vi.mock('@/lib/ai/modules/risk-analyzer', () => ({
  analyzeRisk: mocks.analyzeRisk,
}));

import { POST as clarityPOST } from '@/app/api/requirements/[id]/clarity/route';
import { POST as scenariosPOST } from '@/app/api/requirements/[id]/scenarios/route';
import { POST as testCasesPOST } from '@/app/api/requirements/[id]/test-cases/route';
import { POST as risksPOST } from '@/app/api/requirements/[id]/risks/route';
import { AuthenticationError } from '@/lib/auth/session';

const OWNER_CTX = {
  workspaceId: 'ws_1',
  userId: 'u_1',
  role: 'OWNER' as const,
  platformRole: 'USER' as const,
};

const req = new Request('http://test.local/api/requirements/r_1/x', { method: 'POST' });

function requirementRow(workspaceId: string) {
  return {
    id: 'r_1',
    projectId: 'p_1',
    refCode: 'REQ-001',
    title: 'Title',
    description: 'Desc',
    category: 'Functional',
    priority: 'HIGH',
    scenarios: [],
    project: { workspaceId },
  };
}

const routes = [
  ['clarity', clarityPOST],
  ['scenarios', scenariosPOST],
  ['test-cases', testCasesPOST],
  ['risks', risksPOST],
] as const;

describe('requirement AI routes — auth and workspace guards', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.requirementFindUnique.mockReset();
    mocks.requirementUpdate.mockReset();
    mocks.validateClarity.mockReset();
    mocks.generateScenarios.mockReset();
    mocks.generateTestCases.mockReset();
    mocks.analyzeRisk.mockReset();
  });

  for (const [name, handler] of routes) {
    it(`${name}: returns 401 when unauthenticated`, async () => {
      mocks.requireWorkspace.mockRejectedValue(new AuthenticationError());
      const res = await handler(req, { params: { id: 'r_1' } });
      expect(res.status).toBe(401);
      expect(mocks.requirementFindUnique).not.toHaveBeenCalled();
    });

    it(`${name}: returns 404 for another workspace's requirement without calling AI`, async () => {
      mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
      mocks.requirementFindUnique.mockResolvedValue(requirementRow('ws_other'));
      const res = await handler(req, { params: { id: 'r_1' } });
      expect(res.status).toBe(404);
      expect(mocks.validateClarity).not.toHaveBeenCalled();
      expect(mocks.generateScenarios).not.toHaveBeenCalled();
      expect(mocks.generateTestCases).not.toHaveBeenCalled();
      expect(mocks.analyzeRisk).not.toHaveBeenCalled();
    });

    it(`${name}: returns 404 when the requirement is unknown`, async () => {
      mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
      mocks.requirementFindUnique.mockResolvedValue(null);
      const res = await handler(req, { params: { id: 'r_missing' } });
      expect(res.status).toBe(404);
    });
  }

  it('clarity: runs for an owned requirement and persists the score', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.requirementFindUnique.mockResolvedValue(requirementRow('ws_1'));
    mocks.validateClarity.mockResolvedValue({ score: 85, issues: [] });
    mocks.requirementUpdate.mockResolvedValue({});
    const res = await clarityPOST(req, { params: { id: 'r_1' } });
    expect(res.status).toBe(200);
    expect(mocks.validateClarity).toHaveBeenCalled();
    expect(mocks.requirementUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'r_1' },
        data: expect.objectContaining({ clarityScore: 85 }),
      }),
    );
  });
});
