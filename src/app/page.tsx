import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import { ensureUserWorkspace } from '@/lib/auth/ensure-workspace';
import {
  ACTIVE_WORKSPACE_COOKIE,
  workspacePath,
} from '@/lib/workspaces/active';

export const dynamic = 'force-dynamic';

function safeNext(value: string | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '';
  return value;
}

/**
 * Landing route. Signed-in users are sent to their most recently active
 * workspace (cookie, when still a member) or their default workspace.
 * Legacy flat bookmarks arrive here with `?next=/projects/...` and are
 * forwarded into the workspace-prefixed URL.
 */
export default async function RootPage({
  searchParams,
}: {
  searchParams: { next?: string };
}) {
  let session;
  try {
    session = await getSession();
  } catch {
    session = null;
  }
  if (!session) redirect('/sign-in');

  const next = safeNext(searchParams.next);
  const cookieSlug = cookies().get(ACTIVE_WORKSPACE_COOKIE)?.value;
  if (cookieSlug) {
    const workspace = await prisma.workspace.findUnique({
      where: { slug: cookieSlug },
      select: { id: true },
    });
    if (workspace) {
      const membership = await prisma.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: workspace.id,
            userId: session.userId,
          },
        },
        select: { id: true },
      });
      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { role: true },
      });
      if (membership || user?.role === 'PLATFORM_ADMIN') {
        redirect(workspacePath(cookieSlug, next));
      }
    }
  }

  const { workspaceSlug } = await ensureUserWorkspace(session);
  redirect(workspacePath(workspaceSlug, next));
}
