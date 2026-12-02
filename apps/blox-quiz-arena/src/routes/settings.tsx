import { createFileRoute } from '@tanstack/react-router';
import { Gauge, MonitorCog, MousePointer2 } from 'lucide-react';
import { Slider } from '@project/components/ui/slider';
import { saveSettings, useSettings, type Graphics } from '../lib/settings';

export const Route = createFileRoute('/settings')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Settings · Blox Games' }] }),
  component: SettingsPage,
});

const MODES: { id: Graphics; label: string; detail: string }[] = [
  { id: 'low', label: 'Low', detail: 'No shadows, lower resolution. Best for older laptops & phones.' },
  { id: 'normal', label: 'Normal', detail: 'Shadows on, balanced resolution.' },
  { id: 'high', label: 'High', detail: 'Soft sharp shadows, full resolution, longer view distance.' },
];

function SettingsPage() {
  const settings = useSettings();
  return (
    <main className="container mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-6 flex items-center gap-2 font-display text-5xl"><MonitorCog className="h-10 w-10 text-secondary" />Settings</h1>
      <section className="rounded-2xl border-4 border-black/40 bg-card p-6">
        <h2 className="flex items-center gap-2 font-display text-2xl"><MousePointer2 className="h-5 w-5" />Camera sensitivity</h2>
        <p className="text-sm text-muted-foreground">How fast the camera turns when you move your mouse or drag.</p>
        <div className="mt-5 flex items-center gap-4">
          <Slider min={0.2} max={3} step={0.1} value={[settings.sensitivity]} onValueChange={([v]) => saveSettings({ sensitivity: v })} className="flex-1" />
          <span className="w-14 rounded-lg bg-muted py-1 text-center font-display text-xl">{settings.sensitivity.toFixed(1)}</span>
        </div>
      </section>
      <section className="mt-5 rounded-2xl border-4 border-black/40 bg-card p-6">
        <h2 className="flex items-center gap-2 font-display text-2xl"><Gauge className="h-5 w-5" />Graphics</h2>
        <p className="text-sm text-muted-foreground">Applies the next time you enter a world.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {MODES.map(m => (
            <button key={m.id} onClick={() => saveSettings({ graphics: m.id })}
              className={`rounded-xl border-4 p-4 text-left transition ${settings.graphics === m.id ? 'border-primary bg-primary/10' : 'border-black/40 hover:bg-muted'}`}>
              <div className="font-display text-2xl">{m.label}</div>
              <div className="mt-1 text-xs text-muted-foreground">{m.detail}</div>
            </button>
          ))}
        </div>
      </section>
      <p className="mt-4 text-center text-xs text-muted-foreground">Settings are saved on this device.</p>
    </main>
  );
}
