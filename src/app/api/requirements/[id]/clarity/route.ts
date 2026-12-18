import { NextResponse } from 'next/server';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { recordAudit } from '@/lib/audit';
import { consumeAiRateLimit } from '@/lib/rate-limit';
import { validateClarity } from '@/lib/ai/modules/clarity-validator';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireWorkspace();
    const req = await prisma.requirement.findUnique({
      where: { id: params.id },
      include: { project: { select: { workspaceId: true } } },
    });
    assertWorkspaceOwns(req?.project, ctx);
    consumeAiRateLimit(ctx.userId, ctx.workspaceId);
    const report = await validateClarity({
      refCode: req!.refCode,
      title: req!.title,
      description: req!.description,
    });
    await prisma.requirement.update({
      where: { id: req!.id },
      data: {
        clarityScore: report.score,
        clarityNotes: JSON.stringify(report),
      },
    });
    await recordAudit(ctx, 'requirement.clarity', 'requirement', req!.id, {
      score: report.score,
    });
    return NextResponse.json({ report });
  } catch (err) {
    return authErrorResponse(err);
  }
}
