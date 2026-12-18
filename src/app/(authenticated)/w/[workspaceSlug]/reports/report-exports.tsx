'use client';
import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { workspaceFetch } from '@/lib/workspaces/client';

type Summary = {
  executiveSummary: string;
  keyMetrics: {
    totalRequirements: number;
    totalTestCases: number;
    coverageScore: number;
    riskScore: number;
  };
  topRisks: string[];
  recommendations: string[];
};

export function ReportExports({
  projectId,
  projectName,
}: {
  projectId: string;
  projectName: string;
}) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    workspaceFetch(`/api/projects/${projectId}/export/summary`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        setSummary(d.report ?? null);
        setGeneratedAt(d.generatedAt ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await workspaceFetch(`/api/projects/${projectId}/export/summary`, { method: 'POST' });
      const data = await r.json();
      if (!r.ok) {
        setError(data.error ?? 'Report generation failed.');
        return;
      }
      setSummary(data.report);
      setGeneratedAt(new Date().toISOString());
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>Executive summary</CardTitle>
              <CardDescription>
                {generatedAt
                  ? `Generated ${new Date(generatedAt).toLocaleString()}`
                  : 'Not generated yet.'}
              </CardDescription>
            </div>
            <Button onClick={generate} disabled={busy}>
              {busy ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              {summary ? 'Re-generate' : 'Generate with AI'}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {error && (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-destructive">
              {error}
            </div>
          )}
          {summary ? (
            <>
              <p>{summary.executiveSummary}</p>
              {summary.topRisks.length > 0 && (
                <div>
                  <div className="text-xs font-medium uppercase text-muted-foreground">
                    Top risks
                  </div>
                  <ul className="list-disc pl-5">
                    {summary.topRisks.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
              {summary.recommendations.length > 0 && (
                <div>
                  <div className="text-xs font-medium uppercase text-muted-foreground">
                    Recommendations
                  </div>
                  <ul className="list-disc pl-5">
                    {summary.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">
              Generate an AI-written executive summary with top risks and recommendations.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Download</CardTitle>
          <CardDescription>
            All exports are rendered locally from your SQLite database — "{projectName}".
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <a href={`/api/projects/${projectId}/export/excel`}>
            <Button variant="outline">
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Excel (.xlsx)
            </Button>
          </a>
          <a href={`/api/projects/${projectId}/export/pdf`}>
            <Button variant="outline">
              <FileText className="mr-2 h-4 w-4" />
              PDF (.pdf)
            </Button>
          </a>
          <a
            href={`/api/projects/${projectId}/export/json`}
            download={`${projectName}.json`}
          >
            <Button variant="ghost">
              <Download className="mr-2 h-4 w-4" />
              JSON
            </Button>
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
