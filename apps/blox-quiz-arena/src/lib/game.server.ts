import { zite } from 'zitejs/db';
import { ZiteError, type User } from 'zitejs/start';
import { DEFAULT_AVATAR, FREE_ITEMS, parseJson, type Avatar } from './catalog';

type ProfileRow = Awaited<ReturnType<typeof zite.playerProfiles.findOne>>;

export function profileView(row: NonNullable<ProfileRow>) {
  return {
    id: row.id,
    displayName: row.displayName ?? 'Player',
    coins: row.coins ?? 0,
    avatar: { ...DEFAULT_AVATAR, ...parseJson<Partial<Avatar>>(row.avatarJson, {}) },
    owned: parseJson<string[]>(row.ownedItemsJson, FREE_ITEMS),
    gamesPlayed: row.gamesPlayed ?? 0,
    obbiesCompleted: row.obbiesCompleted ?? 0,
    cooldowns: parseJson<Record<string, string>>(row.obbyCooldownsJson, {}),
  };
}

export async function ensureProfile(user: User) {
  const existing = await zite.playerProfiles.findOne({ filters: { player: user.id } });
  if (existing) return existing;
  const name = user.firstName || user.email.split('@')[0];
  return zite.playerProfiles.create({
    record: {
      displayName: name,
      player: user.id,
      coins: 50,
      avatarJson: JSON.stringify(DEFAULT_AVATAR),
      ownedItemsJson: JSON.stringify(FREE_ITEMS),
      gamesPlayed: 0,
      bestScore: 0,
    },
  });
}


export async function isAdmin(user: User) {
  const { records } = await zite.hubAdmins.findAll({ limit: 200, fields: ['email'] });
  return records.some(r => r.email?.trim().toLowerCase() === user.email.toLowerCase());
}

/** Active jail / ban end times (ms) for a player, or null. */
export async function getModStatus(userId: string) {
  const { records } = await zite.moderationActions.findAll({ filters: { target: userId, until: { gt: new Date().toISOString() } }, limit: 50 });
  const latest = (action: string) => {
    const times = records.filter(r => r.action === action && r.until).map(r => new Date(r.until!).getTime());
    return times.length ? Math.max(...times) : null;
  };
  return { jailedUntil: latest('Jail'), bannedUntil: latest('Ban') };
}

export async function assertNotBanned(userId: string, alsoJail = false) {
  const st = await getModStatus(userId);
  if (st.bannedUntil) throw new ZiteError('FORBIDDEN', `You're banned until ${new Date(st.bannedUntil).toUTCString()}.`);
  if (alsoJail && st.jailedUntil) throw new ZiteError('FORBIDDEN', "You're in jail! Wait it out in the hub.");
  return st;
}
