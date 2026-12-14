import { z } from 'zod';

export const priorityEnum = z.enum(['critical', 'high', 'medium', 'low']);
export const requirementCategoryEnum = z.enum([
  'functional',
  'non-functional',
  'business',
  'security',
  'performance',
  'usability',
  'compatibility',
  'integration',
]);
export const scenarioTypeEnum = z.enum(['positive', 'negative', 'edge', 'boundary', 'security', 'performance']);
export const testTypeEnum = z.enum(['functional', 'regression', 'smoke', 'integration', 'e2e', 'api', 'ui', 'performance', 'security']);
export const severityEnum = z.enum(['critical', 'high', 'medium', 'low']);
export const likelihoodEnum = z.enum(['rare', 'unlikely', 'possible', 'likely', 'almost-certain']);

export const extractedRequirement = z.object({
  refCode: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  category: requirementCategoryEnum,
  priority: priorityEnum,
  source: z.string().optional(),
});
export type ExtractedRequirement = z.infer<typeof extractedRequirement>;

export const extractedRequirementsResponse = z.object({
  requirements: z.array(extractedRequirement).min(0).max(200),
  summary: z.string().optional(),
});

export const clarityReport = z.object({
  score: z.number().int().min(0).max(100),
  issues: z
    .array(
      z.object({
        severity: z.enum(['info', 'warning', 'critical']),
        kind: z.string(),
        detail: z.string(),
        suggestion: z.string().optional(),
      }),
    )
    .max(50),
  summary: z.string(),
});
export type ClarityReport = z.infer<typeof clarityReport>;

export const scenarioOutput = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  type: scenarioTypeEnum,
  priority: priorityEnum,
});
export const scenariosResponse = z.object({
  scenarios: z.array(scenarioOutput).min(0).max(30),
});

export const testCaseOutput = z.object({
  refCode: z.string().min(1),
  title: z.string().min(1),
  objective: z.string().min(1),
  preconditions: z.string(),
  steps: z.array(z.string().min(1)).min(1).max(30),
  expected: z.string().min(1),
  priority: priorityEnum,
  type: testTypeEnum,
});
export type TestCaseOutput = z.infer<typeof testCaseOutput>;
export const testCasesResponse = z.object({
  testCases: z.array(testCaseOutput).min(0).max(40),
});

export const reviewResult = z.object({
  score: z.number().int().min(0).max(100),
  issues: z
    .array(
      z.object({
        severity: z.enum(['info', 'warning', 'critical']),
        kind: z.string(),
        detail: z.string(),
      }),
    )
    .max(30),
});
export type ReviewResult = z.infer<typeof reviewResult>;

export const coverageReport = z.object({
  coveredRequirementIds: z.array(z.string()),
  gaps: z
    .array(
      z.object({
        requirementId: z.string(),
        requirementRef: z.string().optional(),
        missingArea: z.string(),
        severity: severityEnum,
        recommendedTests: z.array(z.string()).max(10),
      }),
    )
    .max(100),
  overallScore: z.number().int().min(0).max(100),
  summary: z.string(),
});
export type CoverageReport = z.infer<typeof coverageReport>;

export const riskItem = z.object({
  category: z.string(),
  severity: severityEnum,
  likelihood: likelihoodEnum,
  description: z.string(),
  mitigation: z.string(),
});
export const riskReport = z.object({
  risks: z.array(riskItem).max(50),
  overallRiskScore: z.number().int().min(0).max(100),
  summary: z.string(),
});
export type RiskReport = z.infer<typeof riskReport>;

export const projectReport = z.object({
  executiveSummary: z.string(),
  keyMetrics: z.object({
    totalRequirements: z.number().int(),
    totalTestCases: z.number().int(),
    coverageScore: z.number().int(),
    riskScore: z.number().int(),
  }),
  topRisks: z.array(z.string()).max(10),
  recommendations: z.array(z.string()).max(10),
});
export type ProjectReport = z.infer<typeof projectReport>;
