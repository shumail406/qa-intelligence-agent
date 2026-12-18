import { NextResponse } from 'next/server';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { generateScenarios } from '@/lib/ai/modules/scenario-generator';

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
    const { scenarios } = await generateScenarios({
      refCode: req!.refCode,
      title: req!.title,
      description: req!.description,
      category: req!.category,
    });
    await prisma.scenario.deleteMany({ where: { requirementId: req!.id } });
    const created = await prisma.$transaction(
      scenarios.map((s) =>
        prisma.scenario.create({
          data: {
            projectId: req!.projectId,
            requirementId: req!.id,
            title: s.title,
            description: s.description,
            type: s.type,
            priority: s.priority,
          },
        }),
      ),
    );
    return NextResponse.json({ scenarios: created });
  } catch (err) {
    return authErrorResponse(err);
  }
}
