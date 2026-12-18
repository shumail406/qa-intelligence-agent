'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { workspaceFetch } from '@/lib/workspaces/client';

type CoverageReport = {
  coveredRequirementIds: string[];
  gaps: Array<{
    requirementId: string;
    requirementRef?: string;
    missingArea: string;
    severity: string;
    recommendedTests: string[];
  }>;
  overallScore: number;
  summary: string;
};

export function CoveragePanel({
  projectId,
  initialReport,
  generatedAt,
}: {
  projectId: string;
  initialReport: CoverageReport | null;
  generatedAt?: string;
}) {
  const router = useRouter();
  const [report, setReport] = useState<CoverageReport | null>(initialReport);
  const [when, setWhen] = useState<string | undefined>(generatedAt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await workspaceFetch(`/api/projects/${projectId}/coverage`, { method: 'POST' });
      const data = await r.json();
      if (!r.ok) {
        setError(data.error ?? 'Coverage analysis failed.');
        return;
      }
      setReport(data.report);
      setWhen(new Date().toISOString());
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle>Test coverage</CardTitle>
            <CardDescription>
              {report
                ? `Last analyzed ${when ? new Date(when).toLocaleString() : ''}`
                : 'Not analyzed yet.'}
            </CardDescription>
          </div>
          <Button onClick={run} disabled={busy}>
            {busy ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Target className="mr-2 h-4 w-4" />
            )}
            {report ? 'Re-analyze' : 'Analyze coverage'}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-sm text-destructive">
            {error}
          </div>
        )}
        {report ? (
          <>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span>Overall coverage</span>
                <span className="font-semibold">{report.overallScore}%</span>
              </div>
              <Progress value={report.overallScore} />
              <p className="text-xs text-muted-foreground">{report.summary}</p>
            </div>
            <div>
              <h4 className="mb-2 text-sm font-medium">Gaps ({report.gaps.length})</h4>
              {report.gaps.length === 0 ? (
                <p className="text-sm text-muted-foreground">No gaps detected. Nice.</p>
              ) : (
                <div className="space-y-2">
                  {report.gaps.map((g, i) => (
                    <div key={i} className="rounded-md border p-2 text-sm">
                      <div className="mb-1 flex items-center gap-2">
                        <Badge
                          variant={
                            g.severity === 'critical'
                              ? 'destructive'
                              : g.severity === 'high'
                              ? 'warning'
                              : 'secondary'
                          }
                        >
                          {g.severity}
                        </Badge>
                        {g.requirementRef && (
                          <span className="font-mono text-xs text-muted-foreground">
                            {g.requirementRef}
                          </span>
                        )}
                      </div>
                      <p>{g.missingArea}</p>
                      {g.recommendedTests.length > 0 && (
                        <ul className="mt-1 list-disc pl-5 text-xs text-muted-foreground">
                          {g.recommendedTests.map((t, j) => (
                            <li key={j}>{t}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Run coverage analysis to see which requirements are not yet tested.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
