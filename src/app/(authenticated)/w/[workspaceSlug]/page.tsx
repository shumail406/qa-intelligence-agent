import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  ClipboardList,
  FileText,
  FolderKanban,
  ListChecks,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { prisma } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import { requirePageWorkspace } from '@/lib/auth/page-workspace';
import { workspacePath } from '@/lib/workspaces/active';

export const dynamic = 'force-dynamic';

type Accent = 'indigo' | 'sky' | 'amber' | 'emerald' | 'rose' | 'violet';

async function getDashboardData(workspaceId: string) {
  const [
    projects,
    documents,
    requirements,
    testCases,
    risks,
    coveredRequirements,
    recentProjects,
  ] = await Promise.all([
    prisma.project.count({ where: { workspaceId } }),
    prisma.document.count({ where: { project: { workspaceId } } }),
    prisma.requirement.count({ where: { project: { workspaceId } } }),
    prisma.testCase.count({ where: { project: { workspaceId } } }),
    prisma.riskItem.count({
      where: { requirement: { project: { workspaceId } } },
    }),
    prisma.requirement.count({
      where: { project: { workspaceId }, testCases: { some: {} } },
    }),
    prisma.project.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: 'desc' },
      take: 4,
      include: {
        _count: {
          select: {
            requirements: true,
            testCases: true,
            documents: true,
          },
        },
      },
    }),
  ]);

  const coveragePercent =
    requirements === 0 ? 0 : Math.round((coveredRequirements / requirements) * 100);

  return {
    counts: { projects, documents, requirements, testCases, risks },
    coverage: {
      covered: coveredRequirements,
      total: requirements,
      percent: coveragePercent,
    },
    recentProjects,
  };
}

function firstName(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? '';
  return first || name.trim();
}

