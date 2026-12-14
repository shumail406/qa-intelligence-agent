import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { reviewTestCase } from '@/lib/ai/modules/test-case-reviewer';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const tc = await prisma.testCase.findUnique({ where: { id: params.id } });
  if (!tc) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  try {
    const report = await reviewTestCase({
      refCode: tc.refCode,
      title: tc.title,
      objective: tc.objective,
      preconditions: tc.preconditions,
      steps: JSON.parse(tc.stepsJson) as string[],
      expected: tc.expected,
      priority: tc.priority,
      type: tc.type,
    });
    await prisma.testCase.update({
      where: { id: tc.id },
      data: { reviewScore: report.score, reviewNotes: JSON.stringify(report) },
    });
    return NextResponse.json({ report });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
