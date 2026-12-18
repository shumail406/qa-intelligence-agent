import { NextResponse } from 'next/server';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { recordAudit } from '@/lib/audit';
import { consumeAiRateLimit } from '@/lib/rate-limit';
import { reviewTestCase } from '@/lib/ai/modules/test-case-reviewer';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireWorkspace();
    const tc = await prisma.testCase.findUnique({
      where: { id: params.id },
      include: { project: { select: { workspaceId: true } } },
    });
    assertWorkspaceOwns(tc?.project, ctx);
    consumeAiRateLimit(ctx.userId, ctx.workspaceId);
    const report = await reviewTestCase({
      refCode: tc!.refCode,
      title: tc!.title,
      objective: tc!.objective,
      preconditions: tc!.preconditions,
      steps: JSON.parse(tc!.stepsJson) as string[],
      expected: tc!.expected,
      priority: tc!.priority,
      type: tc!.type,
    });
    await prisma.testCase.update({
      where: { id: tc!.id },
      data: { reviewScore: report.score, reviewNotes: JSON.stringify(report) },
    });
    await recordAudit(ctx, 'test_case.review', 'test_case', tc!.id, {
      score: report.score,
    });
    return NextResponse.json({ report });
  } catch (err) {
    return authErrorResponse(err);
  }
}
