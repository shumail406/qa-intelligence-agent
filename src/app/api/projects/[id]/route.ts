import { NextResponse } from 'next/server';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace, assertWorkspaceAdmin } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { recordAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const ctx = await requireWorkspace();
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      include: {
        documents: { orderBy: { createdAt: 'desc' } },
        _count: {
          select: { requirements: true, testCases: true, scenarios: true },
        },
      },
    });
    assertWorkspaceOwns(project, ctx);
    return NextResponse.json({ project });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const ctx = await requireWorkspace();
    assertWorkspaceAdmin(ctx);
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: { workspaceId: true },
    });
    assertWorkspaceOwns(project, ctx);
    await prisma.project.delete({ where: { id: params.id } });
    await recordAudit(ctx, 'project.delete', 'project', params.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
