import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { generateTestCases } from '@/lib/ai/modules/test-case-generator';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const req = await prisma.requirement.findUnique({
    where: { id: params.id },
    include: { scenarios: true },
  });
  if (!req) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  try {
    const existing = await prisma.testCase.count({ where: { projectId: req.projectId } });
    const { testCases } = await generateTestCases({
      requirement: {
        refCode: req.refCode,
        title: req.title,
        description: req.description,
        category: req.category,
      },
      scenarios: req.scenarios.map((s) => ({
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
            projectId: req.projectId,
            requirementId: req.id,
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
    return NextResponse.json({ testCases: created });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
