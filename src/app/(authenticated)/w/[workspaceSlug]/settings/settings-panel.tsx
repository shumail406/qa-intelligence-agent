'use client';
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { formatBytes } from '@/lib/utils';
import { workspaceFetch } from '@/lib/workspaces/client';

type ModelInfo = {
  name: string;
  size: number;
  modifiedAt: string;
  family?: string;
  parameterSize?: string;
};

type Status = {
  connected: boolean;
  version?: string;
  baseUrl: string;
  model?: string;
  error?: string;
};

export function SettingsPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [current, setCurrent] = useState<string>('');
  const [baseUrl, setBaseUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<null | { ok: boolean; message: string }>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [s, m] = await Promise.all([
        workspaceFetch('/api/ollama/status', { cache: 'no-store' }).then((r) => r.json()),
        workspaceFetch('/api/ollama/models', { cache: 'no-store' }).then((r) => r.json()),
      ]);
      setStatus(s);
      setModels(m.models ?? []);
      setCurrent(m.current ?? '');
      setBaseUrl(m.baseUrl ?? '');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const save = async () => {
    setSaving(true);
    try {
      await workspaceFetch('/api/ollama/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: current, baseUrl }),
      });
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  const runTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const r = await workspaceFetch('/api/ollama/test', { method: 'POST' });
      const data = await r.json();
      setTestResult({
        ok: !!data.ok,
        message: data.ok
          ? `Reply in ${data.latencyMs}ms: ${data.sample}`
          : `Failed: ${data.error}`,
      });
    } catch (err) {
      setTestResult({ ok: false, message: err instanceof Error ? err.message : String(err) });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Ollama Connection</CardTitle>
              <CardDescription>Local AI runtime status and version.</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={refresh} disabled={loading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            {status?.connected ? (
              <Badge variant="success" className="gap-1">
                <CheckCircle2 className="h-3 w-3" /> Connected
              </Badge>
            ) : (
              <Badge variant="destructive" className="gap-1">
                <XCircle className="h-3 w-3" /> Offline
              </Badge>
            )}
            <span className="text-sm text-muted-foreground">
              {status?.connected
                ? `Ollama v${status.version}`
                : status?.error ?? 'Ollama is not reachable.'}
            </span>
          </div>
          {!status?.connected && (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm">
              <p className="font-medium text-destructive">Ollama is not running.</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
                <li>
                  Install Ollama from{' '}
                  <span className="font-mono">https://ollama.com/download</span>
                </li>
                <li>
                  Start the service: <span className="font-mono">ollama serve</span>
                </li>
                <li>
                  Pull a model: <span className="font-mono">ollama pull qwen2.5:7b</span>
                </li>
              </ol>
              <p className="mt-2 text-xs text-muted-foreground">
                QA Intelligence never calls a cloud AI provider. If Ollama is offline, AI features
                are disabled.
              </p>
            </div>
          )}
          <Separator />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto]">
            <div className="space-y-2">
              <Label htmlFor="baseUrl">Ollama endpoint</Label>
              <Input
                id="baseUrl"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="http://localhost:11434"
              />
            </div>
            <div className="flex items-end">
              <Button onClick={save} disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Model Selection</CardTitle>
          <CardDescription>
            Pick any installed model. Recommended default: <code>qwen2.5:7b</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto]">
            <div className="space-y-2">
              <Label>Active model</Label>
              <Select
                value={current}
                onValueChange={(v) => setCurrent(v)}
                disabled={models.length === 0}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={models.length === 0 ? 'No models installed' : 'Choose a model'}
                  />
                </SelectTrigger>
                <SelectContent>
                  {models.map((m) => (
                    <SelectItem key={m.name} value={m.name}>
                      {m.name}
                      {m.parameterSize ? ` · ${m.parameterSize}` : ''}
                      {` · ${formatBytes(m.size)}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Download models with <code>ollama pull {'<name>'}</code>. Large downloads are not
                triggered automatically.
              </p>
            </div>
            <div className="flex items-end gap-2">
              <Button onClick={save} disabled={saving || !current}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save
              </Button>
              <Button variant="outline" onClick={runTest} disabled={testing || !status?.connected}>
                {testing ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Run test
              </Button>
            </div>
          </div>

          {testResult && (
            <div
              className={`rounded-md border p-3 text-sm ${
                testResult.ok
                  ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-400'
                  : 'border-destructive/30 bg-destructive/5 text-destructive'
              }`}
            >
              {testResult.message}
            </div>
          )}

          <Separator />

          <div>
            <h3 className="mb-2 text-sm font-medium">Installed models</h3>
            {models.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No models found. Run <code>ollama pull qwen2.5:7b</code> to install the default.
              </p>
            ) : (
              <div className="overflow-hidden rounded-md border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left">
                    <tr>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Params</th>
                      <th className="px-3 py-2">Size</th>
                      <th className="px-3 py-2">Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {models.map((m) => (
                      <tr key={m.name} className="border-t">
                        <td className="px-3 py-2 font-mono">{m.name}</td>
                        <td className="px-3 py-2 text-muted-foreground">{m.parameterSize ?? '—'}</td>
                        <td className="px-3 py-2 text-muted-foreground">{formatBytes(m.size)}</td>
                        <td className="px-3 py-2 text-muted-foreground">
                          {new Date(m.modifiedAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
