import { z } from 'zod';
import { publicFn, signedInFn, ZiteError } from 'zitejs/start';
import { zite } from 'zitejs/db';
import { DEFAULT_AVATAR, SHOP, parseJson, type Avatar } from './catalog';
import { COOLDOWN_MS, DIFFICULTIES, OBBIES, type Difficulty } from './obbies';
import { filterChat } from './chatFilter';
import { assertNotBanned, ensureProfile, getModStatus, isAdmin, profileView } from './game.server';

const difficulty = z.enum(DIFFICULTIES as [Difficulty, ...Difficulty[]]);
const ONLINE_MS = 12_000;

function assertNoCooldown(last: string | undefined) {
  if (!last) return;
  const left = new Date(last).getTime() + COOLDOWN_MS - Date.now();
  if (left > 0) throw new ZiteError('BAD_REQUEST', `This obby is on cooldown for ${Math.ceil(left / 60000)} more minute(s).`);
}

export const getMyProfile = signedInFn({ method: 'GET', description: "Loads (or creates) the signed-in player's profile" }).handler(async ({ context }) => {
  const [row, status, admin] = await Promise.all([ensureProfile(context.user), getModStatus(context.user.id), isAdmin(context.user)]);
  return { ...profileView(row), status, isAdmin: admin };
});

export const startObby = signedInFn({ method: 'POST', description: 'Starts a timed obby run for the player' })
  .validator(z.object({ level: difficulty }))
  .handler(async ({ data, context }) => {
    await assertNotBanned(context.user.id, true);
    const row = await ensureProfile(context.user);
    assertNoCooldown(profileView(row).cooldowns[data.level]);
    await zite.playerProfiles.update({ id: row.id, record: { obbyRunLevel: data.level, obbyRunStarted: new Date().toISOString() } });
  });

export const finishObby = signedInFn({ method: 'POST', description: 'Awards coins when the player reaches the end of an obby' })
  .validator(z.object({ level: difficulty }))
  .handler(async ({ data, context }) => {
    await assertNotBanned(context.user.id, true);
    const row = await ensureProfile(context.user);
    const obby = OBBIES[data.level];
    if (row.obbyRunLevel !== data.level || !row.obbyRunStarted) throw new ZiteError('BAD_REQUEST', 'Start the obby before finishing it!');
    const seconds = (Date.now() - new Date(row.obbyRunStarted).getTime()) / 1000;
    if (seconds < obby.minSeconds) throw new ZiteError('BAD_REQUEST', 'That was suspiciously fast… no coins this time.');
    const p = profileView(row);
    assertNoCooldown(p.cooldowns[data.level]);
    await zite.playerProfiles.update({
      id: row.id,
      record: {
        coins: p.coins + obby.reward, obbiesCompleted: p.obbiesCompleted + 1, obbyRunLevel: null, obbyRunStarted: null,
        obbyCooldownsJson: JSON.stringify({ ...p.cooldowns, [data.level]: new Date().toISOString() }),
      },
    });
    return { coins: obby.reward, seconds: Math.round(seconds) };
  });

export const syncPresence = signedInFn({ method: 'POST', description: "Shares the player's 3D position in a room and returns the others with their recent chat" })
  .validator(z.object({ room: z.string().max(60), x: z.number(), y: z.number(), z: z.number(), facing: z.number() }))
  .handler(async ({ data, context }) => {
    const [profileRow, status] = await Promise.all([ensureProfile(context.user), getModStatus(context.user.id)]);
    if (status.bannedUntil) return { status, me: null, players: [] };
    const profile = profileView(profileRow);
    const now = Date.now();
    const since = new Date(now - ONLINE_MS).toISOString();
    const [, others, chats] = await Promise.all([
      zite.playerPresence.bulkCreate({
        records: [{ player: context.user.id, displayName: profile.displayName, room: data.room, x: data.x, y: data.y, z: data.z, facing: data.facing, avatarJson: JSON.stringify(profile.avatar), lastSeen: new Date(now).toISOString() }],
        matchOn: ['player'],
      }),
      data.room ? zite.playerPresence.findAll({ filters: { room: data.room, lastSeen: { gt: since } }, limit: 50 }) : null,
      zite.chatMessages.findAll({ filters: { room: 'global', sentAt: { gt: new Date(now - 8000).toISOString() } }, sort: [{ field: 'sentAt', direction: 'asc' }], limit: 50 }),
    ]);
    const bubbles = new Map<string, string>();
    for (const m of chats.records) for (const id of [m.sender ?? []].flat()) bubbles.set(id, m.message ?? '');
    return {
      status,
      me: bubbles.get(context.user.id) ?? null,
      players: (others?.records ?? [])
        .map(r => ({ r, pid: [r.player ?? []].flat()[0] ?? '' }))
        .filter(({ pid }) => pid !== context.user.id)
        .map(({ r, pid }) => ({
          id: r.id, name: r.displayName ?? 'Player', x: r.x ?? 0, y: r.y ?? 0, z: r.z ?? 0, facing: r.facing ?? 0,
          avatar: { ...DEFAULT_AVATAR, ...parseJson<Partial<Avatar>>(r.avatarJson, {}) }, chat: bubbles.get(pid) ?? null,
        })),
    };
  });

