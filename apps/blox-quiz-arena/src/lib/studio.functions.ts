import { z } from 'zod';
import { publicFn, signedInFn, ZiteError } from 'zitejs/start';
import { zite } from 'zitejs/db';
import { parseParts, partSchema, validateParts } from './studio';
import { assertNotBanned, ensureProfile, isAdmin, profileView } from './game.server';

const isMine = (row: { creator?: string | string[] }, userId: string) => [row.creator ?? []].flat().includes(userId);
const summary = (r: { id: string; title?: string; description?: string; creatorName?: string; plays?: number; published?: boolean; updated?: string }) => ({
  id: r.id, title: r.title ?? 'Untitled', description: r.description ?? '', creatorName: r.creatorName ?? 'Player',
  plays: r.plays ?? 0, published: !!r.published, updated: r.updated ?? '',
});

export const listPublishedGames = publicFn({ method: 'GET', description: 'Community games published from the Studio' }).handler(async () => {
  const { records } = await zite.customGames.findAll({ filters: { published: true }, sort: [{ field: 'plays', direction: 'desc' }], limit: 100 });
  return records.map(summary);
});

export const listMyGames = signedInFn({ method: 'GET', description: "Games the signed-in player made in the Studio" }).handler(async ({ context }) => {
  const { records } = await zite.customGames.findAll({ filters: { creator: context.user.id }, sort: [{ field: 'updated', direction: 'desc' }], limit: 100 });
  return records.map(summary);
});

export const getGame = signedInFn({ method: 'GET', description: 'Loads a Studio game to play or edit' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const row = await zite.customGames.findOne({ id: data.id });
    if (!row) return null;
    const mine = isMine(row, context.user.id);
    if (!row.published && !mine) return null;
    return { ...summary(row), mine, parts: parseParts(row.blocksJson) };
  });

export const saveGame = signedInFn({ method: 'POST', description: 'Saves (and optionally publishes) a Studio game' })
  .validator(z.object({
    id: z.string().optional(),
    title: z.string().trim().min(1, { error: 'Give your game a name' }).max(60),
    description: z.string().max(300),
    parts: z.array(partSchema).max(800),
    published: z.boolean(),
  }))
  .handler(async ({ data, context }) => {
    await assertNotBanned(context.user.id);
    if (data.published) {
      const issues = validateParts(data.parts);
      if (issues.length) throw new ZiteError('BAD_REQUEST', issues[0]);
    }
    const profile = profileView(await ensureProfile(context.user));
    const record = { title: data.title, description: data.description, blocksJson: JSON.stringify({ v: 2, parts: data.parts }), published: data.published, creatorName: profile.displayName };
    if (data.id) {
      const row = await zite.customGames.findOne({ id: data.id });
      if (!row || !isMine(row, context.user.id)) throw new ZiteError('NOT_FOUND', 'No such game');
      await zite.customGames.update({ id: row.id, record });
      return { id: row.id };
    }
    const row = await zite.customGames.create({ record: { ...record, creator: context.user.id, plays: 0 } });
    return { id: row.id };
  });

export const deleteGame = signedInFn({ method: 'POST', description: 'Deletes a Studio game the player made (admins can delete any)' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const row = await zite.customGames.findOne({ id: data.id });
    if (!row || (!isMine(row, context.user.id) && !(await isAdmin(context.user)))) throw new ZiteError('NOT_FOUND', 'No such game');
    await zite.customGames.delete({ id: row.id });
  });

export const recordPlay = signedInFn({ method: 'POST', description: 'Counts a play of a community game' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const row = await zite.customGames.findOne({ id: data.id });
    if (!row?.published) return;
    await zite.customGames.update({ id: row.id, record: { plays: (row.plays ?? 0) + 1 } });
  });
