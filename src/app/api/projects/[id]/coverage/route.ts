import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { analyzeCoverage } from '@/lib/ai/modules/coverage-analyzer';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const project = await prisma.project.findUnique({ where: { id: params.id } });
  if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  const [requirements, testCases] = await Promise.all([
    prisma.requirement.findMany({
      where: { projectId: project.id },
      select: { id: true, refCode: true, title: true, description: true },
    }),
    prisma.testCase.findMany({
      where: { projectId: project.id },
      include: { requirement: { select: { refCode: true } } },
    }),
  ]);
  if (requirements.length === 0) {
    return NextResponse.json({ error: 'No requirements to analyze yet.' }, { status: 400 });
  }
  try {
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
    await prisma.analysis.create({
      data: { projectId: project.id, kind: 'coverage', payload: JSON.stringify(report) },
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
    where: { projectId: params.id, kind: 'coverage' },
    orderBy: { createdAt: 'desc' },
  });
  if (!latest) return NextResponse.json({ report: null });
  return NextResponse.json({ report: JSON.parse(latest.payload), generatedAt: latest.createdAt });
}
