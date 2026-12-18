'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { workspaceFetch } from '@/lib/workspaces/client';

export function AnalyzeRequirementsButton({
  documentId,
  hasRequirements,
}: {
  documentId: string;
  hasRequirements: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    if (
      hasRequirements &&
      !confirm('Re-run requirement extraction? Existing requirements from this document will be replaced.')
    ) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const r = await workspaceFetch(`/api/documents/${documentId}/analyze`, { method: 'POST' });
      if (!r.ok) {
        const err = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
        setError(err.error ?? 'Analysis failed.');
        return;
      }
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <Button onClick={run} disabled={loading}>
        {loading ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="mr-2 h-4 w-4" />
        )}
        {hasRequirements ? 'Re-analyze requirements' : 'Analyze requirements'}
      </Button>
      {error && (
        <div className="max-w-md rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive">
          {error}
        </div>
      )}
    </div>
  );
}
