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

export default async function PlatformInvitationsPage() {
  await requirePagePlatformAdmin();
  const invitations = await prisma.invitation.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      expiresAt: true,
      createdAt: true,
      workspace: { select: { name: true, slug: true } },
      invitedBy: { select: { email: true } },
    },
  });

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Invitations</h1>
        <p className="text-sm text-muted-foreground">
          Invitation history across every workspace.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All invitations</CardTitle>
        </CardHeader>
        <CardContent>
          {invitations.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No invitations have been sent yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-3 py-2">Email</th>
                    <th className="px-3 py-2">Workspace</th>
                    <th className="px-3 py-2">Role</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Invited by</th>
                    <th className="px-3 py-2">Expires</th>
                  </tr>
                </thead>
                <tbody>
                  {invitations.map((inv) => (
                    <tr key={inv.id} className="border-t">
                      <td className="px-3 py-2 font-medium">{inv.email}</td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {inv.workspace.name}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="outline">{inv.role}</Badge>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="secondary">{inv.status}</Badge>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {inv.invitedBy.email}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {new Date(inv.expiresAt).toLocaleDateString()}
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
