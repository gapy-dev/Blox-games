import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Clock, Coins, Skull } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { buildCourse, cooldownLeft, DIFFICULTIES, formatLeft, OBBIES, type Difficulty } from '../../lib/obbies';
import { profileQuery } from '../../lib/queries';
import { finishObby, startObby } from '../../lib/game.functions';
import { World3D, type Controls } from '../../components/World3D';
import { HELP, TouchControls } from '../../components/TouchControls';
import { ChatPanel } from '../../components/ChatPanel';
import { useNow } from '../../hooks/useNow';

export const Route = createFileRoute('/_app/obby/$level')({
  head: ({ params }) => ({ meta: [{ title: `${OBBIES[params.level as Difficulty]?.name ?? 'Obby'} · Blox Games` }] }),
  loader: ({ context, params }) => {
    if (!DIFFICULTIES.includes(params.level as Difficulty)) throw notFound();
    return context.queryClient.query(profileQuery);
  },
  pendingComponent: () => <div className="container mx-auto px-4 py-8"><Skeleton className="h-[70vh]" /></div>,
  notFoundComponent: () => <p className="py-20 text-center">No such obby. <Link to="/" className="text-primary">Back</Link></p>,
  component: ObbyPage,
});

function ObbyPage() {
  const level = Route.useParams().level as Difficulty;
  const obby = OBBIES[level];
  const { data: profile } = useSuspenseQuery(profileQuery);
  const now = useNow();
  const [result, setResult] = useState<{ coins: number; seconds: number } | null>(null);
  const left = cooldownLeft(profile.cooldowns[level], now);

  return (
    <main className="container mx-auto px-4 py-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-4xl">{obby.emoji} {obby.name}</h1>
        <span className="flex items-center gap-1 font-bold text-accent"><Coins className="h-4 w-4" />+{obby.reward} at the 🏁</span>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        {left > 0 && !result ? (
          <div className="grid h-[70vh] place-items-center rounded-2xl border-4 border-black/40 bg-card text-center">
            <div>
              <Clock className="mx-auto h-12 w-12 text-secondary" />
              <h2 className="mt-3 font-display text-4xl">On cooldown</h2>
              <p className="mt-2 text-muted-foreground">You can play this obby again in</p>
              <p className="mt-2 font-display text-5xl text-accent">{formatLeft(left)}</p>
              <div className="mt-6 flex justify-center gap-3"><Button asChild variant="outline"><Link to="/hub">Go to hub</Link></Button><Button asChild><Link to="/">Other obbies</Link></Button></div>
            </div>
          </div>
        ) : (
          <Run level={level} admin={profile.isAdmin} avatar={profile.avatar} name={profile.displayName} result={result} onResult={setResult} />
        )}
        <ChatPanel className="h-[360px] xl:h-[70vh]" />
      </div>
    </main>
  );
}

function Run({ level, admin, avatar, name, result, onResult }: {
  level: Difficulty; admin: boolean; avatar: typeof import('../../lib/catalog').DEFAULT_AVATAR; name: string;
  result: { coins: number; seconds: number } | null; onResult: (r: { coins: number; seconds: number } | null) => void;
}) {
  const qc = useQueryClient();
  const controls = useRef<Controls>({ forward: false, back: false, left: false, right: false, jump: false });
  const blocks = useMemo(() => buildCourse(level), [level]);
  const [runId, setRunId] = useState(0);
  const [deaths, setDeaths] = useState(0);
  const [fly, setFly] = useState(false);
  const start = useMutation({ mutationFn: () => startObby({ data: { level } }), onError: e => toast.error(e.message) });
  const finish = useMutation({
    mutationFn: () => finishObby({ data: { level } }),
    onSuccess: r => onResult(r),
    onError: e => toast.error(e.message),
  });
  useEffect(() => { start.mutate(); setDeaths(0); }, [runId, level]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <div className="relative h-[70vh]">
        <World3D blocks={blocks} room={level} avatar={avatar} name={name} runId={runId} controls={controls} fly={admin && fly}
          onDeath={setDeaths} onFinish={() => finish.mutate()} />
        <span className="absolute left-3 top-3 flex items-center gap-1 rounded-lg bg-black/50 px-3 py-1 font-bold text-destructive"><Skull className="h-4 w-4" />{deaths}</span>
        {admin && <Button size="sm" variant={fly ? 'default' : 'outline'} className="absolute right-3 top-3" onClick={() => setFly(f => !f)}>✈️ {fly ? 'Flying (Space up · C down)' : 'Admin fly'}</Button>}
        <TouchControls controls={controls} />
        {(result || finish.isPending || finish.isError) && (
          <div className="absolute inset-0 grid place-items-center rounded-2xl bg-black/60">
            <div className="rounded-2xl border-4 border-black/40 bg-card p-8 text-center">
              {result ? (<>
                <h2 className="font-display text-5xl">You beat it!</h2>
                <p className="mt-2 font-bold">{result.seconds}s · {deaths} deaths</p>
                <p className="mt-3 flex items-center justify-center gap-2 font-display text-3xl text-accent"><Coins className="h-7 w-7" />+{result.coins}</p>
                <p className="mt-2 text-sm text-muted-foreground">Next run unlocks in 5 minutes.</p>
                <div className="mt-5 flex justify-center gap-3">
                  <Button variant="outline" onClick={() => { onResult(null); qc.invalidateQueries({ queryKey: ['playerProfiles'] }); }}>OK</Button>
                  <Button asChild><Link to="/hub">Back to hub</Link></Button>
                </div>
              </>) : finish.isError ? (
                <><p className="font-bold">{finish.error.message}</p><Button className="mt-4" onClick={() => { finish.reset(); setRunId(r => r + 1); }}>Restart run</Button></>
              ) : <p className="font-display text-2xl">Claiming coins…</p>}
            </div>
          </div>
        )}
      </div>
      <p className="mt-2 hidden text-sm text-muted-foreground md:block">{HELP} · 🟦 checkpoints · 🟥 lava!</p>
    </div>
  );
}
