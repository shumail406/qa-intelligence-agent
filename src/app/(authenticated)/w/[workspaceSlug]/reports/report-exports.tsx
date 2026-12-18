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

export function filenameFromContentDisposition(
  header: string | null,
): string | null {
  if (!header) return null;
  const star = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim());
    } catch {
      // Fall through to the plain filename param.
    }
  }
  const quoted = /filename="([^"]+)"/i.exec(header);
  if (quoted) return quoted[1];
  const plain = /filename=([^;]+)/i.exec(header);
  return plain ? plain[1].trim() : null;
}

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
  const [downloading, setDownloading] = useState<
    'excel' | 'pdf' | 'json' | null
  >(null);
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

  const download = async (kind: 'excel' | 'pdf' | 'json') => {
    setDownloading(kind);
    setError(null);
    try {
      const r = await workspaceFetch(`/api/projects/${projectId}/export/${kind}`, {
        cache: 'no-store',
      });
      if (!r.ok) {
        const data = await r.json().catch(() => null);
        setError(data?.error ?? `Download failed (${r.status})`);
        return;
      }
      const blob = await r.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download =
        filenameFromContentDisposition(r.headers.get('content-disposition')) ??
        `${projectName}.${kind === 'excel' ? 'xlsx' : kind}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      setError('Download failed. Please try again.');
    } finally {
      setDownloading(null);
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
          <Button
            variant="outline"
            onClick={() => download('excel')}
            disabled={downloading !== null}
          >
            {downloading === 'excel' ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="mr-2 h-4 w-4" />
            )}
            Excel (.xlsx)
          </Button>
          <Button
            variant="outline"
            onClick={() => download('pdf')}
            disabled={downloading !== null}
          >
            {downloading === 'pdf' ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <FileText className="mr-2 h-4 w-4" />
            )}
            PDF (.pdf)
          </Button>
          <Button
            variant="ghost"
            onClick={() => download('json')}
            disabled={downloading !== null}
          >
            {downloading === 'json' ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            JSON
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
