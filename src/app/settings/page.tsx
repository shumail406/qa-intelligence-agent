import { SettingsPanel } from './settings-panel';

export const dynamic = 'force-dynamic';

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure the local Ollama runtime. All AI processing happens on this machine.
        </p>
      </div>
      <SettingsPanel />
    </div>
  );
}
