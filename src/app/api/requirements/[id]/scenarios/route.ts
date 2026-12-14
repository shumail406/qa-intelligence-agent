import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { generateScenarios } from '@/lib/ai/modules/scenario-generator';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const req = await prisma.requirement.findUnique({ where: { id: params.id } });
  if (!req) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  try {
    const { scenarios } = await generateScenarios({
      refCode: req.refCode,
      title: req.title,
      description: req.description,
      category: req.category,
    });
    await prisma.scenario.deleteMany({ where: { requirementId: req.id } });
    const created = await prisma.$transaction(
      scenarios.map((s) =>
        prisma.scenario.create({
          data: {
            projectId: req.projectId,
            requirementId: req.id,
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
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
