import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Coins, Crown } from 'lucide-react';
import { Skeleton } from '@project/components/ui/skeleton';
import { leaderboardQuery } from '../lib/queries';
import { BlockyAvatar } from '../components/BlockyAvatar';

export const Route = createFileRoute('/leaderboard')({
  head: () => ({ meta: [{ title: 'Leaderboard · Blox Games' }] }),
  loader: ({ context }) => context.queryClient.query(leaderboardQuery),
  pendingComponent: () => <div className="container mx-auto max-w-2xl space-y-3 px-4 py-10">{[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-16" />)}</div>,
  component: Leaderboard,
});

function Leaderboard() {
  const { data: players } = useSuspenseQuery(leaderboardQuery);
  return (
    <main className="container mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-6 flex items-center gap-2 font-display text-5xl"><Crown className="h-10 w-10 text-accent" />Top Players</h1>
      {players.length === 0 && <p className="text-muted-foreground">No players yet — be the first!</p>}
      <ol className="space-y-3">
        {players.map((p, i) => (
          <li key={p.id} className="flex items-center gap-4 rounded-xl border-4 border-black/40 bg-card p-3 shadow-[4px_4px_0_0_rgba(0,0,0,0.4)]">
            <span className={`w-10 text-center font-display text-3xl ${i === 0 ? 'text-accent' : i < 3 ? 'text-secondary' : 'text-muted-foreground'}`}>{i + 1}</span>
            <div className="grid h-14 w-12 place-items-center overflow-visible pt-3"><BlockyAvatar avatar={p.avatar} size={40} /></div>
            <div className="flex-1">
              <div className="font-extrabold">{p.displayName}</div>
              <div className="text-xs text-muted-foreground">{p.obbiesCompleted} obbies beaten</div>
            </div>
            <span className="flex items-center gap-1 font-display text-xl text-accent"><Coins className="h-5 w-5" />{p.coins}</span>
          </li>
        ))}
      </ol>
    </main>
  );
}
