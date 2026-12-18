import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePageWorkspace } from '@/lib/auth/page-workspace';
import { workspacePath } from '@/lib/workspaces/active';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const dynamic = 'force-dynamic';

const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 } as const;

export default async function RisksPage({
  params,
}: {
  params: { workspaceSlug: string };
}) {
  const ctx = await requirePageWorkspace(params.workspaceSlug);
  const ws = (path: string) => workspacePath(params.workspaceSlug, path);
  const risks = await prisma.riskItem.findMany({
    where: { requirement: { project: { workspaceId: ctx.workspaceId } } },
    orderBy: { createdAt: 'desc' },
    include: {
      requirement: {
        select: { id: true, refCode: true, title: true, project: { select: { id: true, name: true } } },
      },
    },
  });
  const sorted = risks.sort(
    (a, b) =>
      (severityOrder[a.severity as keyof typeof severityOrder] ?? 99) -
      (severityOrder[b.severity as keyof typeof severityOrder] ?? 99),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Risks</h1>
        <p className="text-sm text-muted-foreground">
          Risks identified across all requirements, ordered by severity.
        </p>
      </div>
      {sorted.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No risks yet. Run risk analysis from a requirement.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>All risks</CardTitle>
            <CardDescription>{sorted.length} total</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {sorted.map((r) => (
              <div key={r.id} className="rounded-md border p-3 text-sm">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      r.severity === 'critical'
                        ? 'destructive'
                        : r.severity === 'high'
                        ? 'warning'
                        : 'secondary'
                    }
                  >
                    {r.severity}
                  </Badge>
                  <Badge variant="outline">{r.category}</Badge>
                  <Badge variant="outline">{r.likelihood}</Badge>
                  <Link
                    href={ws(`/requirements/${r.requirement.id}`)}
                    className="ml-auto text-xs text-muted-foreground hover:underline"
                  >
                    {r.requirement.project.name} · {r.requirement.refCode}
                  </Link>
                </div>
                <p>{r.description}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  <strong>Mitigation:</strong> {r.mitigation}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
