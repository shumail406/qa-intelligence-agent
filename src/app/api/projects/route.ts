import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { recordAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const ctx = await requireWorkspace();
    const projects = await prisma.project.findMany({
      where: { workspaceId: ctx.workspaceId },
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: {
          select: { documents: true, requirements: true, testCases: true },
        },
      },
    });
    return NextResponse.json({ projects });
  } catch (err) {
    return authErrorResponse(err);
  }
}

const schema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
});

export async function POST(req: Request) {
  try {
    const ctx = await requireWorkspace();
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.message }, { status: 400 });
    }
    const project = await prisma.project.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description,
        workspaceId: ctx.workspaceId,
      },
    });
    await recordAudit(ctx, 'project.create', 'project', project.id, {
      name: parsed.data.name,
    });
    return NextResponse.json({ project });
  } catch (err) {
    return authErrorResponse(err);
  }
}
