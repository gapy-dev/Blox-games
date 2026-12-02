import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Hammer, Pencil, Play, Plus, Trash2, Users } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Badge } from '@project/components/ui/badge';
import { Skeleton } from '@project/components/ui/skeleton';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@project/components/ui/alert-dialog';
import { myGamesQuery } from '../../../lib/queries';
import { deleteGame } from '../../../lib/studio.functions';

export const Route = createFileRoute('/_app/studio/')({
  head: () => ({ meta: [{ title: 'Studio · Blox Games' }] }),
  loader: ({ context }) => context.queryClient.query(myGamesQuery),
  pendingComponent: () => <div className="container mx-auto space-y-3 px-4 py-10">{[1, 2, 3].map(i => <Skeleton key={i} className="h-20" />)}</div>,
  component: StudioHome,
});

function StudioHome() {
  const { data: games } = useSuspenseQuery(myGamesQuery);
  return (
    <main className="container mx-auto max-w-3xl px-4 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 font-display text-5xl"><Hammer className="h-10 w-10 text-accent" />Studio</h1>
        <Button asChild size="lg" className="font-bold"><Link to="/studio/$id" params={{ id: 'new' }}><Plus className="mr-1 h-5 w-5" />New game</Link></Button>
      </div>
      <p className="mb-6 text-muted-foreground">Build your own 3D obby block by block, test it, then publish it to the Games page for everyone to play.</p>
      {games.length === 0 ? (
        <div className="rounded-2xl border-4 border-dashed border-border p-12 text-center text-muted-foreground">No games yet — hit <b>New game</b> to start building!</div>
      ) : (
        <div className="space-y-3">{games.map(g => <GameRow key={g.id} game={g} />)}</div>
      )}
    </main>
  );
}

function GameRow({ game }: { game: { id: string; title: string; plays: number; published: boolean } }) {
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: () => deleteGame({ data: { id: game.id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customGames'] }),
    onError: e => toast.error(e.message),
  });
  return (
    <div className="flex items-center gap-3 rounded-xl border-4 border-black/40 bg-card p-4">
      <div className="flex-1">
        <div className="font-display text-2xl">{game.title}</div>
        <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
          <Badge variant={game.published ? 'default' : 'secondary'}>{game.published ? 'Published' : 'Draft'}</Badge>
          <Users className="h-3.5 w-3.5" />{game.plays} plays
        </div>
      </div>
      {game.published && <Button size="icon" variant="ghost" asChild aria-label="Play"><Link to="/game/$id" params={{ id: game.id }}><Play className="h-4 w-4" /></Link></Button>}
      <Button size="icon" variant="outline" asChild aria-label="Edit"><Link to="/studio/$id" params={{ id: game.id }}><Pencil className="h-4 w-4" /></Link></Button>
      <AlertDialog>
        <AlertDialogTrigger asChild><Button size="icon" variant="ghost" aria-label="Delete" disabled={del.isPending}><Trash2 className="h-4 w-4" /></Button></AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete "{game.title}"?</AlertDialogTitle><AlertDialogDescription>This removes it from the Games page for good.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => del.mutate()}>Delete</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
