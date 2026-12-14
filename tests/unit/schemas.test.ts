import { describe, it, expect } from 'vitest';
import {
  extractedRequirementsResponse,
  testCasesResponse,
  coverageReport,
  riskReport,
  clarityReport,
  reviewResult,
  projectReport,
} from '@/lib/ai/schemas';

describe('AI response schemas', () => {
  it('accepts a valid requirements payload', () => {
    const r = extractedRequirementsResponse.safeParse({
      requirements: [
        {
          refCode: 'REQ-001',
          title: 'User can log in',
          description: 'Registered users can authenticate with email/password.',
          category: 'functional',
          priority: 'high',
        },
      ],
      summary: 'One requirement found.',
    });
    expect(r.success).toBe(true);
  });

  it('rejects an invalid category', () => {
    const r = extractedRequirementsResponse.safeParse({
      requirements: [
        {
          refCode: 'REQ-001',
          title: 'x',
          description: 'y',
          category: 'nonsense',
          priority: 'high',
        },
      ],
    });
    expect(r.success).toBe(false);
  });

  it('accepts a test-case payload with optional preconditions', () => {
    const r = testCasesResponse.safeParse({
      testCases: [
        {
          refCode: 'TC-001',
          title: 'Login happy path',
          objective: 'Verify successful login.',
          preconditions: 'User exists.',
          steps: ['Open login page', 'Enter credentials', 'Submit'],
          expected: 'Dashboard is shown.',
          priority: 'high',
          type: 'functional',
        },
      ],
    });
    expect(r.success).toBe(true);
  });

  it('accepts a coverage report', () => {
    const r = coverageReport.safeParse({
      coveredRequirementIds: ['a', 'b'],
      gaps: [
        {
          requirementId: 'c',
          requirementRef: 'REQ-003',
          missingArea: 'No negative tests.',
          severity: 'high',
          recommendedTests: ['Invalid password', 'Locked account'],
        },
      ],
      overallScore: 67,
      summary: '67% covered.',
    });
    expect(r.success).toBe(true);
  });

  it('accepts a risk report', () => {
    const r = riskReport.safeParse({
      risks: [
        {
          category: 'security',
          severity: 'high',
          likelihood: 'possible',
          description: 'Brute-force risk',
          mitigation: 'Rate limit',
        },
      ],
      overallRiskScore: 65,
      summary: 'Medium-high risk.',
    });
    expect(r.success).toBe(true);
  });

  it('accepts clarity, review, and project-report schemas', () => {
    expect(
      clarityReport.safeParse({ score: 80, issues: [], summary: 'ok' }).success,
    ).toBe(true);
    expect(
      reviewResult.safeParse({ score: 90, issues: [] }).success,
    ).toBe(true);
    expect(
      projectReport.safeParse({
        executiveSummary: 'All good',
        keyMetrics: { totalRequirements: 1, totalTestCases: 2, coverageScore: 50, riskScore: 20 },
        topRisks: [],
        recommendations: [],
      }).success,
    ).toBe(true);
  });
});
