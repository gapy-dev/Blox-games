import { z } from 'zod';
import { publicFn, signedInFn, ZiteError } from 'zitejs/start';
import { zite } from 'zitejs/db';
import { BONES, EYES, MOUTHS, PATTERNS, SHAPES, parseJson, type Accessory, type Design, type FaceDesign } from './catalog';
import { assertNotBanned, ensureProfile, isAdmin, profileView } from './game.server';

const designSchema = z.object({
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  pattern: z.enum(PATTERNS as [string, ...string[]]),
  patternColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  decal: z.string().max(8),
  paint: z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/).max(120_000).optional(),
});
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const faceSchema = z.object({ eyes: z.enum(EYES), mouth: z.enum(MOUTHS), color: hex, cheeks: z.boolean() });
const n = (min: number, max: number) => z.number().min(min).max(max);
const accessorySchema = z.object({
  parts: z.array(z.object({
    id: z.string().max(40), name: z.string().max(40), shape: z.enum(SHAPES), color: hex,
    x: n(-3, 3), y: n(-3, 3), z: n(-3, 3), sx: n(0.02, 3), sy: n(0.02, 3), sz: n(0.02, 3), rx: n(-7, 7), ry: n(-7, 7), rz: n(-7, 7),
    bone: z.enum(BONES).optional(), verts: z.array(n(-3, 3)).refine(v => v.length === 24 || v.length === 81).optional(),
  })).min(1).max(60),
});
const TYPES = ['Shirt', 'Pants', 'Face', 'Accessory'] as const;
export type ClothingType = (typeof TYPES)[number];
const schemaFor = { Shirt: designSchema, Pants: designSchema, Face: faceSchema, Accessory: accessorySchema };

const view = (r: { id: string; name?: string; clothingType?: string; designJson?: string; creatorName?: string; price?: number; sales?: number; creator?: string | string[] }) => ({
  id: r.id, name: r.name ?? 'Untitled', type: ((TYPES as readonly string[]).includes(r.clothingType ?? '') ? r.clothingType : 'Shirt') as ClothingType,
  design: parseJson<Design | FaceDesign | Accessory | null>(r.designJson, null),
  creatorName: r.creatorName ?? 'Player', price: r.price ?? 0, sales: r.sales ?? 0, creatorIds: [r.creator ?? []].flat(),
});

export const listClothing = publicFn({ method: 'GET', description: 'Catalog of player-made clothing' }).handler(async ({ context }) => {
  const [{ records }, admin] = await Promise.all([
    zite.customClothing.findAll({ sort: [{ field: 'sales', direction: 'desc' }], limit: 300 }),
    context.user ? isAdmin(context.user) : false,
  ]);
  return records.map(r => {
    const { creatorIds, ...v } = view(r);
    const mine = !!context.user && creatorIds.includes(context.user.id);
    return { ...v, mine, canDelete: mine || admin };
  });
});

export const publishClothing = signedInFn({ method: 'POST', description: 'Publishes a clothing design to the catalog' })
  .validator(z.object({ name: z.string().trim().min(1).max(40), type: z.enum(TYPES), design: z.unknown(), price: z.number().int().min(0).max(1000) }))
  .handler(async ({ data, context }) => {
    await assertNotBanned(context.user.id);
    const parsed = schemaFor[data.type].safeParse(data.design);
    if (!parsed.success) throw new ZiteError('BAD_REQUEST', 'That design is not valid');
    const row = await ensureProfile(context.user);
    const p = profileView(row);
    const item = await zite.customClothing.create({
      record: { name: data.name, clothingType: data.type, designJson: JSON.stringify(parsed.data), creator: context.user.id, creatorName: p.displayName, price: data.price, sales: 0 },
    });
    // Creators own what they make.
    await zite.playerProfiles.update({ id: row.id, record: { ownedItemsJson: JSON.stringify([...p.owned, `custom:${item.id}`]) } });
    return { id: item.id };
  });

export const buyClothing = signedInFn({ method: 'POST', description: 'Buys player-made clothing; the coins go to its creator' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const [item, row] = await Promise.all([zite.customClothing.findOne({ id: data.id }), ensureProfile(context.user)]);
    if (!item) throw new ZiteError('NOT_FOUND', 'That item is gone');
    const p = profileView(row);
    const key = `custom:${item.id}`;
    if (p.owned.includes(key)) return;
    const price = item.price ?? 0;
    if (p.coins < price) throw new ZiteError('BAD_REQUEST', 'Not enough coins!');
    await zite.playerProfiles.update({ id: row.id, record: { coins: p.coins - price, ownedItemsJson: JSON.stringify([...p.owned, key]) } });
    const creatorId = [item.creator ?? []].flat()[0];
    const creator = creatorId ? await zite.playerProfiles.findOne({ filters: { player: creatorId } }) : undefined;
    await Promise.all([
      zite.customClothing.update({ id: item.id, record: { sales: (item.sales ?? 0) + 1 } }),
      creator && price > 0 ? zite.playerProfiles.update({ id: creator.id, record: { coins: (creator.coins ?? 0) + price } }) : null,
    ]);
  });

export const deleteClothing = signedInFn({ method: 'POST', description: 'Removes clothing the player published (admins can remove any)' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const item = await zite.customClothing.findOne({ id: data.id });
    if (!item || (![item.creator ?? []].flat().includes(context.user.id) && !(await isAdmin(context.user)))) throw new ZiteError('NOT_FOUND', 'No such item');
    await zite.customClothing.delete({ id: item.id });
  });
