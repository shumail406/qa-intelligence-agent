import { NextResponse } from 'next/server';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { recordAudit } from '@/lib/audit';
import { consumeAiRateLimit } from '@/lib/rate-limit';
import { generateTestCases } from '@/lib/ai/modules/test-case-generator';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireWorkspace();
    const req = await prisma.requirement.findUnique({
      where: { id: params.id },
      include: {
        project: { select: { workspaceId: true } },
        scenarios: true,
      },
    });
    assertWorkspaceOwns(req?.project, ctx);
    consumeAiRateLimit(ctx.userId, ctx.workspaceId);
    const existing = await prisma.testCase.count({ where: { projectId: req!.projectId } });
    const { testCases } = await generateTestCases({
      requirement: {
        refCode: req!.refCode,
        title: req!.title,
        description: req!.description,
        category: req!.category,
      },
      scenarios: req!.scenarios.map((s) => ({
        title: s.title,
        description: s.description,
        type: s.type,
      })),
      refPrefix: 'TC',
    });

    const created = await prisma.$transaction(
      testCases.map((t, i) =>
        prisma.testCase.create({
          data: {
            projectId: req!.projectId,
            requirementId: req!.id,
            refCode: t.refCode || `TC-${String(existing + i + 1).padStart(3, '0')}`,
            title: t.title,
            objective: t.objective,
            preconditions: t.preconditions,
            stepsJson: JSON.stringify(t.steps),
            expected: t.expected,
            priority: t.priority,
            type: t.type,
          },
        }),
      ),
    );
    await recordAudit(ctx, 'requirement.test_cases', 'requirement', req!.id, {
      created: created.length,
    });
    return NextResponse.json({ testCases: created });
  } catch (err) {
    return authErrorResponse(err);
  }
}
