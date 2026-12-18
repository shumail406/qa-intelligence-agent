import {
  prisma,
  WorkspaceAuthorizationError,
  type PlatformRole,
  type WorkspaceContext,
  type WorkspaceRole,
} from '@/lib/db';
import { requireSession } from './session';

/**
 * Throw WorkspaceAuthorizationError(403) when the caller is not an
 * OWNER or ADMIN of the active workspace. Platform Admins bypass.
 */
export function assertWorkspaceAdmin(ctx: WorkspaceContext): void {
  if (ctx.platformRole === 'PLATFORM_ADMIN') return;
  if (ctx.role === 'OWNER' || ctx.role === 'ADMIN') return;
  throw new WorkspaceAuthorizationError();
}

/**
 * Resolve the active workspace context for a server-side request.
 *
 * - `workspaceId` passed explicitly → require the caller is a member (or a
 *   Platform Admin). Phase 4 will wire this from the URL slug.
 * - No `workspaceId` → return the caller's single workspace, or throw if
 *   they have none / more than one (the caller must disambiguate).
 *
 * Throws:
 *   - AuthenticationError (401) when no Supabase session.
 *   - WorkspaceAuthorizationError (403) when membership is missing.
 *   - WorkspaceAuthorizationError (400) when the workspace is ambiguous.
 */
export async function requireWorkspace(
  workspaceId?: string,
): Promise<WorkspaceContext> {
  const session = await requireSession();

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { role: true },
  });
  const platformRole: PlatformRole =
    user?.role === 'PLATFORM_ADMIN' ? 'PLATFORM_ADMIN' : 'USER';

  if (workspaceId) {
    const membership = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: session.userId } },
      select: { role: true },
    });
    if (!membership && platformRole !== 'PLATFORM_ADMIN') {
      throw new WorkspaceAuthorizationError();
    }
    return {
      workspaceId,
      userId: session.userId,
      role: (membership?.role ?? 'MEMBER') as WorkspaceRole,
      platformRole,
    };
  }

  const memberships = await prisma.workspaceMember.findMany({
    where: { userId: session.userId },
    orderBy: { createdAt: 'asc' },
    take: 2,
    select: { workspaceId: true, role: true },
  });
  if (memberships.length === 0) {
    throw new WorkspaceAuthorizationError('no workspace membership', 403);
  }
  if (memberships.length > 1) {
    throw new WorkspaceAuthorizationError(
      'workspace must be specified',
      400,
    );
  }
  const only = memberships[0];
  return {
    workspaceId: only.workspaceId,
    userId: session.userId,
    role: only.role as WorkspaceRole,
    platformRole,
  };
}
