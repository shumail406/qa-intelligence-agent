import { NextResponse } from 'next/server';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { analyzeRisk } from '@/lib/ai/modules/risk-analyzer';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireWorkspace();
    const req = await prisma.requirement.findUnique({
      where: { id: params.id },
      include: { project: { select: { workspaceId: true } } },
    });
    assertWorkspaceOwns(req?.project, ctx);
    const report = await analyzeRisk({
      refCode: req!.refCode,
      title: req!.title,
      description: req!.description,
      category: req!.category,
      priority: req!.priority,
    });
    await prisma.riskItem.deleteMany({ where: { requirementId: req!.id } });
    const created = await prisma.$transaction(
      report.risks.map((r) =>
        prisma.riskItem.create({
          data: {
            requirementId: req!.id,
            category: r.category,
            severity: r.severity,
            likelihood: r.likelihood,
            description: r.description,
            mitigation: r.mitigation,
          },
        }),
      ),
    );
    return NextResponse.json({ risks: created, summary: report.summary, overallRiskScore: report.overallRiskScore });
  } catch (err) {
    return authErrorResponse(err);
  }
}
