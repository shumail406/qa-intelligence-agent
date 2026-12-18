import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSession } from '@/lib/auth/session';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { ensureUserWorkspace, ensureWorkspaceSlug } from '@/lib/auth/ensure-workspace';

export const dynamic = 'force-dynamic';

/**
 * List the signed-in user's workspaces (for the sidebar switcher) and
 * whether they can see the platform-admin surface.
 */
export async function GET() {
  try {
    const session = await requireSession();

    let memberships = await prisma.workspaceMember.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: 'asc' },
      include: {
        workspace: { select: { id: true, name: true, slug: true } },
      },
    });

    if (memberships.length === 0) {
      await ensureUserWorkspace(session);
      memberships = await prisma.workspaceMember.findMany({
        where: { userId: session.userId },
        orderBy: { createdAt: 'asc' },
        include: {
          workspace: { select: { id: true, name: true, slug: true } },
        },
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { role: true },
    });

    const workspaces = await Promise.all(
      memberships.map(async (m) => ({
        id: m.workspace.id,
        name: m.workspace.name,
        slug: await ensureWorkspaceSlug(m.workspace),
        role: m.role,
      })),
    );

    return NextResponse.json({
      platformRole: user?.role === 'PLATFORM_ADMIN' ? 'PLATFORM_ADMIN' : 'USER',
      workspaces,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
