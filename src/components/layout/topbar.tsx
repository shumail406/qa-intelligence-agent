'use client';
import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';
import { workspaceFetch } from '@/lib/workspaces/client';

type Status = { connected: boolean; version?: string; baseUrl: string; model?: string };

export function Topbar() {
  const [status, setStatus] = useState<Status | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const r = await workspaceFetch('/api/ollama/status', { cache: 'no-store' });
        const data = await r.json();
        if (!cancelled) setStatus(r.ok ? data : { connected: false, baseUrl: 'unknown' });
      } catch {
        if (!cancelled) setStatus({ connected: false, baseUrl: 'unknown' });
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return (
    <header className="flex h-14 items-center justify-between border-b bg-card px-6">
      <h1 className="text-sm font-medium text-muted-foreground">
        Local-first QA intelligence
      </h1>
      <div className="flex items-center gap-3 text-xs">
        <ThemeToggle />
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : status?.connected ? (
          <>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span className="text-muted-foreground">
              Ollama {status.version} ·{' '}
              <span className="font-mono text-foreground">{status.model}</span>
            </span>
          </>
        ) : (
          <>
            <XCircle className="h-4 w-4 text-destructive" />
            <span className="text-destructive">Ollama offline</span>
          </>
        )}
        <span
          className={cn(
            'ml-2 h-2 w-2 rounded-full',
            status?.connected ? 'bg-emerald-500' : 'bg-destructive',
          )}
        />
      </div>
    </header>
  );
}