export const getRoomCounts = publicFn({ method: 'GET', description: 'How many players are online in each obby' }).handler(async () => {
  const since = new Date(Date.now() - ONLINE_MS).toISOString();
  const { records } = await zite.playerPresence.findAll({ filters: { lastSeen: { gt: since } }, limit: 1000, fields: ['room'] });
  const counts = Object.fromEntries([...DIFFICULTIES, 'hub'].map(d => [d, 0])) as Record<string, number>;
  for (const r of records) if (r.room && r.room in counts) counts[r.room]++;
  return { counts, total: records.length };
});

export const listChat = publicFn({ method: 'GET', description: 'Latest global chat messages' }).handler(async () => {
  const { records } = await zite.chatMessages.findAll({ filters: { room: 'global' }, sort: [{ field: 'sentAt', direction: 'desc' }], limit: 50 });
  return records.reverse().map(r => ({ id: r.id, name: r.senderName ?? 'Player', message: r.message ?? '', sentAt: r.sentAt ?? '' }));
});

export const sendChat = signedInFn({ method: 'POST', description: 'Posts a message to the global chat' })
  .validator(z.object({ message: z.string().trim().min(1).max(200) }))
  .handler(async ({ data, context }) => {
    await assertNotBanned(context.user.id);
    const profile = profileView(await ensureProfile(context.user));
    const { clean, hit } = filterChat(data.message);
    await zite.chatMessages.create({ record: { message: clean, sender: context.user.id, senderName: profile.displayName, room: 'global' } });
    if (hit) await zite.chatMessages.create({ record: { message: `Hey ${profile.displayName}, please keep chat friendly! 🙏`, senderName: '🤖 ChatBot', room: 'global' } });
  });

export const buyItem = signedInFn({ method: 'POST', description: 'Buys an avatar item from the shop with coins' })
  .validator(z.object({ itemId: z.string() }))
  .handler(async ({ data, context }) => {
    const item = SHOP.find(i => i.id === data.itemId);
    if (!item) throw new ZiteError('NOT_FOUND', 'No such item');
    const row = await ensureProfile(context.user);
    const p = profileView(row);
    if (p.owned.includes(item.id)) return;
    if (p.coins < item.price) throw new ZiteError('BAD_REQUEST', 'Not enough coins — beat some obbies!');
    await zite.playerProfiles.update({
      id: row.id,
      record: { coins: p.coins - item.price, ownedItemsJson: JSON.stringify([...p.owned, item.id]) },
    });
  });

export const saveAvatar = signedInFn({ method: 'POST', description: "Saves the player's avatar outfit and display name" })
  .validator(z.object({
    itemIds: z.array(z.string()),
    displayName: z.string().trim().min(1).max(24),
    customShirtId: z.string().nullable().optional(),
    customPantsId: z.string().nullable().optional(),
    customFaceId: z.string().nullable().optional(),
    customAccessoryId: z.string().nullable().optional(),
    customAccessoryIds: z.array(z.string()).max(10).optional(),
  }))
  .handler(async ({ data, context }) => {
    const row = await ensureProfile(context.user);
    const p = profileView(row);
    const avatar: Avatar = { ...DEFAULT_AVATAR };
    for (const id of data.itemIds) {
      const item = SHOP.find(i => i.id === id);
      if (!item || !p.owned.includes(id)) throw new ZiteError('FORBIDDEN', "You don't own that item yet");
      avatar[item.slot] = item.value;
    }
    const accIds = [...new Set(data.customAccessoryIds ?? (data.customAccessoryId ? [data.customAccessoryId] : []))];
    const slots = [['shirt', data.customShirtId], ['pants', data.customPantsId], ['face', data.customFaceId], ...accIds.map(id => ['accessory', id] as const)] as const;
    if (slots.some(([, id]) => id && !p.owned.includes(`custom:${id}`))) throw new ZiteError('FORBIDDEN', "You don't own that item yet");
    const items = await Promise.all(slots.map(([, id]) => (id ? zite.customClothing.findOne({ id }) : null)));
    slots.forEach(([slot, id], i) => {
      const design = id && items[i] ? (parseJson<unknown>(items[i]!.designJson, null) as never) : null;
      if (!id || !design) return;
      if (slot === 'shirt') { avatar.shirtDesign = design; avatar.shirtDesignId = id; }
      if (slot === 'pants') { avatar.pantsDesign = design; avatar.pantsDesignId = id; }
      if (slot === 'face') { avatar.faceDesign = design; avatar.faceDesignId = id; }
      if (slot === 'accessory') {
        const parts = ((design as { parts?: { id: string }[] }).parts ?? []).map(pt => ({ ...pt, id: `${id}:${pt.id}` }));
        avatar.accessory = { parts: [...(avatar.accessory?.parts ?? []), ...(parts as never[])] };
        avatar.accessoryIds = [...(avatar.accessoryIds ?? []), id];
        avatar.accessoryId ??= id;
      }
    });
    await zite.playerProfiles.update({ id: row.id, record: { avatarJson: JSON.stringify(avatar), displayName: data.displayName } });
  });

export const getLeaderboard = publicFn({ method: 'GET', description: 'Top players by coins' }).handler(async () => {
  const { records } = await zite.playerProfiles.findAll({ sort: [{ field: 'coins', direction: 'desc' }], limit: 25 });
  return records.map(r => {
    const p = profileView(r);
    return { id: p.id, displayName: p.displayName, coins: p.coins, avatar: p.avatar, obbiesCompleted: p.obbiesCompleted };
  });
});
