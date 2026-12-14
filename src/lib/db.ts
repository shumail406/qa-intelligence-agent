import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export type WorkspaceRole = 'OWNER' | 'ADMIN' | 'MEMBER';
export type PlatformRole = 'USER' | 'PLATFORM_ADMIN';

export type WorkspaceContext = {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  platformRole: PlatformRole;
};

export class WorkspaceAuthorizationError extends Error {
  readonly status: number;
  constructor(message = 'not authorized for this workspace', status = 403) {
    super(message);
    this.name = 'WorkspaceAuthorizationError';
    this.status = status;
  }
}

/**
 * Narrow a Prisma `where` clause so the query only sees rows owned by the
 * active workspace. Phase 3 route handlers will compose with this.
 */
export function workspaceScope<T extends Record<string, unknown>>(
  where: T,
  ctx: WorkspaceContext,
): T & { workspaceId: string } {
  return { ...where, workspaceId: ctx.workspaceId };
}

/**
 * Assert that a row loaded directly by id belongs to the active workspace.
 * Throws WorkspaceAuthorizationError(403) when the row is missing or foreign;
 * the caller decides whether to surface it as 404 instead.
 */
export function assertWorkspaceOwns(
  row: { workspaceId?: string | null } | null | undefined,
  ctx: WorkspaceContext,
): void {
  if (!row) {
    throw new WorkspaceAuthorizationError('resource not found', 404);
  }
  if (row.workspaceId !== ctx.workspaceId) {
    throw new WorkspaceAuthorizationError();
  }
}
