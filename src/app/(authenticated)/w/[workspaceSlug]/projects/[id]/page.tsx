import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePageWorkspace } from '@/lib/auth/page-workspace';
import { workspacePath } from '@/lib/workspaces/active';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FileText, ClipboardList, ListChecks, ShieldAlert, BarChart3 } from 'lucide-react';
import { CoveragePanel } from './coverage-panel';

export const dynamic = 'force-dynamic';

export default async function ProjectPage({
  params,
}: {
  params: { workspaceSlug: string; id: string };
}) {
  const ctx = await requirePageWorkspace(params.workspaceSlug);
  const ws = (path: string) => workspacePath(params.workspaceSlug, path);
  const project = await prisma.project.findUnique({
    where: { id: params.id },
    include: {
      documents: { orderBy: { createdAt: 'desc' } },
      requirements: {
        orderBy: { refCode: 'asc' },
        include: { _count: { select: { testCases: true, scenarios: true, risks: true } } },
      },
      _count: { select: { testCases: true, scenarios: true } },
    },
  });
  if (!project || project.workspaceId !== ctx.workspaceId) notFound();

  const coverage = await prisma.analysis.findFirst({
    where: { projectId: project.id, kind: 'coverage' },
    orderBy: { createdAt: 'desc' },
  });

  const risks = await prisma.riskItem.count({
    where: { requirement: { projectId: project.id } },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{project.name}</h1>
          {project.description && (
            <p className="text-sm text-muted-foreground">{project.description}</p>
          )}
        </div>
        <Link href={ws(`/reports?projectId=${project.id}`)}>
          <Button variant="outline">
            <BarChart3 className="mr-2 h-4 w-4" />
            Open reports
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Documents" value={project.documents.length} icon={FileText} />
        <StatCard label="Requirements" value={project.requirements.length} icon={ListChecks} />
        <StatCard label="Test cases" value={project._count.testCases} icon={ClipboardList} />
        <StatCard label="Risks" value={risks} icon={ShieldAlert} />
      </div>

      <CoveragePanel
        projectId={project.id}
        initialReport={coverage ? JSON.parse(coverage.payload) : null}
        generatedAt={coverage?.createdAt?.toISOString()}
      />

      <Card>
        <CardHeader>
          <CardTitle>Documents</CardTitle>
          <CardDescription>
            Upload more on the <Link href={ws('/documents')} className="underline">Documents page</Link>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {project.documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">No documents yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {project.documents.map((d) => (
                <li key={d.id}>
                  <Link href={ws(`/documents/${d.id}`)} className="font-medium hover:underline">
                    {d.fileName}
                  </Link>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {new Date(d.createdAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Requirements</CardTitle>
        </CardHeader>
        <CardContent>
          {project.requirements.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No requirements yet. Analyze a document to extract them.
            </p>
          ) : (
            <div className="overflow-hidden rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-3 py-2">Ref</th>
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2">Priority</th>
                    <th className="px-3 py-2">Tests</th>
                    <th className="px-3 py-2">Scenarios</th>
                    <th className="px-3 py-2">Risks</th>
                  </tr>
                </thead>
                <tbody>
                  {project.requirements.map((r) => (
                    <tr key={r.id} className="border-t">
                      <td className="px-3 py-2 font-mono text-xs">{r.refCode}</td>
                      <td className="px-3 py-2">
                        <Link href={ws(`/requirements/${r.id}`)} className="font-medium hover:underline">
                          {r.title}
                        </Link>
                      </td>
                      <td className="px-3 py-2"><Badge>{r.priority}</Badge></td>
                      <td className="px-3 py-2">{r._count.testCases}</td>
                      <td className="px-3 py-2">{r._count.scenarios}</td>
                      <td className="px-3 py-2">{r._count.risks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof FileText;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription className="flex items-center gap-2">
          <Icon className="h-4 w-4" />
          {label}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold">{value}</div>
      </CardContent>
    </Card>
  );
}
