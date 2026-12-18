import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSession } from '@/lib/auth/session';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { recordAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

/**
 * Mirror the current Supabase user into the local User table and ensure
 * they have at least one workspace. Idempotent — safe to call on every
 * page load, cheap after the first.
 *
 * Response:
 *   { userId, workspaceId, created: boolean }  on success
 *   { error: '…' }                              on 401 / 503 / 500
 */
export async function POST() {
  try {
    const session = await requireSession();

    const user = await prisma.user.upsert({
      where: { id: session.userId },
      update: {
        email: session.email,
        ...(session.name ? { name: session.name } : {}),
      },
      create: {
        id: session.userId,
        email: session.email,
        name: session.name ?? null,
      },
    });

    const existing = await prisma.workspaceMember.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
      select: { workspaceId: true },
    });
    if (existing) {
      return NextResponse.json({
        userId: user.id,
        workspaceId: existing.workspaceId,
        created: false,
      });
    }

    const localPart = user.email.split('@')[0] || 'user';
    const workspace = await prisma.workspace.create({
      data: {
        name: `${user.name ?? localPart}'s workspace`,
        ownerId: user.id,
        members: {
          create: { userId: user.id, role: 'OWNER' },
        },
      },
    });

    await recordAudit(
      { workspaceId: workspace.id, userId: user.id },
      'workspace.create',
      'workspace',
      workspace.id,
    );

    return NextResponse.json({
      userId: user.id,
      workspaceId: workspace.id,
      created: true,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
