import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePageWorkspace } from '@/lib/auth/page-workspace';
import { workspacePath } from '@/lib/workspaces/active';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ReviewTestCaseButton } from './review-button';

export const dynamic = 'force-dynamic';

export default async function TestCasePage({
  params,
}: {
  params: { workspaceSlug: string; id: string };
}) {
  const ctx = await requirePageWorkspace(params.workspaceSlug);
  const ws = (path: string) => workspacePath(params.workspaceSlug, path);
  const tc = await prisma.testCase.findUnique({
    where: { id: params.id },
    include: {
      project: true,
      requirement: true,
    },
  });
  if (!tc || tc.project.workspaceId !== ctx.workspaceId) notFound();

  const steps = JSON.parse(tc.stepsJson) as string[];
  const review = tc.reviewNotes ? JSON.parse(tc.reviewNotes) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-sm text-muted-foreground">
            <Link href={ws(`/projects/${tc.project.id}`)} className="hover:underline">
              {tc.project.name}
            </Link>
            {' · '}
            <Link href={ws(`/requirements/${tc.requirement.id}`)} className="hover:underline">
              {tc.requirement.refCode} {tc.requirement.title}
            </Link>
          </div>
          <h1 className="text-2xl font-semibold">
            <span className="font-mono text-base text-muted-foreground">{tc.refCode}</span>{' '}
            {tc.title}
          </h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant="outline">{tc.type}</Badge>
            <Badge>{tc.priority}</Badge>
            {tc.reviewScore != null && (
              <Badge variant={tc.reviewScore >= 70 ? 'success' : 'warning'}>
                Review {tc.reviewScore}/100
              </Badge>
            )}
          </div>
        </div>
        <ReviewTestCaseButton testCaseId={tc.id} hasReview={tc.reviewScore != null} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Specification</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <div className="text-xs font-medium uppercase text-muted-foreground">Objective</div>
              <p>{tc.objective}</p>
            </div>
            <div>
              <div className="text-xs font-medium uppercase text-muted-foreground">Preconditions</div>
              <p>{tc.preconditions || '—'}</p>
            </div>
            <div>
              <div className="text-xs font-medium uppercase text-muted-foreground">Steps</div>
              <ol className="mt-1 list-decimal space-y-1 pl-5">
                {steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </div>
            <div>
              <div className="text-xs font-medium uppercase text-muted-foreground">Expected result</div>
              <p>{tc.expected}</p>
            </div>
          </CardContent>
        </Card>

        {review && (
          <Card>
            <CardHeader>
              <CardTitle>Review</CardTitle>
              <CardDescription>Score {review.score}/100</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {review.issues?.length === 0 ? (
                <p className="text-muted-foreground">No issues reported.</p>
              ) : (
                review.issues?.map(
                  (
                    i: { severity: string; kind: string; detail: string },
                    idx: number,
                  ) => (
                    <div key={idx} className="rounded-md border p-2">
                      <div className="flex gap-2">
                        <Badge
                          variant={
                            i.severity === 'critical'
                              ? 'destructive'
                              : i.severity === 'warning'
                              ? 'warning'
                              : 'secondary'
                          }
                        >
                          {i.severity}
                        </Badge>
                        <span className="text-xs font-mono text-muted-foreground">{i.kind}</span>
                      </div>
                      <p className="mt-1">{i.detail}</p>
                    </div>
                  ),
                )
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
