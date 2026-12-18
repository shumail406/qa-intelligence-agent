import { prisma } from '@/lib/db';
import { recordAudit } from '@/lib/audit';
import { uniqueWorkspaceSlug } from '@/lib/workspaces/slug';
import type { Session } from './session';

export type EnsureWorkspaceResult = {
  userId: string;
  workspaceId: string;
  workspaceSlug: string;
  created: boolean;
};

async function generateSlug(name: string): Promise<string> {
  return uniqueWorkspaceSlug(name, async (candidate) => {
    const existing = await prisma.workspace.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    return Boolean(existing);
  });
}

/**
 * Return the workspace's slug, assigning a unique one if it is still null
 * (pre-Phase 4 rows or workspaces created outside the normal sync flow).
 * Retries if a concurrent request claims the generated slug first.
 */
export async function ensureWorkspaceSlug(workspace: {
  id: string;
  name: string;
  slug?: string | null;
}): Promise<string> {
  if (workspace.slug) return workspace.slug;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug = await generateSlug(workspace.name);
    try {
      await prisma.workspace.update({
        where: { id: workspace.id },
        data: { slug },
      });
      return slug;
    } catch (err) {
      if (!isUniqueConstraintError(err)) throw err;
      const fresh = await prisma.workspace.findUnique({
        where: { id: workspace.id },
        select: { slug: true },
      });
      if (fresh?.slug) return fresh.slug;
    }
  }
  throw new Error('could not assign a unique workspace slug');
}

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: string }).code === 'P2002'
  );
}

/**
 * Mirror the Supabase user into the local User table and ensure they belong
 * to at least one workspace with a slug. Idempotent; also lazily backfills a
 * missing slug on an existing workspace.
 */
export async function ensureUserWorkspace(session: Session): Promise<EnsureWorkspaceResult> {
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
    select: {
      workspaceId: true,
      workspace: { select: { name: true, slug: true } },
    },
  });
  if (existing) {
    const workspaceSlug = await ensureWorkspaceSlug({
      id: existing.workspaceId,
      name: existing.workspace.name,
      slug: existing.workspace.slug,
    });
    return {
      userId: user.id,
      workspaceId: existing.workspaceId,
      workspaceSlug,
      created: false,
    };
  }

  const localPart = user.email.split('@')[0] || 'user';
  const name = `${user.name ?? localPart}'s workspace`;
  const slug = await generateSlug(name);
  const workspace = await prisma.workspace.create({
    data: {
      name,
      slug,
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

  return {
    userId: user.id,
    workspaceId: workspace.id,
    workspaceSlug: slug,
    created: true,
  };
}
