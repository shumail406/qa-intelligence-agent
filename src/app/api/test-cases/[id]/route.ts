import { NextResponse } from 'next/server';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace, assertWorkspaceAdmin } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { recordAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireWorkspace();
    const tc = await prisma.testCase.findUnique({
      where: { id: params.id },
      include: {
        project: { select: { id: true, name: true, workspaceId: true } },
        requirement: { select: { id: true, refCode: true, title: true } },
      },
    });
    assertWorkspaceOwns(tc?.project, ctx);
    const { workspaceId: _workspaceId, ...project } = tc!.project;
    return NextResponse.json({
      testCase: { ...tc, project, steps: JSON.parse(tc!.stepsJson) },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireWorkspace();
    assertWorkspaceAdmin(ctx);
    const tc = await prisma.testCase.findUnique({
      where: { id: params.id },
      select: { id: true, project: { select: { workspaceId: true } } },
    });
    assertWorkspaceOwns(tc?.project, ctx);
    await prisma.testCase.delete({ where: { id: tc!.id } });
    await recordAudit(ctx, 'test_case.delete', 'test_case', tc!.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
