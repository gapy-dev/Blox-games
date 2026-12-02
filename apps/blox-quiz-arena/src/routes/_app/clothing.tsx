import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@project/components/ui/alert-dialog';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Check, Coins, Search, Shirt, Trash2, Upload } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Switch } from '@project/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Skeleton } from '@project/components/ui/skeleton';
import { DEFAULT_AVATAR, designCss, EYES, MOUTHS, outfitItemIds, PATTERNS, wornAccessories, type Accessory, type AccPart, type Avatar, type Design, type FaceDesign } from '../../lib/catalog';
import { clothingQuery, profileQuery } from '../../lib/queries';
import { buyClothing, deleteClothing, publishClothing } from '../../lib/clothing.functions';
import { saveAvatar } from '../../lib/game.functions';
import { BlockyAvatar } from '../../components/BlockyAvatar';
import { AccessoryEditor, newPart } from '../../components/AccessoryEditor';
import { BrushCanvas } from '../../components/BrushCanvas';

export const Route = createFileRoute('/_app/clothing')({
  head: () => ({ meta: [{ title: 'Clothing · Blox Games' }] }),
  loader: ({ context }) => Promise.all([context.queryClient.query(clothingQuery), context.queryClient.query(profileQuery)]),
  pendingComponent: () => <div className="container mx-auto px-4 py-10"><Skeleton className="h-96" /></div>,
  component: ClothingPage,
});

type Kind = 'Shirt' | 'Pants' | 'Face' | 'Accessory';
const KINDS: Kind[] = ['Shirt', 'Pants', 'Face', 'Accessory'];
const DECALS = ['', '⭐', '🔥', '💀', '⚡', '❤️', '🐉', '👾', '🌈', '😎', '🍕', '🎮', '🦈', '👑', '🍀', '☠️'];
const START_PARTS: AccPart[] = [
  { ...newPart('cylinder'), name: 'Brim', y: 1.03, sx: 0.85, sy: 0.05, sz: 0.85, color: '#1f2937' },
  { ...newPart('cylinder'), name: 'Crown', y: 1.25, sx: 0.55, sy: 0.4, sz: 0.55, color: '#1f2937' },
  { ...newPart('cylinder'), name: 'Band', y: 1.1, sx: 0.57, sy: 0.08, sz: 0.57, color: '#dc2626' },
];

function ClothingPage() {
  const [kind, setKind] = useState<Kind>('Shirt');
  const picker = <Tabs value={kind} onValueChange={v => setKind(v as Kind)}><TabsList>{KINDS.map(k => <TabsTrigger key={k} value={k}>{k}</TabsTrigger>)}</TabsList></Tabs>;
  return (
    <main className="container mx-auto px-4 py-10">
      <h1 className="mb-6 flex items-center gap-2 font-display text-5xl"><Shirt className="h-10 w-10 text-secondary" />Clothing</h1>
      {kind === 'Accessory' ? (
        <div className="space-y-8"><AccessoryMaker picker={picker} /><Catalog /></div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[380px_1fr]">
          <section className="h-fit space-y-4 rounded-2xl border-4 border-black/40 bg-card p-5 lg:sticky lg:top-24">
            <h2 className="font-display text-2xl">Design studio</h2>
            {picker}
            {kind === 'Face' ? <FaceMaker /> : <ClothMaker key={kind} type={kind} />}
          </section>
          <Catalog />
        </div>
      )}
    </main>
  );
}

function usePublish(type: Kind) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [price, setPrice] = useState(25);
  const publish = useMutation({
    mutationFn: (design: unknown) => publishClothing({ data: { name, type, design, price } }),
    onSuccess: () => { toast.success('Published to the catalog!'); setName(''); return qc.invalidateQueries({ queryKey: ['customClothing'] }).then(() => qc.invalidateQueries({ queryKey: ['playerProfiles'] })); },
    onError: e => toast.error(e.message),
  });
  const form = (design: unknown) => (
    <div className="space-y-3">
      <Input value={name} onChange={e => setName(e.target.value)} placeholder={`Name your ${type.toLowerCase()}`} maxLength={40} />
      <div className="flex items-center gap-2">
        <Label className="whitespace-nowrap">Price</Label>
        <Input type="number" min={0} max={1000} value={price} onChange={e => setPrice(Math.max(0, Math.min(1000, Math.round(Number(e.target.value) || 0))))} />
        <Coins className="h-5 w-5 text-accent" />
      </div>
      <Button className="w-full font-bold" disabled={!name.trim() || publish.isPending} onClick={() => publish.mutate(design)}><Upload className="mr-1 h-4 w-4" />Publish</Button>
      <p className="text-xs text-muted-foreground">You get the coins every time someone buys your item.</p>
    </div>
  );
  return form;
}

