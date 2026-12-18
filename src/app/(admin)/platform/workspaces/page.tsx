import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePagePlatformAdmin } from '@/lib/auth/page-workspace';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function PlatformWorkspacesPage() {
  await requirePagePlatformAdmin();
  const workspaces = await prisma.workspace.findMany({
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      name: true,
      slug: true,
      createdAt: true,
      owner: { select: { email: true, name: true } },
      _count: {
        select: { members: true, projects: true, invitations: true },
      },
    },
  });

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Workspaces</h1>
        <p className="text-sm text-muted-foreground">
          {workspaces.length} workspace{workspaces.length === 1 ? '' : 's'} on
          this deployment.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All workspaces</CardTitle>
        </CardHeader>
        <CardContent>
          {workspaces.length === 0 ? (
            <p className="text-sm text-muted-foreground">No workspaces yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-3 py-2">Workspace</th>
                    <th className="px-3 py-2">Slug</th>
                    <th className="px-3 py-2">Owner</th>
                    <th className="px-3 py-2">Members</th>
                    <th className="px-3 py-2">Projects</th>
                    <th className="px-3 py-2">Invitations</th>
                  </tr>
                </thead>
                <tbody>
                  {workspaces.map((w) => (
                    <tr key={w.id} className="border-t">
                      <td className="px-3 py-2 font-medium">{w.name}</td>
                      <td className="px-3 py-2 font-mono text-xs">
                        {w.slug ? (
                          <Link href={`/w/${w.slug}`} className="hover:underline">
                            {w.slug}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {w.owner.name ?? w.owner.email}
                      </td>
                      <td className="px-3 py-2">{w._count.members}</td>
                      <td className="px-3 py-2">{w._count.projects}</td>
                      <td className="px-3 py-2">{w._count.invitations}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
