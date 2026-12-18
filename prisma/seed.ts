/**
 * Idempotent dev seed.
 *
 * Creates a stable local dev user, a "Legacy workspace" owned by that user,
 * owner membership, and attaches every pre-existing project with a NULL
 * workspaceId to the Legacy workspace. Safe to re-run.
 *
 * Phase 2a of the multi-tenant migration. Run via:
 *   npx prisma db seed
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEV_USER_ID = 'dev_local_user';
const DEV_USER_EMAIL = 'dev@local';
const DEV_USER_NAME = 'Local Dev';
const LEGACY_WORKSPACE_NAME = 'Legacy workspace';
const LEGACY_WORKSPACE_SLUG = 'legacy-workspace';

async function main() {
  const user = await prisma.user.upsert({
    where: { id: DEV_USER_ID },
    update: { email: DEV_USER_EMAIL, name: DEV_USER_NAME },
    create: {
      id: DEV_USER_ID,
      email: DEV_USER_EMAIL,
      name: DEV_USER_NAME,
    },
  });

  let workspace = await prisma.workspace.findFirst({
    where: { ownerId: user.id, name: LEGACY_WORKSPACE_NAME },
  });
  if (!workspace) {
    workspace = await prisma.workspace.create({
      data: {
        ownerId: user.id,
        name: LEGACY_WORKSPACE_NAME,
        slug: LEGACY_WORKSPACE_SLUG,
      },
    });
  } else if (!workspace.slug) {
    workspace = await prisma.workspace.update({
      where: { id: workspace.id },
      data: { slug: LEGACY_WORKSPACE_SLUG },
    });
  }

  await prisma.workspaceMember.upsert({
    where: {
      workspaceId_userId: { workspaceId: workspace.id, userId: user.id },
    },
    update: { role: 'OWNER' },
    create: { workspaceId: workspace.id, userId: user.id, role: 'OWNER' },
  });

  const attached = await prisma.project.updateMany({
    where: { workspaceId: null },
    data: { workspaceId: workspace.id },
  });

  const totals = await prisma.$transaction([
    prisma.user.count(),
    prisma.workspace.count(),
    prisma.workspaceMember.count(),
    prisma.project.count({ where: { workspaceId: workspace.id } }),
    prisma.project.count({ where: { workspaceId: null } }),
  ]);
  const [userCount, workspaceCount, memberCount, inWs, unassigned] = totals;

  console.log('[seed] dev user id:       ', user.id);
  console.log('[seed] workspace id:      ', workspace.id);
  console.log('[seed] projects attached: ', attached.count);
  console.log('[seed] totals:            ', {
    users: userCount,
    workspaces: workspaceCount,
    members: memberCount,
    projectsInLegacy: inWs,
    projectsStillUnassigned: unassigned,
  });

  if (unassigned !== 0) {
    throw new Error(
      `[seed] expected 0 unassigned projects but found ${unassigned}; refusing to finish silently`,
    );
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
