import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useMemo, useRef, useState } from 'react';
import { Lock, Users } from 'lucide-react';
import { Skeleton } from '@project/components/ui/skeleton';
import { buildHub, formatLeft, type Difficulty } from '../../lib/obbies';
import { profileQuery, roomCountsQuery } from '../../lib/queries';
import { World3D, type Controls, type ModStatus } from '../../components/World3D';
import { HELP, TouchControls } from '../../components/TouchControls';
import { ChatPanel } from '../../components/ChatPanel';
import { AdminPanel } from '../../components/AdminPanel';
import { useNow } from '../../hooks/useNow';

export const Route = createFileRoute('/_app/hub')({
  head: () => ({ meta: [{ title: 'Hub · Blox Games' }] }),
  loader: ({ context }) => context.queryClient.query(profileQuery),
  pendingComponent: () => <div className="container mx-auto px-4 py-8"><Skeleton className="h-[70vh]" /></div>,
  component: HubPage,
});

function HubPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: profile } = useSuspenseQuery(profileQuery);
  const { data: counts } = useQuery(roomCountsQuery);
  const blocks = useMemo(() => buildHub(), []);
  const controls = useRef<Controls>({ forward: false, back: false, left: false, right: false, jump: false });
  const [fly, setFly] = useState(false);
  const [status, setStatus] = useState<ModStatus>(profile.status);
  const now = useNow();
  const jailLeft = status.jailedUntil ? status.jailedUntil - now : 0;

  const onStatus = (s: ModStatus) => {
    if (s.jailedUntil !== status.jailedUntil) qc.invalidateQueries({ queryKey: ['playerProfiles', 'me'] });
    setStatus(s);
  };

  return (
    <main className="container mx-auto px-4 py-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-4xl">🏝️ The Hub</h1>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 font-bold text-secondary"><Users className="h-4 w-4" />{counts?.counts.hub ?? 0} here</span>
          {profile.isAdmin && <AdminPanel fly={fly} setFly={setFly} />}
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div>
          <div className="relative h-[70vh]">
            <World3D blocks={blocks} room="hub" avatar={profile.avatar} name={profile.displayName} runId={0} controls={controls} fly={fly}
              onStatus={onStatus} onPortal={(d: Difficulty) => navigate({ to: '/obby/$level', params: { level: d } })} />
            {jailLeft > 0 && (
              <div className="absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-black/70 px-4 py-2 font-bold text-accent">
                <Lock className="h-4 w-4" />Jailed · {formatLeft(jailLeft)}
              </div>
            )}
            {fly && <span className="absolute right-3 top-3 rounded-lg bg-black/60 px-3 py-1 text-sm font-bold text-secondary">✈️ Flying</span>}
            <TouchControls controls={controls} />
          </div>
          <p className="mt-2 hidden text-sm text-muted-foreground md:block">{HELP} · Shift to run · Swim in the pond · Climb the truss tower · Step on a portal to enter an obby</p>
        </div>
        <ChatPanel className="h-[360px] xl:h-[70vh]" />
      </div>
    </main>
  );
}
