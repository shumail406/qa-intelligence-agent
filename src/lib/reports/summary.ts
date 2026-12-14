import { prisma } from '@/lib/db';

export type ReportSummary = Awaited<ReturnType<typeof buildProjectSummary>>;

export async function buildProjectSummary(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      requirements: {
        include: {
          testCases: true,
          scenarios: true,
          risks: true,
        },
      },
      documents: true,
    },
  });
  if (!project) return null;

  const priorityCounts = countBy(project.requirements, (r) => r.priority);
  const categoryCounts = countBy(project.requirements, (r) => r.category);
  const typeCounts = countBy(
    project.requirements.flatMap((r) => r.testCases),
    (t) => t.type,
  );
  const severityCounts = countBy(
    project.requirements.flatMap((r) => r.risks),
    (r) => r.severity,
  );

  const totalRequirements = project.requirements.length;
  const totalTestCases = project.requirements.reduce((n, r) => n + r.testCases.length, 0);
  const totalScenarios = project.requirements.reduce((n, r) => n + r.scenarios.length, 0);
  const totalRisks = project.requirements.reduce((n, r) => n + r.risks.length, 0);
  const requirementsWithTests = project.requirements.filter((r) => r.testCases.length > 0).length;
  const coveragePercent = totalRequirements
    ? Math.round((requirementsWithTests / totalRequirements) * 100)
    : 0;

  const latestCoverage = await prisma.analysis.findFirst({
    where: { projectId: project.id, kind: 'coverage' },
    orderBy: { createdAt: 'desc' },
  });
  const aiCoverage = latestCoverage ? (JSON.parse(latestCoverage.payload) as { overallScore?: number; summary?: string }) : null;

  const avgClarity = avg(
    project.requirements.map((r) => r.clarityScore).filter((v): v is number => typeof v === 'number'),
  );
  const avgReview = avg(
    project.requirements
      .flatMap((r) => r.testCases)
      .map((t) => t.reviewScore)
      .filter((v): v is number => typeof v === 'number'),
  );

  const riskScore = computeRiskScore(project.requirements.flatMap((r) => r.risks));

  return {
    project: { id: project.id, name: project.name, description: project.description },
    totals: {
      documents: project.documents.length,
      requirements: totalRequirements,
      testCases: totalTestCases,
      scenarios: totalScenarios,
      risks: totalRisks,
    },
    coveragePercent,
    aiCoverageScore: aiCoverage?.overallScore ?? null,
    aiCoverageSummary: aiCoverage?.summary ?? null,
    avgClarity,
    avgReview,
    riskScore,
    priorityCounts,
    categoryCounts,
    testTypeCounts: typeCounts,
    riskSeverityCounts: severityCounts,
    requirements: project.requirements.map((r) => ({
      id: r.id,
      refCode: r.refCode,
      title: r.title,
      description: r.description,
      category: r.category,
      priority: r.priority,
      clarityScore: r.clarityScore,
      testCases: r.testCases.map((t) => ({
        id: t.id,
        refCode: t.refCode,
        title: t.title,
        objective: t.objective,
        preconditions: t.preconditions,
        steps: JSON.parse(t.stepsJson) as string[],
        expected: t.expected,
        priority: t.priority,
        type: t.type,
        reviewScore: t.reviewScore,
      })),
      risks: r.risks.map((rk) => ({
        category: rk.category,
        severity: rk.severity,
        likelihood: rk.likelihood,
        description: rk.description,
        mitigation: rk.mitigation,
      })),
    })),
  };
}

function countBy<T>(arr: T[], key: (t: T) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const item of arr) {
    const k = key(item);
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

function computeRiskScore(risks: Array<{ severity: string; likelihood: string }>): number {
  if (risks.length === 0) return 0;
  const sev = { critical: 100, high: 70, medium: 40, low: 15 } as const;
  const like = { 'almost-certain': 1.0, likely: 0.8, possible: 0.6, unlikely: 0.3, rare: 0.1 } as const;
  const scores = risks.map(
    (r) =>
      (sev[r.severity as keyof typeof sev] ?? 30) *
      (like[r.likelihood as keyof typeof like] ?? 0.5),
  );
  return Math.min(100, Math.round(Math.max(...scores)));
}
