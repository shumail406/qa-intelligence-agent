import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Activity,
  BarChart3,
  BrainCircuit,
  ClipboardList,
  FileText,
  FolderKanban,
  Layers,
  ListChecks,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { prisma } from '@/lib/db';
import { requirePageWorkspace } from '@/lib/auth/page-workspace';
import { workspacePath } from '@/lib/workspaces/active';
import { buildProjectSummary } from '@/lib/reports/summary';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ReportCharts } from './report-charts';
import { ReportExports } from './report-exports';

export const dynamic = 'force-dynamic';

type Accent = 'indigo' | 'sky' | 'amber' | 'emerald' | 'rose' | 'violet';

export default async function ReportsPage({
  params,
  searchParams,
}: {
  params: { workspaceSlug: string };
  searchParams: { projectId?: string };
}) {
  const ctx = await requirePageWorkspace(params.workspaceSlug);
  const ws = (path: string) => workspacePath(params.workspaceSlug, path);
  const projects = await prisma.project.findMany({
    where: { workspaceId: ctx.workspaceId },
    orderBy: { updatedAt: 'desc' },
    select: { id: true, name: true },
  });

  if (searchParams.projectId && !projects.some((p) => p.id === searchParams.projectId)) {
    notFound();
  }
  const projectId = searchParams.projectId ?? projects[0]?.id;
  const summary = projectId ? await buildProjectSummary(projectId) : null;

  const riskAccent: Accent = summary
    ? summary.riskScore >= 67
      ? 'rose'
      : summary.riskScore >= 34
        ? 'amber'
        : 'emerald'
    : 'rose';

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-violet-50 via-background to-background p-6 dark:from-violet-500/10 dark:via-background dark:to-background md:p-8">
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-200/60 bg-white/70 px-3 py-1 text-xs font-medium text-violet-700 shadow-sm backdrop-blur dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-200">
              <BarChart3 className="h-3.5 w-3.5" />
              Project reports
            </div>
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
              Reports
            </h1>
            <p className="text-sm text-muted-foreground md:text-base">
              Dashboards, coverage, risk scoring and exports — computed locally from
              the current state of each project.
            </p>
          </div>
          {summary && (
            <div className="flex flex-col items-start gap-2 sm:items-end">
              <Badge
                variant="outline"
                className={`gap-1.5 ${accentBadge('indigo')}`}
              >
                <FolderKanban className="h-3 w-3" />
                {summary.project.name}
              </Badge>
              <p className="text-xs text-muted-foreground">
                {summary.totals.requirements} requirement
                {summary.totals.requirements === 1 ? '' : 's'} ·{' '}
                {summary.totals.testCases} test case
                {summary.totals.testCases === 1 ? '' : 's'}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Project selector */}
      {projects.length > 0 && (
        <section>
          <div className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Select project
          </div>
          <nav className="flex flex-wrap gap-2">
            {projects.map((p) => {
              const active = p.id === projectId;
              return (
                <Link
                  key={p.id}
                  href={ws(`/reports?projectId=${p.id}`)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                      : 'border-border bg-background text-foreground/80 hover:border-border/80 hover:bg-accent'
                  }`}
                >
                  <FolderKanban className="h-3.5 w-3.5" />
                  {p.name}
                </Link>
              );
            })}
          </nav>
        </section>
      )}

      {!summary ? (
        <Card>
          <CardContent className="py-16 text-center">
            <div
              className={`mx-auto mb-3 inline-flex rounded-xl p-3 ${accentChip('violet')}`}
            >
              <BarChart3 className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium">No data yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Create a project, upload a document, and run analysis to see reports here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* KPI tiles */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <KpiTile
              label="Documents"
              value={summary.totals.documents}
              icon={FileText}
              accent="sky"
              sub="uploaded"
            />
            <KpiTile
              label="Requirements"
              value={summary.totals.requirements}
              icon={ListChecks}
              accent="amber"
              sub="extracted"
            />
            <KpiTile
              label="Test cases"
              value={summary.totals.testCases}
              icon={ClipboardList}
              accent="emerald"
              sub="generated"
            />
            <KpiTile
              label="Scenarios"
              value={summary.totals.scenarios}
              icon={Layers}
              accent="violet"
              sub="drafted"
            />
            <KpiTile
              label="Risks"
              value={summary.totals.risks}
              icon={ShieldAlert}
              accent="rose"
              sub="tracked"
            />
          </section>

          {/* Scorecards */}
          <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Scorecard
              title="Test coverage"
              subtitle="Link-based (requirements with ≥ 1 test)"
              value={`${summary.coveragePercent}%`}
              progress={summary.coveragePercent}
              icon={Activity}
              accent="emerald"
              footer={
                <p className="text-xs text-muted-foreground">
                  Percent of requirements with at least one test case.
                </p>
              }
            />
            <Scorecard
              title="AI coverage score"
              subtitle="Model-graded, 0–100"
              value={
                summary.aiCoverageScore == null
                  ? '—'
                  : `${summary.aiCoverageScore}%`
              }
              progress={summary.aiCoverageScore ?? 0}
              icon={BrainCircuit}
              accent="indigo"
              footer={
                summary.aiCoverageScore == null ? (
                  <p className="text-xs text-muted-foreground">
                    Run coverage analysis on the project page.
                  </p>
                ) : summary.aiCoverageSummary ? (
                  <p className="line-clamp-2 text-xs text-muted-foreground">
                    {summary.aiCoverageSummary}
                  </p>
                ) : null
              }
            />
            <Scorecard
              title="Overall risk"
              subtitle="Weighted severity × likelihood"
              value={`${summary.riskScore}/100`}
              progress={summary.riskScore}
              icon={ShieldAlert}
              accent={riskAccent}
              footer={
                <div className="flex flex-wrap gap-1.5">
                  <Badge
                    variant="outline"
                    className={accentBadge('amber')}
                  >
                    Clarity {summary.avgClarity ?? '—'}/100
                  </Badge>
                  <Badge
                    variant="outline"
                    className={accentBadge('indigo')}
                  >
                    Review {summary.avgReview ?? '—'}/100
                  </Badge>
                </div>
              }
            />
          </section>

          {/* Charts */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <div className={`inline-flex rounded-lg p-2 ${accentChip('violet')}`}>
                <BarChart3 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold">Breakdowns</h2>
                <p className="text-xs text-muted-foreground">
                  Distribution of requirements, tests and risks
                </p>
              </div>
            </div>
            <ReportCharts
              priorityCounts={summary.priorityCounts}
              categoryCounts={summary.categoryCounts}
              testTypeCounts={summary.testTypeCounts}
              riskSeverityCounts={summary.riskSeverityCounts}
            />
          </section>

          {/* Exports */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <div className={`inline-flex rounded-lg p-2 ${accentChip('indigo')}`}>
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold">Export and executive summary</h2>
                <p className="text-xs text-muted-foreground">
                  Download reports or generate a model-written summary
                </p>
              </div>
            </div>
            <ReportExports
              projectId={summary.project.id}
              projectName={summary.project.name}
            />
          </section>
        </>
      )}
    </div>
  );
}

function KpiTile({
  label,
  value,
  icon: Icon,
  accent,
  sub,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  accent: Accent;
  sub: string;
}) {
  return (
    <Card className="border-border/70 transition-all hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-md">
      <CardContent className="space-y-3 p-4">
        <div className={`inline-flex rounded-lg p-2 ${accentChip(accent)}`}>
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <div className="text-3xl font-semibold tracking-tight tabular-nums">
            {value}
          </div>
          <div className="text-xs font-medium text-foreground/80">{label}</div>
          <div className="text-[11px] text-muted-foreground">{sub}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function Scorecard({
  title,
  subtitle,
  value,
  progress,
  icon: Icon,
  accent,
  footer,
}: {
  title: string;
  subtitle: string;
  value: string;
  progress: number;
  icon: React.ComponentType<{ className?: string }>;
  accent: Accent;
  footer?: React.ReactNode;
}) {
  return (
    <Card className="transition-all hover:border-primary/60 hover:shadow-md">
      <CardHeader className="space-y-1 pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardDescription className="text-[11px] font-medium uppercase tracking-wider">
              {title}
            </CardDescription>
            <CardTitle className="text-3xl font-semibold tracking-tight tabular-nums">
              {value}
            </CardTitle>
          </div>
          <div className={`inline-flex rounded-lg p-2 ${accentChip(accent)}`}>
            <Icon className="h-4 w-4" />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <Progress value={progress} className="h-2" />
        {footer}
      </CardContent>
    </Card>
  );
}

function accentChip(accent: Accent): string {
  switch (accent) {
    case 'indigo':
      return 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300';
    case 'sky':
      return 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300';
    case 'amber':
      return 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300';
    case 'emerald':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300';
    case 'rose':
      return 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300';
    case 'violet':
      return 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300';
  }
}

function accentBadge(accent: Accent): string {
  switch (accent) {
    case 'indigo':
      return 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300';
    case 'sky':
      return 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300';
    case 'amber':
      return 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300';
    case 'emerald':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300';
    case 'rose':
      return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300';
    case 'violet':
      return 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300';
  }
}
