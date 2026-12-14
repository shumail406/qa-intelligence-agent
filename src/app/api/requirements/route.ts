import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const projectId = url.searchParams.get('projectId') ?? undefined;
  const requirements = await prisma.requirement.findMany({
    where: projectId ? { projectId } : undefined,
    orderBy: { createdAt: 'asc' },
    include: {
      project: { select: { id: true, name: true } },
      document: { select: { id: true, fileName: true } },
      _count: { select: { testCases: true, scenarios: true, risks: true } },
    },
  });
  return NextResponse.json({ requirements });
}
