import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const projectId = url.searchParams.get('projectId') ?? undefined;
  const testCases = await prisma.testCase.findMany({
    where: projectId ? { projectId } : undefined,
    orderBy: { createdAt: 'asc' },
    include: {
      project: { select: { id: true, name: true } },
      requirement: { select: { id: true, refCode: true, title: true } },
    },
  });
  return NextResponse.json({ testCases });
}
