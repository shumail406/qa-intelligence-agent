import { NextResponse } from 'next/server';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { recordAudit } from '@/lib/audit';
import { consumeAiRateLimit } from '@/lib/rate-limit';
import { buildProjectSummary } from '@/lib/reports/summary';
import { generateProjectReport } from '@/lib/ai/modules/report-generator';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

async function assertProjectInWorkspace(projectId: string) {
  const ctx = await requireWorkspace();
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { workspaceId: true },
  });
  assertWorkspaceOwns(project, ctx);
  return ctx;
}

export async function POST(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const ctx = await assertProjectInWorkspace(params.id);
    consumeAiRateLimit(ctx.userId, ctx.workspaceId);
    const summary = await buildProjectSummary(params.id);
    if (!summary) {
      return NextResponse.json({ error: 'not found' }, { status: 404 });
    }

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
          gaps?: Array<{
            requirementRef?: string;
            missingArea: string;
            severity: string;
          }>;
        }).gaps ?? [])
      : [];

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
    const analysis = await prisma.analysis.create({
      data: {
        projectId: params.id,
        kind: 'summary',
        payload: JSON.stringify(report),
      },
    });
    await recordAudit(ctx, 'project.summary', 'project', params.id, {
      analysisId: analysis.id,
    });
    return NextResponse.json({ report });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    await assertProjectInWorkspace(params.id);
    const latest = await prisma.analysis.findFirst({
      where: { projectId: params.id, kind: 'summary' },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({
      report: latest ? JSON.parse(latest.payload) : null,
      generatedAt: latest?.createdAt ?? null,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
