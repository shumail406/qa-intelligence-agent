import { prisma } from '@/lib/db';
import { requirePagePlatformAdmin } from '@/lib/auth/page-workspace';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function PlatformUsersPage() {
  await requirePagePlatformAdmin();
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      createdAt: true,
      _count: { select: { memberships: true } },
    },
  });

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Users</h1>
        <p className="text-sm text-muted-foreground">
          {users.length} account{users.length === 1 ? '' : 's'} registered.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All users</CardTitle>
        </CardHeader>
        <CardContent>
          {users.length === 0 ? (
            <p className="text-sm text-muted-foreground">No users yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-3 py-2">User</th>
                    <th className="px-3 py-2">Email</th>
                    <th className="px-3 py-2">Platform role</th>
                    <th className="px-3 py-2">Workspaces</th>
                    <th className="px-3 py-2">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-t">
                      <td className="px-3 py-2 font-medium">
                        {u.name ?? '—'}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {u.email}
                      </td>
                      <td className="px-3 py-2">
                        <Badge
                          variant={
                            u.role === 'PLATFORM_ADMIN'
                              ? 'default'
                              : 'secondary'
                          }
                        >
                          {u.role}
                        </Badge>
                      </td>
                      <td className="px-3 py-2">{u._count.memberships}</td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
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
