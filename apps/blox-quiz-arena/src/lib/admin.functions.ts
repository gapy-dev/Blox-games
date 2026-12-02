import { z } from 'zod';
import { publicFn, signedInFn, ZiteError, type User } from 'zitejs/start';
import { zite } from 'zitejs/db';
import { ensureProfile, isAdmin, profileView } from './game.server';

async function requireAdmin(user: User) {
  if (!(await isAdmin(user))) throw new ZiteError('FORBIDDEN', 'Admins only');
}

export const listOnlinePlayers = signedInFn({ method: 'GET', description: 'Admin: players currently online and their jail/ban status' }).handler(async ({ context }) => {
  await requireAdmin(context.user);
  const now = new Date().toISOString();
  const since = new Date(Date.now() - 15_000).toISOString();
  const [presence, actions] = await Promise.all([
    zite.playerPresence.findAll({ filters: { lastSeen: { gt: since } }, limit: 200 }),
    zite.moderationActions.findAll({ filters: { until: { gt: now } }, sort: [{ field: 'until', direction: 'desc' }], limit: 200 }),
  ]);
  const active = actions.records.map(a => ({
    id: a.id, userId: [a.target ?? []].flat()[0] ?? '', name: a.targetName ?? 'Player', action: a.action ?? 'Jail', until: a.until ?? '', reason: a.reason ?? '',
  }));
  const players = presence.records
    .map(p => ({ userId: [p.player ?? []].flat()[0] ?? '', name: p.displayName ?? 'Player', room: p.room ?? '' }))
    .filter(p => p.userId && p.room && p.userId !== context.user.id);
  return { players, active };
});

export const moderatePlayer = signedInFn({ method: 'POST', description: 'Admin: jails or bans a player for a set time' })
  .validator(z.object({
    userId: z.string(), name: z.string().max(60), action: z.enum(['Jail', 'Ban']),
    minutes: z.number().int().min(1).max(60 * 24 * 365), reason: z.string().max(300),
  }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    if (data.userId === context.user.id) throw new ZiteError('BAD_REQUEST', "You can't moderate yourself");
    await zite.moderationActions.create({
      record: {
        target: data.userId, targetName: data.name, action: data.action, reason: data.reason, moderator: context.user.id,
        until: new Date(Date.now() + data.minutes * 60_000).toISOString(),
      },
    });
  });

export const liftModeration = signedInFn({ method: 'POST', description: 'Admin: ends a jail or ban early' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    await zite.moderationActions.update({ id: data.id, record: { until: new Date().toISOString() } });
  });

export const postAnnouncement = signedInFn({ method: 'POST', description: 'Admin: posts an announcement banner every player sees' })
  .validator(z.object({ message: z.string().trim().min(1).max(200), minutes: z.number().int().min(1).max(60 * 24 * 7) }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    const row = await ensureProfile(context.user);
    await zite.announcements.create({
      record: {
        message: data.message, senderName: profileView(row).displayName, sender: context.user.id,
        expiresAt: new Date(Date.now() + data.minutes * 60_000).toISOString(),
      },
    });
  });

export const endAnnouncement = signedInFn({ method: 'POST', description: 'Admin: takes an announcement down early' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    await zite.announcements.update({ id: data.id, record: { expiresAt: new Date().toISOString() } });
  });

export const listAnnouncements = publicFn({ method: 'GET', description: 'Announcements that are currently live' }).handler(async () => {
  const { records } = await zite.announcements.findAll({
    filters: { expiresAt: { gt: new Date().toISOString() } }, sort: [{ field: 'sentAt', direction: 'desc' }], limit: 5,
  });
  return records.map(r => ({ id: r.id, message: r.message ?? '', senderName: r.senderName ?? 'Admin', expiresAt: r.expiresAt ?? '' }));
});
