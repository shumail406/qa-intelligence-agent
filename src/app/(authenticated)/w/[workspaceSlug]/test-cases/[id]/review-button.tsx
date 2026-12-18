'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, SearchCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { workspaceFetch } from '@/lib/workspaces/client';

export function ReviewTestCaseButton({
  testCaseId,
  hasReview,
}: {
  testCaseId: string;
  hasReview: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await workspaceFetch(`/api/test-cases/${testCaseId}/review`, { method: 'POST' });
      if (!r.ok) {
        const err = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
        setError(err.error ?? 'Review failed.');
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <Button onClick={run} disabled={busy} variant="outline">
        {busy ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <SearchCheck className="mr-2 h-4 w-4" />
        )}
        {hasReview ? 'Re-review' : 'AI review'}
      </Button>
      {error && (
        <div className="max-w-md rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive">
          {error}
        </div>
      )}
    </div>
  );
}
