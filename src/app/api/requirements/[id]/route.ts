import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const requirement = await prisma.requirement.findUnique({
    where: { id: params.id },
    include: {
      project: { select: { id: true, name: true } },
      document: { select: { id: true, fileName: true } },
      scenarios: true,
      testCases: true,
      risks: true,
    },
  });
  if (!requirement) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ requirement });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  await prisma.requirement.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
