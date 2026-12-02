import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Skull, Users } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { gameQuery, profileQuery } from '../../lib/queries';
import { recordPlay } from '../../lib/studio.functions';
import { partsToBlocks } from '../../lib/studio';
import { World3D, type Controls } from '../../components/World3D';
import { HELP, TouchControls } from '../../components/TouchControls';
import { ChatPanel } from '../../components/ChatPanel';

export const Route = createFileRoute('/_app/game/$id')({
  loader: async ({ context, params }) => {
    const [game] = await Promise.all([context.queryClient.query(gameQuery(params.id)), context.queryClient.query(profileQuery)]);
    if (!game) throw notFound();
    return { title: game.title };
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'Game'} · Blox Games` }] }),
  pendingComponent: () => <div className="container mx-auto px-4 py-8"><Skeleton className="h-[70vh]" /></div>,
  notFoundComponent: () => <p className="py-20 text-center">This game isn't available. <Link to="/" className="text-primary">Back to games</Link></p>,
  component: GamePage,
});

function GamePage() {
  const { id } = Route.useParams();
  const { data: game } = useSuspenseQuery(gameQuery(id));
  const { data: profile } = useSuspenseQuery(profileQuery);
  const blocks = useMemo(() => partsToBlocks(game?.parts ?? []), [game?.parts]);
  const controls = useRef<Controls>({ forward: false, back: false, left: false, right: false, jump: false });
  const [runId, setRunId] = useState(0);
  const [deaths, setDeaths] = useState(0);
  const [won, setWon] = useState(false);
  const play = useMutation({ mutationFn: () => recordPlay({ data: { id } }) });
  useEffect(() => { play.mutate(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!game) return null;

  return (
    <main className="container mx-auto px-4 py-6">
      <div className="mb-3">
        <h1 className="font-display text-4xl">{game.title}</h1>
        <p className="text-sm text-muted-foreground">by {game.creatorName} · <Users className="inline h-3.5 w-3.5" /> {game.plays} plays{game.description && ` · ${game.description}`}</p>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div>
          <div className="relative h-[70vh]">
            <World3D blocks={blocks} room={`game-${id}`} avatar={profile.avatar} name={profile.displayName} runId={runId} controls={controls}
              onDeath={setDeaths} onFinish={() => setWon(true)} />
            <span className="absolute left-3 top-3 flex items-center gap-1 rounded-lg bg-black/50 px-3 py-1 font-bold text-destructive"><Skull className="h-4 w-4" />{deaths}</span>
            <TouchControls controls={controls} />
            {won && (
              <div className="absolute inset-0 grid place-items-center rounded-2xl bg-black/60">
                <div className="rounded-2xl border-4 border-black/40 bg-card p-8 text-center">
                  <h2 className="font-display text-5xl">You beat it! 🏁</h2>
                  <p className="mt-2 font-bold">{deaths} deaths</p>
                  <div className="mt-5 flex justify-center gap-3">
                    <Button variant="outline" onClick={() => { setWon(false); setDeaths(0); setRunId(r => r + 1); }}><RotateCcw className="mr-1 h-4 w-4" />Play again</Button>
                    <Button asChild><Link to="/">More games</Link></Button>
                  </div>
                </div>
              </div>
            )}
          </div>
          <p className="mt-2 hidden text-sm text-muted-foreground md:block">{HELP} · Community games are for fun — coins come from the official obbies.</p>
        </div>
        <ChatPanel className="h-[360px] xl:h-[70vh]" />
      </div>
    </main>
  );
}
