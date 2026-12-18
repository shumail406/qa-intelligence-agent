import { NextResponse } from 'next/server';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace, assertWorkspaceAdmin } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { recordAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireWorkspace();
    const requirement = await prisma.requirement.findUnique({
      where: { id: params.id },
      include: {
        project: { select: { id: true, name: true, workspaceId: true } },
        document: { select: { id: true, fileName: true } },
        scenarios: true,
        testCases: true,
        risks: true,
      },
    });
    assertWorkspaceOwns(requirement?.project, ctx);
    const { workspaceId: _workspaceId, ...project } = requirement!.project;
    return NextResponse.json({ requirement: { ...requirement, project } });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireWorkspace();
    assertWorkspaceAdmin(ctx);
    const requirement = await prisma.requirement.findUnique({
      where: { id: params.id },
      select: { id: true, project: { select: { workspaceId: true } } },
    });
    assertWorkspaceOwns(requirement?.project, ctx);
    await prisma.requirement.delete({ where: { id: requirement!.id } });
    await recordAudit(ctx, 'requirement.delete', 'requirement', requirement!.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
