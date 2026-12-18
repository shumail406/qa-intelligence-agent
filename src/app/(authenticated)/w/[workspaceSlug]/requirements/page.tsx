import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ListChecks, ShieldAlert, ClipboardList, FolderKanban } from 'lucide-react';
import { prisma } from '@/lib/db';
import { requirePageWorkspace } from '@/lib/auth/page-workspace';
import { workspacePath } from '@/lib/workspaces/active';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function RequirementsPage({
  params,
  searchParams,
}: {
  params: { workspaceSlug: string };
  searchParams: { projectId?: string };
}) {
  if (searchParams.projectId) {
    return (
      <ProjectRequirements
        workspaceSlug={params.workspaceSlug}
        projectId={searchParams.projectId}
      />
    );
  }
  return <ProjectTiles workspaceSlug={params.workspaceSlug} />;
}

async function ProjectTiles({ workspaceSlug }: { workspaceSlug: string }) {
  const ctx = await requirePageWorkspace(workspaceSlug);
  const ws = (path: string) => workspacePath(workspaceSlug, path);
  const projects = await prisma.project.findMany({
    where: { workspaceId: ctx.workspaceId },
    orderBy: { updatedAt: 'desc' },
    include: {
      _count: { select: { requirements: true, testCases: true } },
      requirements: { select: { clarityScore: true } },
    },
  });

  const totalReqs = projects.reduce((n, p) => n + p._count.requirements, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Requirements</h1>
        <p className="text-sm text-muted-foreground">
          Pick a project to see its requirements. {totalReqs} requirement
          {totalReqs === 1 ? '' : 's'} across {projects.length} project
          {projects.length === 1 ? '' : 's'}.
        </p>
      </div>

      {projects.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No projects yet.{' '}
            <Link href={ws('/projects')} className="underline">
              Create a project
            </Link>{' '}
            to get started.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => {
            const clarityScores = p.requirements
              .map((r) => r.clarityScore)
              .filter((s): s is number => typeof s === 'number');
            const avgClarity =
              clarityScores.length > 0
                ? Math.round(
                    clarityScores.reduce((a, b) => a + b, 0) / clarityScores.length,
                  )
                : null;
            return (
              <Link key={p.id} href={ws(`/requirements?projectId=${p.id}`)}>
                <Card className="h-full transition-colors hover:border-primary">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <FolderKanban className="h-4 w-4 text-muted-foreground" />
                        {p.name}
                      </CardTitle>
                      <Badge variant="outline">
                        {p._count.requirements} req
                        {p._count.requirements === 1 ? '' : 's'}
                      </Badge>
                    </div>
                    {p.description && (
                      <CardDescription className="line-clamp-2">
                        {p.description}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2 text-xs">
                    <Badge variant="outline" className="gap-1">
                      <ClipboardList className="h-3 w-3" />
                      {p._count.testCases} tests
                    </Badge>
                    <Badge variant="outline" className="gap-1">
                      <ListChecks className="h-3 w-3" />
                      {avgClarity == null ? '—' : `clarity ${avgClarity}`}
                    </Badge>
                    <span className="ml-auto text-muted-foreground">
                      updated {new Date(p.updatedAt).toLocaleDateString()}
                    </span>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

async function ProjectRequirements({
  workspaceSlug,
  projectId,
}: {
  workspaceSlug: string;
  projectId: string;
}) {
  const ctx = await requirePageWorkspace(workspaceSlug);
  const ws = (path: string) => workspacePath(workspaceSlug, path);
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      requirements: {
        orderBy: { refCode: 'asc' },
        include: {
          _count: { select: { testCases: true, scenarios: true, risks: true } },
        },
      },
    },
  });
  if (!project || project.workspaceId !== ctx.workspaceId) notFound();

  const risks = project.requirements.reduce((n, r) => n + r._count.risks, 0);
  const tests = project.requirements.reduce((n, r) => n + r._count.testCases, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href={ws('/requirements')}
            className="mb-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3 w-3" />
            All projects
          </Link>
          <h1 className="text-2xl font-semibold">{project.name}</h1>
          {project.description && (
            <p className="text-sm text-muted-foreground">{project.description}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline" className="gap-1">
            <ListChecks className="h-3 w-3" />
            {project.requirements.length} requirements
          </Badge>
          <Badge variant="outline" className="gap-1">
            <ClipboardList className="h-3 w-3" />
            {tests} test cases
          </Badge>
          <Badge variant="outline" className="gap-1">
            <ShieldAlert className="h-3 w-3" />
            {risks} risks
          </Badge>
          <Link href={ws(`/projects/${project.id}`)}>
            <Button variant="outline" size="sm">
              Open project
            </Button>
          </Link>
        </div>
      </div>

      {project.requirements.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No requirements yet. Upload a document and run <em>Analyze requirements</em>.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Requirements</CardTitle>
            <CardDescription>{project.requirements.length} total</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-3 py-2">Ref</th>
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2">Priority</th>
                    <th className="px-3 py-2">Clarity</th>
                    <th className="px-3 py-2">Tests</th>
                    <th className="px-3 py-2">Risks</th>
                  </tr>
                </thead>
                <tbody>
                  {project.requirements.map((r) => (
                    <tr key={r.id} className="border-t">
                      <td className="px-3 py-2 font-mono text-xs">{r.refCode}</td>
                      <td className="px-3 py-2">
                        <Link
                          href={ws(`/requirements/${r.id}`)}
                          className="font-medium hover:underline"
                        >
                          {r.title}
                        </Link>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="outline">{r.category}</Badge>
                      </td>
                      <td className="px-3 py-2">
                        <PriorityBadge priority={r.priority} />
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {r.clarityScore == null ? '—' : `${r.clarityScore}/100`}
                      </td>
                      <td className="px-3 py-2">{r._count.testCases}</td>
                      <td className="px-3 py-2">{r._count.risks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  const map: Record<string, 'default' | 'secondary' | 'destructive' | 'warning'> = {
    critical: 'destructive',
    high: 'warning',
    medium: 'default',
    low: 'secondary',
  };
  return <Badge variant={map[priority] ?? 'secondary'}>{priority}</Badge>;
}
