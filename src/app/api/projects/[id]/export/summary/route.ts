import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { buildProjectSummary } from '@/lib/reports/summary';
import { generateProjectReport } from '@/lib/ai/modules/report-generator';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const summary = await buildProjectSummary(params.id);
  if (!summary) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const topRisks = summary.requirements.flatMap((r) =>
    r.risks.map((rk) => ({
      category: rk.category,
      severity: rk.severity,
      description: `${r.refCode}: ${rk.description}`,
    })),
  );

  const coverage = await prisma.analysis.findFirst({
    where: { projectId: params.id, kind: 'coverage' },
    orderBy: { createdAt: 'desc' },
  });
  const gaps = coverage
    ? ((JSON.parse(coverage.payload) as {
        gaps?: Array<{ requirementRef?: string; missingArea: string; severity: string }>;
      }).gaps ?? [])
    : [];

  try {
    const report = await generateProjectReport({
      projectName: summary.project.name,
      totals: {
        requirements: summary.totals.requirements,
        testCases: summary.totals.testCases,
        scenarios: summary.totals.scenarios,
        documents: summary.totals.documents,
      },
      coverageScore: summary.aiCoverageScore ?? summary.coveragePercent,
      riskScore: summary.riskScore,
      topRisks,
      coverageGaps: gaps,
    });
    await prisma.analysis.create({
      data: { projectId: params.id, kind: 'summary', payload: JSON.stringify(report) },
    });
    return NextResponse.json({ report });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const latest = await prisma.analysis.findFirst({
    where: { projectId: params.id, kind: 'summary' },
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json({
    report: latest ? JSON.parse(latest.payload) : null,
    generatedAt: latest?.createdAt ?? null,
  });
}
