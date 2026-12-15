import { NextResponse } from 'next/server';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { buildProjectSummary } from '@/lib/reports/summary';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const ctx = await requireWorkspace();
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: { workspaceId: true },
    });
    assertWorkspaceOwns(project, ctx);

    const summary = await buildProjectSummary(params.id);
    if (!summary) {
      return NextResponse.json({ error: 'not found' }, { status: 404 });
    }
    return new NextResponse(JSON.stringify(summary, null, 2), {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="qa-report-${summary.project.name.replace(/[^\w.-]+/g, '_')}.json"`,
      },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
