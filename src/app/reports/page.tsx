import Link from 'next/link';
import { prisma } from '@/lib/db';
import { buildProjectSummary } from '@/lib/reports/summary';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ReportCharts } from './report-charts';
import { ReportExports } from './report-exports';

export const dynamic = 'force-dynamic';

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: { projectId?: string };
}) {
  const projects = await prisma.project.findMany({
    orderBy: { updatedAt: 'desc' },
    select: { id: true, name: true },
  });

  const projectId = searchParams.projectId ?? projects[0]?.id;
  const summary = projectId ? await buildProjectSummary(projectId) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Reports</h1>
          <p className="text-sm text-muted-foreground">
            Dashboards and exports for each project.
          </p>
        </div>
        {projects.length > 0 && (
          <nav className="flex flex-wrap gap-2">
            {projects.map((p) => (
              <Link
                key={p.id}
                href={`/reports?projectId=${p.id}`}
                className={`rounded-md border px-3 py-1 text-sm ${
                  p.id === projectId ? 'border-primary bg-primary/10' : 'hover:bg-accent'
                }`}
              >
                {p.name}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {!summary ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No data yet. Create a project, upload a document, and run analysis.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <MetricCard label="Documents" value={summary.totals.documents} />
            <MetricCard label="Requirements" value={summary.totals.requirements} />
            <MetricCard label="Test cases" value={summary.totals.testCases} />
            <MetricCard label="Scenarios" value={summary.totals.scenarios} />
            <MetricCard label="Risks" value={summary.totals.risks} />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Test coverage (link-based)</CardDescription>
                <CardTitle>{summary.coveragePercent}%</CardTitle>
              </CardHeader>
              <CardContent>
                <Progress value={summary.coveragePercent} />
                <p className="mt-2 text-xs text-muted-foreground">
                  Percent of requirements with ≥ 1 test case.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>AI coverage score</CardDescription>
                <CardTitle>
                  {summary.aiCoverageScore == null ? '—' : `${summary.aiCoverageScore}%`}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {summary.aiCoverageScore == null ? (
                  <p className="text-xs text-muted-foreground">
                    Run coverage analysis on the project page.
                  </p>
                ) : (
                  <>
                    <Progress value={summary.aiCoverageScore} />
                    {summary.aiCoverageSummary && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {summary.aiCoverageSummary}
                      </p>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Overall risk</CardDescription>
                <CardTitle>{summary.riskScore}/100</CardTitle>
              </CardHeader>
              <CardContent>
                <Progress value={summary.riskScore} />
                <div className="mt-2 flex gap-2 text-xs">
                  <Badge variant="outline">Clarity {summary.avgClarity ?? '—'}/100</Badge>
                  <Badge variant="outline">Review {summary.avgReview ?? '—'}/100</Badge>
                </div>
              </CardContent>
            </Card>
          </div>

          <ReportCharts
            priorityCounts={summary.priorityCounts}
            categoryCounts={summary.categoryCounts}
            testTypeCounts={summary.testTypeCounts}
            riskSeverityCounts={summary.riskSeverityCounts}
          />

          <ReportExports projectId={summary.project.id} projectName={summary.project.name} />
        </>
      )}
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold">{value}</div>
      </CardContent>
    </Card>
  );
}