function Preview({ avatar }: { avatar: Avatar }) {
  return <div className="flex justify-center rounded-xl bg-gradient-to-b from-secondary/40 to-muted py-8"><BlockyAvatar avatar={avatar} size={110} /></div>;
}

function ClothMaker({ type }: { type: 'Shirt' | 'Pants' }) {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const [design, setDesign] = useState<Design>({ color: '#2f80ed', pattern: 'stripes', patternColor: '#ffffff', decal: '⭐' });
  const final = type === 'Pants' ? { ...design, decal: '' } : design;
  const form = usePublish(type);
  const set = (p: Partial<Design>) => setDesign(d => ({ ...d, ...p }));
  return (
    <>
      <Preview avatar={{ ...profile.avatar, ...(type === 'Shirt' ? { shirtDesign: final } : { pantsDesign: final }) }} />
      <div className="grid grid-cols-2 gap-3">
        <div><Label>Main color</Label><Input type="color" value={design.color} onChange={e => set({ color: e.target.value })} className="h-10 p-1" /></div>
        <div><Label>Pattern color</Label><Input type="color" value={design.patternColor} onChange={e => set({ patternColor: e.target.value })} className="h-10 p-1" /></div>
      </div>
      <div>
        <Label>Pattern</Label>
        <div className="mt-1 grid grid-cols-6 gap-1.5">
          {PATTERNS.map(p => <button key={p} title={p} onClick={() => set({ pattern: p })} className={`h-9 rounded-md border-2 ${design.pattern === p ? 'border-foreground' : 'border-black/30'}`} style={{ background: designCss({ ...design, pattern: p, decal: '' }) }} />)}
        </div>
      </div>
      {type === 'Shirt' && (
        <div>
          <Label>Logo</Label>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {DECALS.map(d => <button key={d || 'none'} onClick={() => set({ decal: d })} className={`grid h-9 w-9 place-items-center rounded-md border-2 text-lg ${design.decal === d ? 'border-foreground bg-muted' : 'border-black/20'}`}>{d || '∅'}</button>)}
          </div>
        </div>
      )}
      <BrushCanvas background={designCss({ ...design, paint: undefined, decal: '' })} value={design.paint} onChange={paint => set({ paint })} />
      {form(final)}
    </>
  );
}

function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {options.map(o => <button key={o} onClick={() => onChange(o)} className={`rounded-md border-2 px-2 py-1 text-xs font-bold capitalize ${value === o ? 'border-foreground bg-muted' : 'border-black/20'}`}>{o}</button>)}
      </div>
    </div>
  );
}

function FaceMaker() {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const [face, setFace] = useState<FaceDesign>({ eyes: 'dots', mouth: 'smile', color: '#111111', cheeks: true });
  const form = usePublish('Face');
  const set = (p: Partial<FaceDesign>) => setFace(f => ({ ...f, ...p }));
  return (
    <>
      <Preview avatar={{ ...profile.avatar, faceDesign: face }} />
      <Chips label="Eyes" options={EYES} value={face.eyes} onChange={eyes => set({ eyes })} />
      <Chips label="Mouth" options={MOUTHS} value={face.mouth} onChange={mouth => set({ mouth })} />
      <div className="flex items-end gap-4">
        <div className="flex-1"><Label>Ink color</Label><Input type="color" value={face.color} onChange={e => set({ color: e.target.value })} className="h-10 p-1" /></div>
        <label className="flex items-center gap-2 pb-2 text-sm font-bold"><Switch checked={face.cheeks} onCheckedChange={cheeks => set({ cheeks })} />Blush</label>
      </div>
      {form(face)}
    </>
  );
}

function AccessoryMaker({ picker }: { picker: ReactNode }) {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const [parts, setParts] = useState<AccPart[]>(START_PARTS);
  const form = usePublish('Accessory');
  const accessory: Accessory = { parts };
  return (
    <section className="space-y-4 rounded-2xl border-4 border-black/40 bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-2xl">Accessory modeler</h2>{picker}</div>
      <AccessoryEditor parts={parts} setParts={setParts} skin={profile.avatar.skin} />
      <div className="grid gap-4 md:grid-cols-[200px_1fr]">
        <Preview avatar={{ ...profile.avatar, hat: '', accessory }} />
        <div>{parts.length === 0 ? <p className="text-sm text-muted-foreground">Add at least one object to publish.</p> : form(accessory)}</div>
      </div>
    </section>
  );
}

