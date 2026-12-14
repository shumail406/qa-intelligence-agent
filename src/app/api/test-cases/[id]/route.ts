import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const tc = await prisma.testCase.findUnique({
    where: { id: params.id },
    include: {
      project: { select: { id: true, name: true } },
      requirement: { select: { id: true, refCode: true, title: true } },
    },
  });
  if (!tc) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ testCase: { ...tc, steps: JSON.parse(tc.stepsJson) } });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  await prisma.testCase.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
