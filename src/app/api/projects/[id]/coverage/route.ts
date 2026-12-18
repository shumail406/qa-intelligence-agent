import { NextResponse } from 'next/server';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { recordAudit } from '@/lib/audit';
import { consumeAiRateLimit } from '@/lib/rate-limit';
import { analyzeCoverage } from '@/lib/ai/modules/coverage-analyzer';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const ctx = await requireWorkspace();
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: { id: true, workspaceId: true },
    });
    assertWorkspaceOwns(project, ctx);

    const [requirements, testCases] = await Promise.all([
      prisma.requirement.findMany({
        where: { projectId: project!.id },
        select: { id: true, refCode: true, title: true, description: true },
      }),
      prisma.testCase.findMany({
        where: { projectId: project!.id },
        include: { requirement: { select: { refCode: true } } },
      }),
    ]);
    if (requirements.length === 0) {
      return NextResponse.json(
        { error: 'No requirements to analyze yet.' },
        { status: 400 },
      );
    }
    consumeAiRateLimit(ctx.userId, ctx.workspaceId);
    const report = await analyzeCoverage({
      requirements,
      testCases: testCases.map((t) => ({
        id: t.id,
        refCode: t.refCode,
        title: t.title,
        objective: t.objective,
        requirementRef: t.requirement.refCode,
      })),
    });
    const analysis = await prisma.analysis.create({
      data: {
        projectId: project!.id,
        kind: 'coverage',
        payload: JSON.stringify(report),
      },
    });
    await recordAudit(ctx, 'coverage.analyze', 'project', project!.id, {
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
    const ctx = await requireWorkspace();
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: { workspaceId: true },
    });
    assertWorkspaceOwns(project, ctx);

    const latest = await prisma.analysis.findFirst({
      where: { projectId: params.id, kind: 'coverage' },
      orderBy: { createdAt: 'desc' },
    });
    if (!latest) return NextResponse.json({ report: null });
    return NextResponse.json({
      report: JSON.parse(latest.payload),
      generatedAt: latest.createdAt,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
