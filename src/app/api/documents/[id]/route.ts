import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace, assertWorkspaceAdmin } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { recordAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireWorkspace();
    const doc = await prisma.document.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        projectId: true,
        fileName: true,
        mimeType: true,
        sizeBytes: true,
        rawText: true,
        createdAt: true,
        project: { select: { id: true, name: true, workspaceId: true } },
      },
    });
    assertWorkspaceOwns(doc?.project, ctx);
    const { workspaceId: _workspaceId, ...project } = doc!.project;
    return NextResponse.json({ document: { ...doc, project } });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireWorkspace();
    assertWorkspaceAdmin(ctx);
    const doc = await prisma.document.findUnique({
      where: { id: params.id },
      select: { id: true, storedPath: true, project: { select: { workspaceId: true } } },
    });
    assertWorkspaceOwns(doc?.project, ctx);
    await prisma.document.delete({ where: { id: doc!.id } });
    await fs.unlink(doc!.storedPath).catch(() => {});
    await recordAudit(ctx, 'document.delete', 'document', doc!.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