function Catalog() {
  const { data: items } = useSuspenseQuery(clothingQuery);
  const [filter, setFilter] = useState<'All' | Kind>('All');
  const [q, setQ] = useState('');
  const shown = useMemo(() => items.filter(i => (filter === 'All' || i.type === filter) && i.name.toLowerCase().includes(q.toLowerCase())), [items, filter, q]);
  return (
    <section>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search catalog…" className="pl-9" /></div>
        <Tabs value={filter} onValueChange={v => setFilter(v as typeof filter)}><TabsList><TabsTrigger value="All">All</TabsTrigger>{KINDS.map(k => <TabsTrigger key={k} value={k}>{k}</TabsTrigger>)}</TabsList></Tabs>
      </div>
      {shown.length === 0 ? <p className="rounded-2xl border-4 border-dashed border-border p-10 text-center text-muted-foreground">Nothing here yet — design the first one!</p> : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{shown.map(i => <ItemCard key={i.id} item={i} />)}</div>
      )}
    </section>
  );
}

type Item = { id: string; name: string; type: Kind; design: unknown; creatorName: string; price: number; sales: number; mine: boolean; canDelete: boolean };

const previewFor = (item: Item): Avatar => {
  const d = item.design as never;
  if (!d) return DEFAULT_AVATAR;
  if (item.type === 'Shirt') return { ...DEFAULT_AVATAR, shirtDesign: d };
  if (item.type === 'Pants') return { ...DEFAULT_AVATAR, pantsDesign: d };
  if (item.type === 'Face') return { ...DEFAULT_AVATAR, faceDesign: d };
  return { ...DEFAULT_AVATAR, accessory: d };
};

function ItemCard({ item }: { item: Item }) {
  const qc = useQueryClient();
  const { data: profile } = useSuspenseQuery(profileQuery);
  const a = profile.avatar;
  const owned = profile.owned.includes(`custom:${item.id}`);
  const current = { Shirt: a.shirtDesignId, Pants: a.pantsDesignId, Face: a.faceDesignId, Accessory: undefined as string | undefined };
  const accs = wornAccessories(a);
  const worn = item.type === 'Accessory' ? accs.includes(item.id) : current[item.type] === item.id;
  const refresh = () => qc.invalidateQueries({ queryKey: ['playerProfiles'] });
  const buy = useMutation({ mutationFn: () => buyClothing({ data: { id: item.id } }), onSuccess: () => { toast.success(`Bought ${item.name}!`); qc.invalidateQueries({ queryKey: ['customClothing'] }); return refresh(); }, onError: e => toast.error(e.message) });
  const pick = (k: Kind) => (k === item.type ? (worn ? null : item.id) : current[k] ?? null);
  const wear = useMutation({
    mutationFn: () => saveAvatar({ data: {
      itemIds: outfitItemIds(a), displayName: profile.displayName,
      customShirtId: pick('Shirt'), customPantsId: pick('Pants'), customFaceId: pick('Face'),
      customAccessoryIds: item.type !== 'Accessory' ? accs : worn ? accs.filter(x => x !== item.id) : [...accs, item.id].slice(-10),
    } }),
    onSuccess: refresh,
    onError: e => toast.error(e.message),
  });
  const del = useMutation({ mutationFn: () => deleteClothing({ data: { id: item.id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ['customClothing'] }), onError: e => toast.error(e.message) });
  return (
    <div className={`rounded-xl border-4 bg-card p-3 text-center ${worn ? 'border-primary' : 'border-black/40'}`}>
      <div className="flex justify-center rounded-lg bg-muted py-4"><BlockyAvatar avatar={previewFor(item)} size={60} /></div>
      <div className="mt-2 truncate font-extrabold">{item.name}</div>
      <div className="truncate text-xs text-muted-foreground">{item.type} · by {item.creatorName} · {item.sales} sold</div>
      <div className="mt-2 flex gap-1">
        {owned ? (
          <Button size="sm" className="flex-1" variant={worn ? 'default' : 'outline'} disabled={wear.isPending} onClick={() => wear.mutate()}>{worn ? <><Check className="mr-1 h-4 w-4" />Wearing</> : 'Wear'}</Button>
        ) : (
          <Button size="sm" className="flex-1" variant="secondary" disabled={buy.isPending || profile.coins < item.price} onClick={() => buy.mutate()}><Coins className="mr-1 h-4 w-4" />{item.price || 'Free'}</Button>
        )}
        {item.canDelete && (
          <AlertDialog>
            <AlertDialogTrigger asChild><Button size="icon" variant="ghost" className="h-9 w-9" aria-label="Delete" disabled={del.isPending}><Trash2 className="h-4 w-4" /></Button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader><AlertDialogTitle>Remove "{item.name}"?</AlertDialogTitle><AlertDialogDescription>{item.mine ? 'This takes your item off the catalog.' : `Admin removal: this takes ${item.creatorName}'s item off the catalog for everyone.`}</AlertDialogDescription></AlertDialogHeader>
              <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => del.mutate()}>Remove</AlertDialogAction></AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </div>
  );
}
