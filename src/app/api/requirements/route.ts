import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const ctx = await requireWorkspace();
    const url = new URL(req.url);
    const projectId = url.searchParams.get('projectId') ?? undefined;
    const requirements = await prisma.requirement.findMany({
      where: {
        project: { workspaceId: ctx.workspaceId },
        ...(projectId ? { projectId } : {}),
      },
      orderBy: { createdAt: 'asc' },
      include: {
        project: { select: { id: true, name: true } },
        document: { select: { id: true, fileName: true } },
        _count: { select: { testCases: true, scenarios: true, risks: true } },
      },
    });
    return NextResponse.json({ requirements });
  } catch (err) {
    return authErrorResponse(err);
  }
}
