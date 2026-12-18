import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  projectFindUnique: vi.fn(),
  analysisFindFirst: vi.fn(),
  analysisCreate: vi.fn(),
  auditLogCreate: vi.fn(),
  consumeAiRateLimit: vi.fn(),
  buildProjectSummary: vi.fn(),
  generateProjectReport: vi.fn(),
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

vi.mock('@/lib/rate-limit', async () => {
  const actual = await vi.importActual<typeof import('@/lib/rate-limit')>(
    '@/lib/rate-limit',
  );
  return { ...actual, consumeAiRateLimit: mocks.consumeAiRateLimit };
});

vi.mock('@/lib/db', async () => {
  const actual = await vi.importActual<typeof import('@/lib/db')>('@/lib/db');
  return {
    ...actual,
    prisma: {
      auditLog: { create: mocks.auditLogCreate },
      project: { findUnique: mocks.projectFindUnique },
      analysis: {
        findFirst: mocks.analysisFindFirst,
        create: mocks.analysisCreate,
      },
    },
  };
});

vi.mock('@/lib/reports/summary', () => ({
  buildProjectSummary: mocks.buildProjectSummary,
}));

vi.mock('@/lib/ai/modules/report-generator', () => ({
  generateProjectReport: mocks.generateProjectReport,
}));

import { POST } from '@/app/api/projects/[id]/export/summary/route';
import { AuthenticationError } from '@/lib/auth/session';
import { RateLimitError } from '@/lib/rate-limit';

const OWNER_CTX = {
  workspaceId: 'ws_1',
  userId: 'u_1',
  role: 'OWNER' as const,
  platformRole: 'USER' as const,
};

const SUMMARY = {
  project: { id: 'p_1', name: 'Demo', description: null },
  totals: { documents: 1, requirements: 0, testCases: 0, scenarios: 0, risks: 0 },
  coveragePercent: 0,
  aiCoverageScore: null,
  aiCoverageSummary: null,
  avgClarity: null,
  avgReview: null,
  riskScore: 0,
  requirements: [],
};

const req = new Request('http://test.local/api/projects/p_1/export/summary', {
  method: 'POST',
});

describe('/api/projects/[id]/export/summary POST', () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.projectFindUnique.mockResolvedValue({ workspaceId: 'ws_1' });
    mocks.analysisFindFirst.mockResolvedValue(null);
    mocks.analysisCreate.mockResolvedValue({ id: 'an_1' });
    mocks.consumeAiRateLimit.mockReturnValue({ remaining: 7 });
    mocks.buildProjectSummary.mockResolvedValue(SUMMARY);
    mocks.generateProjectReport.mockResolvedValue({ summary: 'ok' });
  });

  it('returns 401 when unauthenticated', async () => {
    mocks.requireWorkspace.mockRejectedValue(new AuthenticationError());
    const res = await POST(req, { params: { id: 'p_1' } });
    expect(res.status).toBe(401);
    expect(mocks.buildProjectSummary).not.toHaveBeenCalled();
  });

  it('returns 404 for a project in another workspace', async () => {
    mocks.projectFindUnique.mockResolvedValue({ workspaceId: 'ws_other' });
    const res = await POST(req, { params: { id: 'p_1' } });
    expect(res.status).toBe(404);
    expect(mocks.consumeAiRateLimit).not.toHaveBeenCalled();
    expect(mocks.generateProjectReport).not.toHaveBeenCalled();
  });

  it('returns 429 and skips AI when rate limited', async () => {
    mocks.consumeAiRateLimit.mockImplementation(() => {
      throw new RateLimitError(5_000);
    });
    const res = await POST(req, { params: { id: 'p_1' } });
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('5');
    expect(mocks.generateProjectReport).not.toHaveBeenCalled();
  });

  it('generates the report, persists analysis, and audits the action', async () => {
    const res = await POST(req, { params: { id: 'p_1' } });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ report: { summary: 'ok' } });
    expect(mocks.consumeAiRateLimit).toHaveBeenCalledWith('u_1', 'ws_1');
    expect(mocks.analysisCreate).toHaveBeenCalledWith({
      data: {
        projectId: 'p_1',
        kind: 'summary',
        payload: JSON.stringify({ summary: 'ok' }),
      },
    });
    expect(mocks.auditLogCreate).toHaveBeenCalledWith({
      data: {
        workspaceId: 'ws_1',
        actorId: 'u_1',
        action: 'project.summary',
        resourceType: 'project',
        resourceId: 'p_1',
        metadata: JSON.stringify({ analysisId: 'an_1' }),
      },
    });
  });
});
