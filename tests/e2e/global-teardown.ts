import fs from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { loadLocalEnv } from './env';
import { AUTH_DIR, CREDENTIALS_PATH } from './paths';

type Credentials = { userId?: string; email?: string };

export default async function globalTeardown(): Promise<void> {
  loadLocalEnv();

  let credentials: Credentials | null = null;
  try {
    credentials = JSON.parse(await fs.readFile(CREDENTIALS_PATH, 'utf8'));
  } catch {
    credentials = null;
  }

  if (credentials?.email) {
    try {
      const { PrismaClient } = await import('@prisma/client');
      const prisma = new PrismaClient();
      try {
        const user = await prisma.user.findFirst({
          where: { email: credentials.email },
          select: { id: true },
        });
        if (user) {
          const workspaces = await prisma.workspace.findMany({
            where: { ownerId: user.id },
            select: { id: true },
          });
          const workspaceIds = workspaces.map((workspace) => workspace.id);
          const uploaded = workspaceIds.length
            ? await prisma.document.findMany({
                where: { project: { workspaceId: { in: workspaceIds } } },
                select: { storedPath: true },
              })
            : [];
          for (const workspaceId of workspaceIds) {
            await prisma.workspace.delete({ where: { id: workspaceId } });
          }
          for (const document of uploaded) {
            await fs.rm(document.storedPath, { force: true }).catch(() => {});
          }
          await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
        }
      } finally {
        await prisma.$disconnect();
      }
    } catch (err) {
      console.warn(
        '[e2e teardown] local DB cleanup skipped:',
        err instanceof Error ? err.message : err,
      );
    }
  }

  if (credentials?.userId) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (url && serviceKey) {
      const admin = createClient(url, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { error } = await admin.auth.admin.deleteUser(credentials.userId);
      if (error) {
        console.warn('[e2e teardown] Supabase user delete failed:', error.message);
      }
    }
  }

  await fs.rm(AUTH_DIR, { recursive: true, force: true });
}
