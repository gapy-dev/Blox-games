import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Ban, Lock, Megaphone, Plane, Shield, Unlock } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Switch } from '@project/components/ui/switch';
import { Badge } from '@project/components/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@project/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { adminPlayersQuery, announcementsQuery } from '../lib/queries';
import { endAnnouncement, liftModeration, moderatePlayer, postAnnouncement } from '../lib/admin.functions';
import { useNow } from '../hooks/useNow';
import { formatLeft } from '../lib/obbies';

const DURATIONS = [
  { label: '1 min', m: 1 }, { label: '5 min', m: 5 }, { label: '30 min', m: 30 }, { label: '1 hour', m: 60 },
  { label: '1 day', m: 1440 }, { label: '7 days', m: 10080 }, { label: '30 days', m: 43200 },
];

export function AdminPanel({ fly, setFly }: { fly: boolean; setFly: (v: boolean) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild><Button variant="destructive" className="font-bold"><Shield className="mr-1 h-4 w-4" />Admin</Button></SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader><SheetTitle className="flex items-center gap-2 font-display text-3xl"><Shield className="h-6 w-6" />Admin Panel</SheetTitle></SheetHeader>
        <div className="mt-4 flex items-center justify-between rounded-xl bg-muted p-4">
          <div><div className="flex items-center gap-2 font-bold"><Plane className="h-4 w-4" />Fly</div><div className="text-xs text-muted-foreground">Space to go up, C to go down</div></div>
          <Switch checked={fly} onCheckedChange={setFly} />
        </div>
        {open && <Announce />}
        {open && <Moderation />}
      </SheetContent>
    </Sheet>
  );
}

function Announce() {
  const qc = useQueryClient();
  const { data: live } = useQuery(announcementsQuery);
  const [message, setMessage] = useState('');
  const [minutes, setMinutes] = useState('5');
  const post = useMutation({
    mutationFn: () => postAnnouncement({ data: { message, minutes: Number(minutes) } }),
    onSuccess: () => { toast.success('Announcement sent!'); setMessage(''); return qc.invalidateQueries({ queryKey: ['announcements'] }); },
    onError: e => toast.error(e.message),
  });
  const end = useMutation({
    mutationFn: (id: string) => endAnnouncement({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['announcements'] }),
    onError: e => toast.error(e.message),
  });
  return (
    <div className="mt-4 space-y-2 rounded-xl bg-muted p-4">
      <div className="flex items-center gap-2 font-bold"><Megaphone className="h-4 w-4" />Announcement</div>
      <Input value={message} onChange={e => setMessage(e.target.value)} placeholder="Message to all players…" maxLength={200} />
      <div className="flex gap-2">
        <Select value={minutes} onValueChange={setMinutes}>
          <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
          <SelectContent>{DURATIONS.slice(0, 5).map(d => <SelectItem key={d.m} value={String(d.m)}>{d.label}</SelectItem>)}</SelectContent>
        </Select>
        <Button className="flex-1 font-bold" disabled={!message.trim() || post.isPending} onClick={() => post.mutate()}><Megaphone className="mr-1 h-4 w-4" />Announce</Button>
      </div>
      {live?.map(a => (
        <div key={a.id} className="flex items-center gap-2 rounded-lg bg-background p-2 text-sm">
          <span className="flex-1 truncate">{a.message}</span>
          <Button size="sm" variant="ghost" disabled={end.isPending} onClick={() => end.mutate(a.id)}>End</Button>
        </div>
      ))}
    </div>
  );
}

function Moderation() {
  const { data } = useQuery(adminPlayersQuery);
  const now = useNow();
  return (
    <>
      <h3 className="mt-6 font-display text-xl">Online players</h3>
      {!data ? <p className="text-sm text-muted-foreground">Loading…</p> : data.players.length === 0 ? <p className="text-sm text-muted-foreground">Nobody else is online.</p> : (
        <div className="mt-2 space-y-2">{data.players.map(p => <PlayerRow key={p.userId} player={p} />)}</div>
      )}
      <h3 className="mt-6 font-display text-xl">Active punishments</h3>
      {data?.active.length === 0 && <p className="text-sm text-muted-foreground">None.</p>}
      <div className="mt-2 space-y-2">{data?.active.map(a => <ActiveRow key={a.id} a={a} left={new Date(a.until).getTime() - now} />)}</div>
    </>
  );
}

function PlayerRow({ player }: { player: { userId: string; name: string; room: string } }) {
  const qc = useQueryClient();
  const [minutes, setMinutes] = useState('5');
  const [reason, setReason] = useState('');
  const act = useMutation({
    mutationFn: (action: 'Jail' | 'Ban') => moderatePlayer({ data: { userId: player.userId, name: player.name, action, minutes: Number(minutes), reason } }),
    onSuccess: (_r, action) => { toast.success(`${player.name} ${action === 'Jail' ? 'jailed' : 'banned'}`); setReason(''); return qc.invalidateQueries({ queryKey: ['moderationActions'] }); },
    onError: e => toast.error(e.message),
  });
  return (
    <div className="space-y-2 rounded-xl border-2 border-border p-3">
      <div className="flex items-center justify-between"><span className="font-bold">{player.name}</span><Badge variant="secondary">{player.room}</Badge></div>
      <div className="flex gap-2">
        <Select value={minutes} onValueChange={setMinutes}>
          <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
          <SelectContent>{DURATIONS.map(d => <SelectItem key={d.m} value={String(d.m)}>{d.label}</SelectItem>)}</SelectContent>
        </Select>
        <Input value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason (optional)" maxLength={300} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button size="sm" variant="secondary" disabled={act.isPending} onClick={() => act.mutate('Jail')}><Lock className="mr-1 h-4 w-4" />Jail</Button>
        <Button size="sm" variant="destructive" disabled={act.isPending} onClick={() => act.mutate('Ban')}><Ban className="mr-1 h-4 w-4" />Ban</Button>
      </div>
    </div>
  );
}

function ActiveRow({ a, left }: { a: { id: string; name: string; action: string; reason: string }; left: number }) {
  const qc = useQueryClient();
  const lift = useMutation({
    mutationFn: () => liftModeration({ data: { id: a.id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['moderationActions'] }),
    onError: e => toast.error(e.message),
  });
  if (left <= 0) return null;
  return (
    <div className="flex items-center gap-2 rounded-xl bg-muted p-3 text-sm">
      <div className="flex-1">
        <div className="font-bold">{a.name} <Badge variant={a.action === 'Ban' ? 'destructive' : 'secondary'}>{a.action}</Badge></div>
        <div className="text-xs text-muted-foreground">{formatLeft(left)} left{a.reason && ` · ${a.reason}`}</div>
      </div>
      <Button size="sm" variant="outline" disabled={lift.isPending} onClick={() => lift.mutate()}><Unlock className="mr-1 h-4 w-4" />Release</Button>
    </div>
  );
}
