import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Check, Coins, Lock } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Skeleton } from '@project/components/ui/skeleton';
import { SHOP, wornAccessories, type Avatar, type ShopItem } from '../../lib/catalog';
import { profileQuery } from '../../lib/queries';
import { buyItem, saveAvatar } from '../../lib/game.functions';
import { BlockyAvatar } from '../../components/BlockyAvatar';

export const Route = createFileRoute('/_app/avatar')({
  head: () => ({ meta: [{ title: 'Avatar Shop · Blox Games' }] }),
  loader: ({ context }) => context.queryClient.query(profileQuery),
  pendingComponent: () => <div className="container mx-auto px-4 py-10"><Skeleton className="h-96" /></div>,
  component: AvatarPage,
});

const SLOTS: { key: keyof Avatar; label: string }[] = [
  { key: 'hat', label: 'Hats' }, { key: 'face', label: 'Faces' }, { key: 'shirt', label: 'Shirts' }, { key: 'pants', label: 'Pants' }, { key: 'skin', label: 'Skin' },
];

function AvatarPage() {
  const qc = useQueryClient();
  const { data: profile } = useSuspenseQuery(profileQuery);
  const [draft, setDraft] = useState<Avatar>(profile.avatar);
  const [name, setName] = useState(profile.displayName);
  const [slot, setSlot] = useState<keyof Avatar>('hat');

  const save = useMutation({
    mutationFn: () => {
      const itemIds = SLOTS.map(s => SHOP.find(i => i.slot === s.key && i.value === draft[s.key])?.id).filter((x): x is string => !!x);
      return saveAvatar({ data: { itemIds, displayName: name, customShirtId: draft.shirtDesignId ?? null, customPantsId: draft.pantsDesignId ?? null, customFaceId: draft.faceDesignId ?? null, customAccessoryIds: wornAccessories(draft) } });
    },
    onSuccess: () => { toast.success('Avatar saved!'); return qc.invalidateQueries({ queryKey: ['playerProfiles'] }); },
    onError: e => toast.error(e.message),
  });
  const dirty = JSON.stringify(draft) !== JSON.stringify(profile.avatar) || name !== profile.displayName;

  return (
    <main className="container mx-auto grid gap-8 px-4 py-10 lg:grid-cols-[320px_1fr]">
      <aside className="h-fit rounded-2xl border-4 border-black/40 bg-card p-6 text-center shadow-[6px_6px_0_0_rgba(0,0,0,0.45)] lg:sticky lg:top-24">
        <div className="flex justify-center rounded-xl bg-gradient-to-b from-secondary/40 to-muted py-10"><BlockyAvatar avatar={draft} size={130} /></div>
        <Input value={name} maxLength={24} onChange={e => setName(e.target.value)} className="mt-4 text-center font-bold" aria-label="Display name" />
        <p className="mt-3 flex items-center justify-center gap-1 font-display text-2xl text-accent"><Coins className="h-5 w-5" />{profile.coins}</p>
        <Button className="mt-4 w-full font-bold" disabled={!dirty || !name.trim() || save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? 'Saving…' : 'Save avatar'}
        </Button>
      </aside>
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-5xl">Avatar Shop</h1>
          <Button asChild variant="secondary"><Link to="/clothing">Custom clothing →</Link></Button>
        </div>
        <Tabs value={slot} onValueChange={v => setSlot(v as keyof Avatar)}>
          <TabsList className="flex-wrap">{SLOTS.map(s => <TabsTrigger key={s.key} value={s.key} className="font-bold">{s.label}</TabsTrigger>)}</TabsList>
        </Tabs>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {SHOP.filter(i => i.slot === slot).map(item => (
            <ItemCard key={item.id} item={item} owned={profile.owned.includes(item.id)} equipped={draft[item.slot] === item.value && !(item.slot === 'shirt' && draft.shirtDesign) && !(item.slot === 'pants' && draft.pantsDesign) && !(item.slot === 'face' && draft.faceDesign)}
              canAfford={profile.coins >= item.price} onEquip={() => setDraft(d => ({
                ...d, [item.slot]: item.value,
                ...(item.slot === 'shirt' ? { shirtDesign: undefined, shirtDesignId: undefined } : {}),
                ...(item.slot === 'pants' ? { pantsDesign: undefined, pantsDesignId: undefined } : {}),
                ...(item.slot === 'face' ? { faceDesign: undefined, faceDesignId: undefined } : {}),
              }))} />
          ))}
        </div>
      </section>
    </main>
  );
}

function ItemCard({ item, owned, equipped, canAfford, onEquip }: { item: ShopItem; owned: boolean; equipped: boolean; canAfford: boolean; onEquip: () => void }) {
  const qc = useQueryClient();
  const buy = useMutation({
    mutationFn: () => buyItem({ data: { itemId: item.id } }),
    onSuccess: async () => { toast.success(`Unlocked ${item.name}!`); onEquip(); await qc.invalidateQueries({ queryKey: ['playerProfiles'] }); },
    onError: e => toast.error(e.message),
  });
  const isColor = item.value.startsWith('#');
  return (
    <div className={`rounded-xl border-4 bg-card p-4 text-center transition ${equipped ? 'border-primary' : 'border-black/40'}`}>
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-lg bg-muted text-4xl">
        {isColor ? <span className="h-10 w-10 rounded-md border-2 border-black/40" style={{ background: item.value }} /> : item.value || '—'}
      </div>
      <div className="mt-2 text-sm font-extrabold">{item.name}</div>
      {owned ? (
        <Button size="sm" variant={equipped ? 'default' : 'outline'} className="mt-2 w-full" onClick={onEquip}>
          {equipped ? <><Check className="mr-1 h-4 w-4" />Equipped</> : 'Equip'}
        </Button>
      ) : (
        <Button size="sm" variant="secondary" className="mt-2 w-full" disabled={!canAfford || buy.isPending} onClick={() => buy.mutate()}>
          {canAfford ? <Coins className="mr-1 h-4 w-4" /> : <Lock className="mr-1 h-4 w-4" />}{item.price}
        </Button>
      )}
    </div>
  );
}
