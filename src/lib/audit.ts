import { prisma, type WorkspaceContext } from '@/lib/db';

export type AuditActor = Pick<WorkspaceContext, 'workspaceId' | 'userId'>;

/**
 * Append an audit row for a mutating operation. Called by route handlers after
 * the mutation succeeds; metadata is serialized as JSON for later inspection.
 */
export async function recordAudit(
  actor: AuditActor,
  action: string,
  resourceType: string,
  resourceId?: string | null,
  metadata?: Record<string, unknown>,
): Promise<void> {
  await prisma.auditLog.create({
    data: {
      workspaceId: actor.workspaceId,
      actorId: actor.userId,
      action,
      resourceType,
      resourceId: resourceId ?? null,
      metadata: metadata ? JSON.stringify(metadata) : null,
    },
  });
}
