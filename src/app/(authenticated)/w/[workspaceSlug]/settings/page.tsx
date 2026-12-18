import { requirePageWorkspace } from '@/lib/auth/page-workspace';
import { SettingsPanel } from './settings-panel';
import { InvitationsPanel } from './invitations-panel';

export const dynamic = 'force-dynamic';

export default async function SettingsPage({
  params,
}: {
  params: { workspaceSlug: string };
}) {
  await requirePageWorkspace(params.workspaceSlug);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure the local Ollama runtime. All AI processing happens on this machine.
        </p>
      </div>
      <SettingsPanel />
      <InvitationsPanel />
    </div>
  );
}