export default async function Home({
  params,
}: {
  params: { workspaceSlug: string };
}) {
  const ctx = await requirePageWorkspace(params.workspaceSlug);
  const ws = (path: string) => workspacePath(params.workspaceSlug, path);
  const [{ counts, coverage, recentProjects }, session] = await Promise.all([
    getDashboardData(ctx.workspaceId),
    getSession(),
  ]);
  const greeting = session?.name
    ? `Welcome back, ${firstName(session.name)}.`
    : 'Welcome back.';

  const tiles: Array<{
    label: string;
    value: number;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: Accent;
    sub: string;
  }> = [
    {
      label: 'Projects',
      value: counts.projects,
      href: ws('/projects'),
      icon: FolderKanban,
      accent: 'indigo',
      sub: counts.projects === 1 ? 'workspace' : 'workspaces',
    },
    {
      label: 'Documents',
      value: counts.documents,
      href: ws('/documents'),
      icon: FileText,
      accent: 'sky',
      sub: 'uploaded specs',
    },
    {
      label: 'Requirements',
      value: counts.requirements,
      href: ws('/requirements'),
      icon: ListChecks,
      accent: 'amber',
      sub: 'extracted',
    },
    {
      label: 'Test cases',
      value: counts.testCases,
      href: ws('/test-cases'),
      icon: ClipboardList,
      accent: 'emerald',
      sub: 'generated',
    },
    {
      label: 'Risks',
      value: counts.risks,
      href: ws('/risks'),
      icon: ShieldAlert,
      accent: 'rose',
      sub: 'tracked',
    },
  ];

  const steps = [
    { n: 1, label: 'Create a project', href: ws('/projects') },
    { n: 2, label: 'Upload a spec', href: ws('/documents') },
    { n: 3, label: 'Extract requirements', href: ws('/requirements') },
    { n: 4, label: 'Generate tests', href: ws('/test-cases') },
    { n: 5, label: 'Review and export', href: ws('/reports') },
  ];

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-indigo-50 via-background to-background p-6 dark:from-indigo-500/10 dark:via-background dark:to-background md:p-8">
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/60 bg-white/70 px-3 py-1 text-xs font-medium text-indigo-700 shadow-sm backdrop-blur dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200">
              <Sparkles className="h-3.5 w-3.5" />
              QA Intelligence · local-first
            </div>
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
              {greeting}
            </h1>
            <p className="text-sm text-muted-foreground md:text-base">
              Upload specs, extract requirements, generate test cases and track risk —
              everything runs on this machine, powered by a local Ollama model.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <Badge
              variant="outline"
              className="gap-1.5 border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              100% local · zero cost
            </Badge>
            <Link href={ws('/settings')}>
              <Button size="sm" variant="outline" className="gap-2">
                <Zap className="h-3.5 w-3.5" />
                Model & Ollama settings
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* KPI tiles */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href} className="group">
            <Card className="h-full border-border/70 transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-md">
              <CardContent className="space-y-3 p-4">
                <div className={`inline-flex rounded-lg p-2 ${accentChip(t.accent)}`}>
                  <t.icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-3xl font-semibold tracking-tight">{t.value}</div>
                  <div className="text-xs font-medium text-foreground/80">{t.label}</div>
                  <div className="text-[11px] text-muted-foreground">{t.sub}</div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </section>

      {/* Coverage rail */}
      <section>
        <Card className="overflow-hidden">
          <div className="grid grid-cols-1 gap-0 md:grid-cols-[1fr,auto]">
            <div className="space-y-4 p-6">
              <div className="flex items-center gap-2">
                <div className={`inline-flex rounded-lg p-2 ${accentChip('violet')}`}>
                  <Activity className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base">Requirement coverage</CardTitle>
                  <CardDescription className="text-xs">
                    Share of requirements that have at least one test case
                  </CardDescription>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-end justify-between">
                  <div className="text-4xl font-semibold tracking-tight tabular-nums">
                    {coverage.percent}
                    <span className="text-xl text-muted-foreground">%</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {coverage.covered} / {coverage.total} requirements covered
                  </div>
                </div>
                <Progress value={coverage.percent} className="h-2" />
              </div>
            </div>
            <div className="hidden w-px bg-border md:block" />
            <div className="space-y-3 border-t bg-muted/20 p-6 md:border-l-0 md:border-t-0">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Deep dive
              </p>
              <Link href={ws('/reports')}>
                <Button variant="outline" className="w-full justify-between">
                  Open reports
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href={ws('/risks')}>
                <Button variant="outline" className="w-full justify-between">
                  View risk register
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      </section>

      {/* Two columns: recent projects + get started */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-base">Recent projects</CardTitle>
              <CardDescription>Most recently updated workspaces</CardDescription>
            </div>
            <Link href={ws('/projects')}>
              <Button variant="ghost" size="sm" className="gap-1 text-xs">
                All projects
                <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentProjects.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                No projects yet.{' '}
                <Link href={ws('/projects')} className="font-medium text-foreground underline">
                  Create your first project
                </Link>{' '}
                to get started.
              </div>
            ) : (
              recentProjects.map((p) => (
                <Link
                  key={p.id}
                  href={ws(`/projects/${p.id}`)}
                  className="group flex items-center justify-between gap-4 rounded-lg border border-transparent bg-muted/30 p-3 transition-colors hover:border-border hover:bg-muted/60"
                >
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div
                      className={`inline-flex rounded-md p-2 ${accentChip('indigo')}`}
                    >
                      <FolderKanban className="h-4 w-4" />
                    </div>
                    <div className="overflow-hidden">
                      <div className="truncate font-medium">{p.name}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {p.description || 'No description'}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-xs">
                    <Badge
                      variant="outline"
                      className="border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300"
                    >
                      {p._count.documents} docs
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
                    >
                      {p._count.requirements} reqs
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                    >
                      {p._count.testCases} tests
                    </Badge>
                    <ArrowRight className="ml-1 h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Get started</CardTitle>
            <CardDescription>
              Five steps from a spec to a shippable report.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {steps.map((s) => (
              <Link
                key={s.href}
                href={s.href}
                className="group flex items-center gap-3 rounded-lg border border-transparent p-2.5 transition-colors hover:border-border hover:bg-accent/50"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {s.n}
                </div>
                <div className="flex-1 text-sm font-medium">{s.label}</div>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
              </Link>
            ))}
          </CardContent>
        </Card>
      </section>

      {/* Why local banner */}
      <section>
        <Card className="border-indigo-100 bg-gradient-to-r from-indigo-50/60 via-background to-emerald-50/40 dark:border-indigo-500/20 dark:from-indigo-500/5 dark:to-emerald-500/5">
          <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-3 p-5">
            <div className="flex items-center gap-3">
              <div className={`inline-flex rounded-lg p-2 ${accentChip('violet')}`}>
                <Sparkles className="h-4 w-4" />
              </div>
              <h3 className="font-semibold">Why local?</h3>
            </div>
            <span className="hidden h-6 w-px bg-border/70 md:block" aria-hidden />
            <ValueProp title="No paid APIs" desc="No cloud calls, no billing." />
            <span className="hidden h-6 w-px bg-border/70 lg:block" aria-hidden />
            <ValueProp title="Data stays home" desc="Docs on disk, records in SQLite." />
            <span className="hidden h-6 w-px bg-border/70 lg:block" aria-hidden />
            <ValueProp title="Any model" desc="Switch Ollama models any time." />
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function ValueProp({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="text-sm font-medium">{title}</span>
      <span className="text-xs text-muted-foreground">— {desc}</span>
    </div>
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
