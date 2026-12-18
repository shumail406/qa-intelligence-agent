'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Sparkles, ClipboardList, ShieldAlert, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { workspaceFetch } from '@/lib/workspaces/client';

type Action = 'clarity' | 'scenarios' | 'test-cases' | 'risks';

export function RequirementActions({
  requirementId,
  hasScenarios,
  hasTestCases,
  hasRisks,
  hasClarity,
}: {
  requirementId: string;
  hasScenarios: boolean;
  hasTestCases: boolean;
  hasRisks: boolean;
  hasClarity: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: Action, confirmMsg?: string) => {
    if (confirmMsg && !confirm(confirmMsg)) return;
    setBusy(action);
    setError(null);
    try {
      const r = await workspaceFetch(`/api/requirements/${requirementId}/${action}`, { method: 'POST' });
      if (!r.ok) {
        const err = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
        setError(err.error ?? 'Request failed.');
        return;
      }
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const btn = (label: string, action: Action, Icon: typeof Sparkles, confirmMsg?: string) => (
    <Button
      variant="outline"
      size="sm"
      onClick={() => run(action, confirmMsg)}
      disabled={busy !== null}
    >
      {busy === action ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Icon className="mr-2 h-4 w-4" />}
      {label}
    </Button>
  );

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        {btn(hasClarity ? 'Re-check clarity' : 'Check clarity', 'clarity', Wand2)}
        {btn(hasScenarios ? 'Re-generate scenarios' : 'Generate scenarios', 'scenarios', Sparkles,
          hasScenarios ? 'Replace existing scenarios?' : undefined)}
        {btn(hasTestCases ? 'Re-generate test cases' : 'Generate test cases', 'test-cases', ClipboardList)}
        {btn(hasRisks ? 'Re-analyze risks' : 'Analyze risks', 'risks', ShieldAlert,
          hasRisks ? 'Replace existing risks?' : undefined)}
      </div>
      {error && (
        <div className="max-w-md rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive">
          {error}
        </div>
      )}
    </div>
  );
}
