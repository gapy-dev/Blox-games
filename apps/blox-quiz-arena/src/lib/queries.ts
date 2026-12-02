import { queryOptions } from '@tanstack/react-query';
import { getLeaderboard, getMyProfile, getRoomCounts, listChat } from './game.functions';

export const profileQuery = queryOptions({ queryKey: ['playerProfiles', 'me'], queryFn: () => getMyProfile() });
export const leaderboardQuery = queryOptions({ queryKey: ['playerProfiles', 'leaderboard'], queryFn: () => getLeaderboard() });
export const roomCountsQuery = queryOptions({ queryKey: ['playerPresence', 'counts'], queryFn: () => getRoomCounts(), refetchInterval: 5000 });
export const chatQuery = queryOptions({ queryKey: ['chatMessages', 'global'], queryFn: () => listChat(), refetchInterval: 2000 });
import { getGame, listMyGames, listPublishedGames } from './studio.functions';

export const publishedGamesQuery = queryOptions({ queryKey: ['customGames', 'published'], queryFn: () => listPublishedGames() });
export const myGamesQuery = queryOptions({ queryKey: ['customGames', 'mine'], queryFn: () => listMyGames() });
export const gameQuery = (id: string) => queryOptions({ queryKey: ['customGames', 'detail', id], queryFn: () => getGame({ data: { id } }) });
import { listClothing } from './clothing.functions';
import { listAnnouncements, listOnlinePlayers } from './admin.functions';

export const clothingQuery = queryOptions({ queryKey: ['customClothing', 'all'], queryFn: () => listClothing() });
export const adminPlayersQuery = queryOptions({ queryKey: ['moderationActions', 'online'], queryFn: () => listOnlinePlayers(), refetchInterval: 4000 });
export const announcementsQuery = queryOptions({ queryKey: ['announcements', 'live'], queryFn: () => listAnnouncements(), refetchInterval: 8000 });
