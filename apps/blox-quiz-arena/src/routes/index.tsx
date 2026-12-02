import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@project/components/ui/alert-dialog';
import { deleteGame } from '../lib/studio.functions';
import { Clock, Coins, Globe, Users } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { useRouteContext } from '@tanstack/react-router';
import { cooldownLeft, formatLeft } from '../lib/obbies';
import { useNow } from '../hooks/useNow';
import { DEFAULT_AVATAR } from '../lib/catalog';
import { DIFFICULTIES, OBBIES } from '../lib/obbies';
import { profileQuery, publishedGamesQuery, roomCountsQuery } from '../lib/queries';
import { BlockyAvatar } from '../components/BlockyAvatar';
import { ChatPanel } from '../components/ChatPanel';

export const Route = createFileRoute('/')({ component: Home });

const CARD_TONE = { easy: 'bg-primary text-primary-foreground', hard: 'bg-accent text-accent-foreground', insane: 'bg-destructive text-destructive-foreground' };

function Home() {
  const { data } = useQuery(roomCountsQuery);
  const { user } = useRouteContext({ from: '__root__' });
  const { data: profile } = useQuery({ ...profileQuery, enabled: !!user });
  const now = useNow();
  return (
    <main className="container mx-auto px-4 pb-16">
      <section className="flex flex-col items-center gap-8 py-10 md:flex-row md:justify-between">
        <div className="max-w-xl text-center md:text-left">
          <h1 className="font-display text-5xl leading-none md:text-7xl">Jump. Survive. <span className="text-primary">Get coins.</span></h1>
          <p className="mt-4 text-lg text-muted-foreground">Race through online obbies with other players, chat with everyone, and spend your coins on epic avatar gear.</p>
          <p className="mt-3 flex items-center justify-center gap-1 font-bold text-secondary md:justify-start"><Users className="h-4 w-4" />{data?.total ?? 0} playing right now</p>
          <Button asChild size="lg" className="mt-5 font-display text-xl"><Link to="/hub"><Globe className="mr-2 h-5 w-5" />Enter the 3D Hub</Link></Button>
        </div>
        <div className="flex items-end gap-4">
          <BlockyAvatar avatar={{ ...DEFAULT_AVATAR, hat: '👑', face: '😎' }} size={110} className="animate-bounce [animation-duration:2s]" />
          <BlockyAvatar avatar={{ ...DEFAULT_AVATAR, skin: '#7ee081', shirt: '#9b51e0', hat: '🔥', face: '💀' }} size={80} />
        </div>
      </section>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-4 sm:grid-cols-3">
          {DIFFICULTIES.map(d => (
            <Link key={d} to="/obby/$level" params={{ level: d }} className="flex flex-col rounded-xl border-4 border-black/40 bg-card p-5 shadow-[5px_5px_0_0_rgba(0,0,0,0.45)] transition hover:-translate-y-1 hover:-rotate-1">
              <span className={`w-fit rounded-md px-2 py-0.5 text-xs font-extrabold uppercase ${CARD_TONE[d]}`}>{d}</span>
              <h3 className="mt-3 font-display text-3xl">{OBBIES[d].emoji} {OBBIES[d].name}</h3>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">{OBBIES[d].blurb}</p>
              <div className="mt-4 flex items-center justify-between font-bold">
                {profile && cooldownLeft(profile.cooldowns[d], now) > 0
                  ? <span className="flex items-center gap-1 text-secondary"><Clock className="h-4 w-4" />{formatLeft(cooldownLeft(profile.cooldowns[d], now))}</span>
                  : <span className="flex items-center gap-1 text-accent"><Coins className="h-4 w-4" />+{OBBIES[d].reward}</span>}
                <span className="flex items-center gap-1 text-sm text-muted-foreground"><Users className="h-4 w-4" />{data?.counts[d] ?? 0} online</span>
              </div>
            </Link>
          ))}
        </div>
        <ChatPanel className="h-[420px]" />
      </div>
      <CommunityGames admin={!!profile?.isAdmin} />
    </main>
  );
}

function CommunityGames({ admin }: { admin: boolean }) {
  const { data: games } = useQuery(publishedGamesQuery);
  return (
    <section className="mt-12">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h2 className="font-display text-4xl">Community Games</h2>
        <Button asChild variant="outline"><Link to="/studio">Make your own in Studio</Link></Button>
      </div>
      {!games ? <p className="text-muted-foreground">Loading…</p> : games.length === 0 ? (
        <p className="rounded-2xl border-4 border-dashed border-border p-10 text-center text-muted-foreground">No community games yet — be the first to publish one from the <Link to="/studio" className="font-bold text-primary">Studio</Link>!</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {games.map(g => (
            <div key={g.id} className="relative">
            {admin && <AdminDeleteGame id={g.id} title={g.title} />}
            <Link to="/game/$id" params={{ id: g.id }} className="block h-full rounded-xl border-4 border-black/40 bg-card p-4 shadow-[4px_4px_0_0_rgba(0,0,0,0.4)] transition hover:-translate-y-1">
              <h3 className="font-display text-2xl leading-tight">{g.title}</h3>
              <p className="text-xs text-muted-foreground">by {g.creatorName}</p>
              <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{g.description}</p>
              <p className="mt-3 flex items-center gap-1 text-sm font-bold"><Users className="h-4 w-4" />{g.plays} plays</p>
            </Link>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function AdminDeleteGame({ id, title }: { id: string; title: string }) {
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: () => deleteGame({ data: { id } }),
    onSuccess: () => { toast.success('Game removed'); return qc.invalidateQueries({ queryKey: ['customGames'] }); },
    onError: e => toast.error(e.message),
  });
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="icon" variant="destructive" className="absolute right-2 top-2 z-10 h-8 w-8" aria-label="Remove game" disabled={del.isPending}><Trash2 className="h-4 w-4" /></Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Remove "{title}"?</AlertDialogTitle><AlertDialogDescription>Admin removal: this deletes the game for everyone.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => del.mutate()}>Remove</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
