import { headers } from 'next/headers';
import { cookies } from 'next/headers';
import {
  prisma,
  WorkspaceAuthorizationError,
  type PlatformRole,
  type WorkspaceContext,
  type WorkspaceRole,
} from '@/lib/db';
import {
  ACTIVE_WORKSPACE_COOKIE,
  ACTIVE_WORKSPACE_HEADER,
} from '@/lib/workspaces/active';
import { requireSession, type Session } from './session';

export type WorkspaceBySlug = WorkspaceContext & {
  workspaceSlug: string;
  workspaceName: string;
};

/**
 * Throw WorkspaceAuthorizationError(403) when the caller is not an
 * OWNER or ADMIN of the active workspace. Platform Admins bypass.
 */
export function assertWorkspaceAdmin(ctx: WorkspaceContext): void {
  if (ctx.platformRole === 'PLATFORM_ADMIN') return;
  if (ctx.role === 'OWNER' || ctx.role === 'ADMIN') return;
  throw new WorkspaceAuthorizationError();
}

async function getPlatformRole(userId: string): Promise<PlatformRole> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  return user?.role === 'PLATFORM_ADMIN' ? 'PLATFORM_ADMIN' : 'USER';
}

async function resolveMembershipRole(
  workspaceId: string,
  userId: string,
  platformRole: PlatformRole,
  restrictToMembers: boolean,
): Promise<WorkspaceRole> {
  const membership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    select: { role: true },
  });
  if (!membership && platformRole !== 'PLATFORM_ADMIN') {
    if (restrictToMembers) {
      throw new WorkspaceAuthorizationError('not found', 404);
    }
    throw new WorkspaceAuthorizationError();
  }
  return (membership?.role ?? 'MEMBER') as WorkspaceRole;
}

function activeWorkspaceCookie(): string | undefined {
  try {
    const store = cookies();
    return typeof store.get === 'function'
      ? store.get(ACTIVE_WORKSPACE_COOKIE)?.value
      : undefined;
  } catch {
    return undefined;
  }
}

function activeWorkspaceHeader(): string | undefined {
  try {
    const store = headers();
    return typeof store?.get === 'function'
      ? (store.get(ACTIVE_WORKSPACE_HEADER) ?? undefined) || undefined
      : undefined;
  } catch {
    return undefined;
  }
}

async function resolveBySlug(
  slug: string,
  userId: string,
  platformRole: PlatformRole,
): Promise<WorkspaceBySlug> {
  const workspace = await prisma.workspace.findUnique({
    where: { slug },
    select: { id: true, name: true },
  });
  if (!workspace) {
    throw new WorkspaceAuthorizationError('not found', 404);
  }
  const role = await resolveMembershipRole(
    workspace.id,
    userId,
    platformRole,
    true,
  );
  return {
    workspaceId: workspace.id,
    userId,
    role,
    platformRole,
    workspaceSlug: slug,
    workspaceName: workspace.name,
  };
}

/**
 * Resolve the active workspace context for a server-side request.
 *
 * - `workspaceId` passed explicitly → require the caller is a member (or a
 *   Platform Admin).
 * - `x-workspace-slug` request header (sent by workspace-aware fetch calls)
 *   → resolve that workspace by slug and require membership.
 * - Active workspace cookie set (when browsing `/w/[workspaceSlug]/...`) → resolve that workspace by slug and require membership.
 * - Otherwise return the caller's single workspace, or throw if they have
 *   none / more than one.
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
  const platformRole = await getPlatformRole(session.userId);

  if (workspaceId) {
    const role = await resolveMembershipRole(
      workspaceId,
      session.userId,
      platformRole,
      false,
    );
    return {
      workspaceId,
      userId: session.userId,
      role,
      platformRole,
    };
  }

  const headerSlug = activeWorkspaceHeader();
  const activeSlug = headerSlug ?? activeWorkspaceCookie();
  if (activeSlug) {
    const resolved = await resolveBySlug(
      activeSlug,
      session.userId,
      platformRole,
    );
    return {
      workspaceId: resolved.workspaceId,
      userId: resolved.userId,
      role: resolved.role,
      platformRole: resolved.platformRole,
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

/**
 * Resolve a workspace from its URL slug and require the caller is a member
 * (or a Platform Admin). Missing and foreign workspaces both surface as 404.
 */
export async function requireWorkspaceBySlug(
  workspaceSlug: string,
): Promise<WorkspaceBySlug> {
  const session = await requireSession();
  const platformRole = await getPlatformRole(session.userId);
  return resolveBySlug(workspaceSlug, session.userId, platformRole);
}

/**
 * Require a signed-in Platform Admin. Non-admins receive a 404 so the
 * platform surface is not disclosed.
 */
export async function requirePlatformAdmin(): Promise<Session> {
  const session = await requireSession();
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { role: true },
  });
  if (user?.role !== 'PLATFORM_ADMIN') {
    throw new WorkspaceAuthorizationError('not found', 404);
  }
  return session;
}
