import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePageWorkspace } from '@/lib/auth/page-workspace';
import { workspacePath } from '@/lib/workspaces/active';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { RequirementActions } from './requirement-actions';

export const dynamic = 'force-dynamic';

export default async function RequirementDetail({
  params,
}: {
  params: { workspaceSlug: string; id: string };
}) {
  const ctx = await requirePageWorkspace(params.workspaceSlug);
  const ws = (path: string) => workspacePath(params.workspaceSlug, path);
  const req = await prisma.requirement.findUnique({
    where: { id: params.id },
    include: {
      project: true,
      document: true,
      scenarios: { orderBy: { createdAt: 'asc' } },
      testCases: { orderBy: { refCode: 'asc' } },
      risks: { orderBy: { severity: 'asc' } },
    },
  });
  if (!req || req.project.workspaceId !== ctx.workspaceId) notFound();

  const clarity = req.clarityNotes ? JSON.parse(req.clarityNotes) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-sm text-muted-foreground">
            <Link href={ws(`/projects/${req.project.id}`)} className="hover:underline">
              {req.project.name}
            </Link>
            {' · '}
            {req.document && (
              <Link href={ws(`/documents/${req.document.id}`)} className="hover:underline">
                {req.document.fileName}
              </Link>
            )}
          </div>
          <h1 className="text-2xl font-semibold">
            <span className="font-mono text-base text-muted-foreground">{req.refCode}</span>{' '}
            {req.title}
          </h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant="outline">{req.category}</Badge>
            <Badge>{req.priority}</Badge>
            {req.clarityScore != null && (
              <Badge variant={req.clarityScore >= 70 ? 'success' : 'warning'}>
                Clarity {req.clarityScore}/100
              </Badge>
            )}
          </div>
        </div>
        <RequirementActions
          requirementId={req.id}
          hasScenarios={req.scenarios.length > 0}
          hasTestCases={req.testCases.length > 0}
          hasRisks={req.risks.length > 0}
          hasClarity={req.clarityScore != null}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Description</CardTitle>
          {req.source && <CardDescription>Source: {req.source}</CardDescription>}
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-wrap text-sm">{req.description}</p>
        </CardContent>
      </Card>

      {clarity && (
        <Card>
          <CardHeader>
            <CardTitle>Clarity review</CardTitle>
            <CardDescription>Score {clarity.score}/100 · {clarity.summary}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {clarity.issues?.length === 0 ? (
              <p className="text-sm text-muted-foreground">No issues reported.</p>
            ) : (
              clarity.issues?.map((issue: { severity: string; kind: string; detail: string; suggestion?: string }, i: number) => (
                <div key={i} className="rounded-md border p-2 text-sm">
                  <div className="flex gap-2">
                    <Badge
                      variant={
                        issue.severity === 'critical'
                          ? 'destructive'
                          : issue.severity === 'warning'
                          ? 'warning'
                          : 'secondary'
                      }
                    >
                      {issue.severity}
                    </Badge>
                    <span className="text-xs font-mono text-muted-foreground">{issue.kind}</span>
                  </div>
                  <p className="mt-1">{issue.detail}</p>
                  {issue.suggestion && (
                    <p className="mt-1 text-xs text-muted-foreground">Suggestion: {issue.suggestion}</p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {req.scenarios.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Scenarios ({req.scenarios.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {req.scenarios.map((s) => (
              <div key={s.id} className="rounded-md border p-3 text-sm">
                <div className="mb-1 flex gap-2">
                  <Badge variant="outline">{s.type}</Badge>
                  <Badge>{s.priority}</Badge>
                </div>
                <div className="font-medium">{s.title}</div>
                <div className="text-muted-foreground">{s.description}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {req.testCases.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Test cases ({req.testCases.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-3 py-2">Ref</th>
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Priority</th>
                    <th className="px-3 py-2">Review</th>
                  </tr>
                </thead>
                <tbody>
                  {req.testCases.map((tc) => (
                    <tr key={tc.id} className="border-t">
                      <td className="px-3 py-2 font-mono text-xs">{tc.refCode}</td>
                      <td className="px-3 py-2">
                        <Link href={ws(`/test-cases/${tc.id}`)} className="font-medium hover:underline">
                          {tc.title}
                        </Link>
                      </td>
                      <td className="px-3 py-2"><Badge variant="outline">{tc.type}</Badge></td>
                      <td className="px-3 py-2"><Badge>{tc.priority}</Badge></td>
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

      {req.risks.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Risks ({req.risks.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {req.risks.map((r) => (
              <div key={r.id} className="rounded-md border p-3 text-sm">
                <div className="mb-1 flex flex-wrap gap-2">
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
