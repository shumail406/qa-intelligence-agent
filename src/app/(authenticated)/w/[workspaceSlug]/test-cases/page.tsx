import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ClipboardList,
  FolderKanban,
  ListChecks,
  SearchCheck,
} from 'lucide-react';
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

export default async function TestCasesPage({
  params,
  searchParams,
}: {
  params: { workspaceSlug: string };
  searchParams: { projectId?: string };
}) {
  if (searchParams.projectId) {
    return (
      <ProjectTestCases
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
      _count: { select: { testCases: true, requirements: true } },
      testCases: { select: { reviewScore: true } },
    },
  });

  const totalTests = projects.reduce((n, p) => n + p._count.testCases, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Test cases</h1>
        <p className="text-sm text-muted-foreground">
          Pick a project to see its test cases. {totalTests} test case
          {totalTests === 1 ? '' : 's'} across {projects.length} project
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
            const reviewScores = p.testCases
              .map((t) => t.reviewScore)
              .filter((s): s is number => typeof s === 'number');
            const avgReview =
              reviewScores.length > 0
                ? Math.round(
                    reviewScores.reduce((a, b) => a + b, 0) / reviewScores.length,
                  )
                : null;
            return (
              <Link key={p.id} href={ws(`/test-cases?projectId=${p.id}`)}>
                <Card className="h-full transition-colors hover:border-primary">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <FolderKanban className="h-4 w-4 text-muted-foreground" />
                        {p.name}
                      </CardTitle>
                      <Badge variant="outline">
                        {p._count.testCases} test
                        {p._count.testCases === 1 ? '' : 's'}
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
                      <ListChecks className="h-3 w-3" />
                      {p._count.requirements} reqs
                    </Badge>
                    <Badge variant="outline" className="gap-1">
                      <SearchCheck className="h-3 w-3" />
                      {avgReview == null ? '—' : `review ${avgReview}`}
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

async function ProjectTestCases({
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
      testCases: {
        orderBy: { refCode: 'asc' },
        include: {
          requirement: { select: { id: true, refCode: true, title: true } },
        },
      },
    },
  });
  if (!project || project.workspaceId !== ctx.workspaceId) notFound();

  const reviewScores = project.testCases
    .map((t) => t.reviewScore)
    .filter((s): s is number => typeof s === 'number');
  const avgReview =
    reviewScores.length > 0
      ? Math.round(reviewScores.reduce((a, b) => a + b, 0) / reviewScores.length)
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href={ws('/test-cases')}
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
            <ClipboardList className="h-3 w-3" />
            {project.testCases.length} test cases
          </Badge>
          <Badge variant="outline" className="gap-1">
            <SearchCheck className="h-3 w-3" />
            {avgReview == null ? 'not reviewed' : `avg review ${avgReview}/100`}
          </Badge>
          <Link href={ws(`/projects/${project.id}`)}>
            <Button variant="outline" size="sm">
              Open project
            </Button>
          </Link>
        </div>
      </div>

      {project.testCases.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No test cases yet. Open a requirement and click <em>Generate test cases</em>.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Test cases</CardTitle>
            <CardDescription>{project.testCases.length} total</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-3 py-2">Ref</th>
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2">Requirement</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Priority</th>
                    <th className="px-3 py-2">Review</th>
                  </tr>
                </thead>
                <tbody>
                  {project.testCases.map((tc) => (
                    <tr key={tc.id} className="border-t">
                      <td className="px-3 py-2 font-mono text-xs">{tc.refCode}</td>
                      <td className="px-3 py-2">
                        <Link
                          href={ws(`/test-cases/${tc.id}`)}
                          className="font-medium hover:underline"
                        >
                          {tc.title}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">
                        <Link
                          href={ws(`/requirements/${tc.requirement.id}`)}
                          className="hover:underline"
                        >
                          {tc.requirement.refCode}
                        </Link>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="outline">{tc.type}</Badge>
                      </td>
                      <td className="px-3 py-2">
                        <PriorityBadge priority={tc.priority} />
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {tc.reviewScore == null ? '—' : `${tc.reviewScore}/100`}
                      </td>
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
