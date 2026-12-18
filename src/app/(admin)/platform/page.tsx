import Link from 'next/link';
import { Building2, Users, Mail, FolderKanban } from 'lucide-react';
import { prisma } from '@/lib/db';
import { requirePagePlatformAdmin } from '@/lib/auth/page-workspace';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function PlatformOverviewPage() {
  await requirePagePlatformAdmin();
  const [workspaces, users, pendingInvites, projects] = await Promise.all([
    prisma.workspace.count(),
    prisma.user.count(),
    prisma.invitation.count({ where: { status: 'PENDING' } }),
    prisma.project.count(),
  ]);

  const cards = [
    {
      label: 'Workspaces',
      value: workspaces,
      href: '/platform/workspaces',
      icon: Building2,
      desc: 'Tenant workspaces',
    },
    {
      label: 'Users',
      value: users,
      href: '/platform/users',
      icon: Users,
      desc: 'Registered accounts',
    },
    {
      label: 'Pending invitations',
      value: pendingInvites,
      href: '/platform/invitations',
      icon: Mail,
      desc: 'Awaiting acceptance',
    },
    {
      label: 'Projects',
      value: projects,
      href: '/platform/workspaces',
      icon: FolderKanban,
      desc: 'Across all workspaces',
    },
  ];

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Platform admin</h1>
        <p className="text-sm text-muted-foreground">
          Read-only overview of every workspace and account on this deployment.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label}>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-2">
                  <Icon className="h-4 w-4" />
                  {card.label}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-3xl font-semibold">{card.value}</div>
                <p className="text-xs text-muted-foreground">{card.desc}</p>
                <Link href={card.href}>
                  <Button variant="outline" size="sm" className="mt-1">
                    View
                  </Button>
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </>
  );
}
