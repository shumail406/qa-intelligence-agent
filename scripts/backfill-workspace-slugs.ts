/**
 * One-off backfill: assign a unique URL slug to every workspace that lacks
 * one. Idempotent; run after the additive `slug` column is pushed:
 *   npm run db:backfill:workspace-slugs
 */
import { PrismaClient } from '@prisma/client';
import { uniqueWorkspaceSlug } from '../src/lib/workspaces/slug';

const prisma = new PrismaClient();

async function main() {
  const workspaces = await prisma.workspace.findMany({
    orderBy: { createdAt: 'asc' },
    select: { id: true, name: true, slug: true },
  });

  for (const workspace of workspaces) {
    if (workspace.slug) {
      console.log(`[slugs] keep ${workspace.id} -> ${workspace.slug}`);
      continue;
    }
    const slug = await uniqueWorkspaceSlug(workspace.name, async (candidate) => {
      const existing = await prisma.workspace.findUnique({
        where: { slug: candidate },
        select: { id: true },
      });
      return Boolean(existing);
    });
    await prisma.workspace.update({
      where: { id: workspace.id },
      data: { slug },
    });
    console.log(`[slugs] assigned ${workspace.id} -> ${slug}`);
  }

  const missing = await prisma.workspace.count({ where: { slug: null } });
  console.log(`[slugs] total=${workspaces.length} missing=${missing}`);
  if (missing !== 0) {
    throw new Error('workspace slug backfill incomplete');
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
