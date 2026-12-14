import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import { Server } from 'socket.io';
import type {
  ActionAck,
  ClientToServerEvents,
  Color,
  GameSummary,
  ReplayAck,
  RoomAck,
  RoomKind,
  TeamRoomAck,
  ServerToClientEvents,
  Square,
} from '@pigeon-chess/game-core';
import { isBanned, registerAccountRoutes, type Accounts } from './accounts';
import { createAchievementStore, registerAchievementRoutes } from './achievements';
import { createFavoriteStore, registerFavoriteRoutes } from './favorites';
import { createPushStore, PUSH_RECHECK_MS, registerPushRoutes, TurnNotifier, webPushSender, type PushSender, type VapidKeys } from './push';
import { createAchievementFeed, registerAchievementFeedRoutes, type FeedPoster } from './achievementFeed';
import { createSkinStore, registerSkinRoutes } from './skins';
import { modifierOfTheWeek, weekBounds, weekNumber } from '@pigeon-chess/game-core';
import { avatarSlotsFilled, draftMasteryOf, masteryLevel, matchQuirks, matchStyles, matchTrinkets, ownedItems, progressionStats, shownAvatar } from '@pigeon-chess/game-core';
import { createProgressionStore, registerProgressionRoutes, type ProgressionStore } from './progression';
import { createStoryRunStore, registerStoryRunRoutes, type StoryProgress, towersMadnessFloor } from './storyRuns';
import { CLIENT_STATS_PER_HOUR, createPlayerStats, registerPlayerStatsRoutes, type PlayerStats } from './playerStats';
import { registerAdminRoutes } from './admin';
import type { DiskWatch } from './disk';
import { createAccountReset, registerAccountResetRoutes, type AccountReset } from './accountReset';
import { createErrorStore, registerErrorRoutes } from './errors';
import { createFeedbackStore, registerFeedbackRoutes } from './feedback';
import { createModifierStats, type ModifierStats } from './modStats';
import { createSurveyStore, registerSurveyRoutes } from './survey';
import type { SurveyMailer } from './surveyMail';
import { registerAccountEmailRoutes, type AccountMailer } from './accountEmail';
import { createRoleGranter, type DiscordRoleSettings } from './discordRole';

import { createModeration } from './moderation';
import { createConduct, type Conduct } from './conduct';
import { createModerators, registerModRoutes, type Moderators } from './modRoutes';
import { createUsageStore, registerUsageRoutes, type UsageStore } from './usage';
import { attachSocial, type Presence } from './social';
import { parseTimeControl, statLineFromFacts } from '@pigeon-chess/game-core';
import { RoomManager, onlineStatKey, type Player, type ReplayBook } from './rooms';
import { createReplaySharing, type ShareReplayAck } from './sharedReplays';
import { sharedBotThread } from './botThread';
import { TeamRoomManager } from './teamRooms';
import { createFarmGuard, deviceHash, validDeviceId } from './farmGuard';
import { MemoryReplays, type RoomStore, type TeamRoomStore } from './store';
import { readBuildInfo, versionInfo, type BuildInfo } from './version';
import { createMasteryGains } from './masteryGains';

/** How often the Discord role job runs. */
const DISCORD_ROLE_EVERY_MS = 5 * 60 * 1000;

/** How long after a ranked pairing a player can back out and call the game off, unrated. */
export const ABORT_WINDOW_MS = 10_000;

export interface ServerOptions {
  /** Tests only: the seed source for new Story runs, so a run plays the same every time. Random when left out. */
  storyRunSeed?: () => number;
  /** Tests only: the source of a new Story run's secret Trinket drop seed, so drops are the same every time. Random when left out. */
  storyDropSeed?: () => number;
  /** Origins allowed to open a socket. The Vite dev server by default. */
  corsOrigin?: string | string[];
  logger?: boolean;
  /** Where rooms are saved between restarts. In-memory when left out. */
  store?: RoomStore;
  /** Where 2v1 rooms are kept between restarts. In-memory when left out. */
  teamStore?: TeamRoomStore;
  /** How full the data volume is. Left out without a data folder. */
  disk?: DiskWatch;
  /** Where finished games are kept as replays. In-memory when left out. */
  replays?: ReplayBook;
  /** Bot, local and Story games players shared (sharedReplays.ts), kept apart from online replays. In-memory when left out. */
  sharedReplays?: ReplayBook;
  /** Player accounts and profile sync. Left out, the account routes don't exist. */
  accounts?: Accounts;
  /** Account ids allowed into /api/admin (ADMIN_ACCOUNT_IDS). Empty: nobody. */
  adminIds?: Set<string>;
  /** This server's version. Read from build-info.json or git when left out. */
  build?: BuildInfo;
  /** Emails survey answers to the owner. Null or left out: no email. */
  surveyMailer?: SurveyMailer | null;
  /** Sends account emails (confirm address, reset password). Null or left out: email linking is off. */
  accountMailer?: AccountMailer | null;
  /** Fastify trustProxy. main.ts sets it from trustProxyFor(process.env): Fly's private proxy ranges on Fly, off elsewhere. */
  trustProxy?: string | false;
  /** The Discord achievements feed's webhook (DISCORD_ACHIEVEMENTS_WEBHOOK). Null or left out: the feed is off. */
  achievementFeedWebhook?: string | null;
  /** How the feed posts. Tests swap it out. */
  achievementFeedPost?: FeedPoster;
  /** VAPID keys for turn alerts (VAPID_* Fly secrets). Null or left out: turn alerts are off. */
  vapid?: VapidKeys | null;
  /** The Discord role for linked players (DISCORD_BOT_TOKEN, DISCORD_GUILD_ID, DISCORD_LINKED_ROLE_ID). Null or left out: off. */
  discordRole?: DiscordRoleSettings | null;
  /** How the role job calls Discord. Tests swap it out. */
  discordFetch?: (url: string, init: RequestInit) => Promise<Response>;
  /** How turn alerts are sent. Tests swap it out. */
  pushSender?: PushSender;
  /** How long to wait before checking again on a player who was still connected. Tests shorten it. */
  pushRecheckMs?: number;
  /** Dev-only tools (devTools.ts), e.g. ending a 2v1 game to check the win splash. Off unless set. */
  devTools?: boolean;
}

export interface GameServer {
  app: FastifyInstance;
  io: Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
  rooms: RoomManager;
  teamRooms: TeamRoomManager;
  /**
   * "Reset my account" hooks. A new per-account progress store registers here
   * (registerTable or register) so a reset clears it too. Null without accounts.
   */
  accountResets: AccountReset | null;
}

type Ack<T> = (res: T) => void;

interface SocketData {
  /** Set when the socket connected with a valid account session. */
  player?: Player;
}

/** Clients are untrusted: a missing callback must not crash the server. */
function safeAck<T>(ack: unknown): Ack<T> {
  return typeof ack === 'function' ? (ack as Ack<T>) : () => {};
}

/**
 * A socket's client address, for rate limits. Behind Fly's proxy (trustProxy on), Fly-Client-IP:
 * Fly sets it and overwrites a client's value. Otherwise the peer address, which can't be faked.
 */
function socketAddress(socket: { handshake: { address: string; headers: Record<string, string | string[] | undefined> } }, behindProxy: boolean): string {
  const fly = socket.handshake.headers['fly-client-ip'];
  return behindProxy && typeof fly === 'string' && fly ? fly : socket.handshake.address;
}

interface SocketSeat {
  roomId: string;
  color: Color;
}

export function createGameServer(options: ServerOptions = {}): GameServer {
  const app = Fastify({ logger: options.logger ?? false, trustProxy: options.trustProxy ?? false });
  const rooms = new RoomManager(options.store);
  /** 2v1 rooms (#256): two friends against the server's bot. */
  const teamRooms = new TeamRoomManager(options.teamStore);
  teamRooms.devTools = options.devTools === true;
  rooms.devTools = options.devTools === true;
  teamRooms.onChange = roomId => broadcastTeam(roomId);
  // 1v1 and 2v1 codes never clash, so the Online code box can tell them apart.
  rooms.codeTaken = id => teamRooms.get(id) !== undefined;
  teamRooms.codeTaken = id => rooms.has(id);
  rooms.replays = options.replays ?? new MemoryReplays();
  const sharedReplayBook: ReplayBook = options.sharedReplays ?? new MemoryReplays();
  const replaySharing = createReplaySharing(sharedReplayBook);
  // A banned account can't take back its seats with a saved seat token.
  if (options.accounts) {
    const db = options.accounts.db;
    rooms.isBlocked = playerId => isBanned(db, playerId);
    rooms.ratings = options.accounts.ratings;
    // Unstoppable and Tag Team skip wins a second account could farm (farmGuard.ts).
    const ratings = options.accounts.ratings;
    const farmGuard = createFarmGuard(db, userId => ratings.games(userId));
    rooms.farmGuard = farmGuard;
    teamRooms.farmGuard = farmGuard;
  }
  const modifierStats: ModifierStats | null = options.accounts ? createModifierStats(options.accounts.db) : null;
  rooms.modifierStats = modifierStats;
  // The Discord achievements feed. Conduct is built further down and plugged in here once it exists.
  let isMuted: (id: string) => boolean = () => false;
  // Set once Story runs are built below; the stats hook only runs after that.
  let storyProgressFor: ((userId: string) => StoryProgress) | null = null;
  const feed = options.accounts
    ? createAchievementFeed(options.accounts.db, {
        webhook: options.achievementFeedWebhook ?? null,
        post: options.achievementFeedPost,
        blocked: id => isMuted(id) || isBanned(options.accounts!.db, id),
      })
    : null;
  const playerStats: PlayerStats | null = options.accounts ? createPlayerStats(options.accounts.db) : null;
  // Browser-reported games (bot, local, Coach): a cap per account per hour, so one account can't grow the table without end.
  const clientStatTimes = new Map<string, number[]>();
  const allowClientStat = (id: string) => {
    const now = Date.now();
    const recent = (clientStatTimes.get(id) ?? []).filter(at => now - at < 60 * 60 * 1000);
    if (recent.length >= CLIENT_STATS_PER_HOUR) return false;
    recent.push(now);
    clientStatTimes.set(id, recent);
    return true;
  };
  rooms.playerStats = playerStats;
  teamRooms.playerStats = playerStats;
  // Mastery each finished online or 2v1 game gave, until its room reads it for the result card (#990).
  const masteryGains = createMasteryGains();
  const achievements = options.accounts
    ? createAchievementStore(options.accounts.db, {
        elo: id => options.accounts!.ratings.get(id),
        onUnlock: (id, unlocked) => feed?.announce(id, unlocked),
        onGame: (id, facts) => {
          const gain = progression?.recordGame(id, facts) ?? null;
          // Only rooms read gains back; a bot or local game's card is built in the browser.
          if (gain && facts.opponent === 'online') masteryGains.put(id, facts.gameId, gain);
          // Bot, local and Coach games the browser reports. Online, 2v1 and Story games add their own, richer line.
          if (playerStats && facts.opponent !== 'online' && facts.matchMode !== 'story' && allowClientStat(id)) {
            try {
              playerStats.record(id, statLineFromFacts(facts, Date.now()));
            } catch (error) {
              console.error('player stats failed', error);
            }
          }
        },
        stats: (id, unlocked) => {
          if (!progression) return {};
          const save = progression.get(id);
          const owned = ownedItems(save, unlocked);
          const story = storyProgressFor?.(id);
          return { ...progressionStats(save, owned, avatarSlotsFilled(save.avatar, owned)), ...(story ? { towersMadnessFloor: towersMadnessFloor(story) } : {}) };
        },
      })
    : null;
  // Built after achievements; the hook above only runs once a game ends.
  const progression: ProgressionStore | null =
    options.accounts && achievements ? createProgressionStore(options.accounts.db, achievements) : null;
  rooms.achievements = achievements;
  rooms.ownedItems = progression ? id => progression.owned(id) : null;
  rooms.trinketsFor = progression
    ? (id, drafted) => {
        const save = progression.get(id);
        return matchTrinkets(drafted, save.sockets, save.mastery, progression.owned(id));
      }
    : null;
  rooms.quirksFor = progression
    ? (id, drafted) => {
        const save = progression.get(id);
        return matchQuirks(drafted, save.picks, save.mastery);
      }
    : null;
  rooms.stylesFor = progression
    ? (id, drafted) => {
        const save = progression.get(id);
        return matchStyles(drafted, save.picks, save.mastery);
      }
    : null;
  rooms.draftMastery = progression ? (id, cards) => draftMasteryOf(progression.get(id), cards) : null;
  rooms.masteryFor = progression
    ? (id, cards) => {
        const mastery = progression.get(id).mastery.cards;
        return Object.fromEntries(cards.flatMap(card => (mastery[card] ? [[card, masteryLevel(mastery[card].xp)]] : [])));
      }
    : null;
  rooms.avatarFor =
    progression && achievements
      ? id => {
          // One read of the save (the friend list asks for every friend).
          const save = progression.get(id);
          return shownAvatar(save.avatar, ownedItems(save, achievements.get(id).unlocked));
        }
      : null;
  teamRooms.ownedItems = rooms.ownedItems;
  teamRooms.achievements = achievements;
  rooms.masteryGain = (id, gameId) => masteryGains.take(id, gameId);
  teamRooms.masteryGain = rooms.masteryGain;
  // Fair play: saved results, reports, mutes and ranked bans.
  const conduct: Conduct | null = options.accounts ? createConduct(options.accounts.db, options.accounts.ratings) : null;
  if (conduct) isMuted = id => conduct.isMuted(id);
  // A rolled-back ranked game keeps counting as a game, but its ELO no longer counts for stats or records.
  conduct?.onRollback(games => {
    for (const game of games) for (const id of game.userIds) playerStats?.dropElo(id, onlineStatKey(game.roomId, game.finishedAt));
  });
  const moderators: Moderators | null = options.accounts ? createModerators(options.accounts.db) : null;
  rooms.results = conduct;
  if (conduct) rooms.rankedBlocked = id => conduct.isRankedBanned(id);
  const muted = (player: Player | undefined) => !!player && !!conduct?.isMuted(player.id);
  // Sweep long-idle rooms once an hour.
  options.disk?.check();
  const sweep = setInterval(() => {
    options.disk?.check();
    rooms.expireOld();
    teamRooms.expireOld();
    try {
      rooms.replays?.prune?.();
      sharedReplayBook.prune?.();
    } catch (error) {
      console.error('replay prune failed', error);
    }
  }, 60 * 60 * 1000);
  sweep.unref();
  // Turn alerts (push.ts): when it becomes a signed-in player's turn and they are not in the game.
  const pushStore = options.accounts && options.vapid ? createPushStore(options.accounts.db) : null;
  const notifier = pushStore ? new TurnNotifier(pushStore, options.pushSender ?? webPushSender(options.vapid!)) : null;
  const rechecks = new Set<ReturnType<typeof setTimeout>>();
  if (notifier) {
    const firstWait = options.pushRecheckMs ?? PUSH_RECHECK_MS;
    // Checks after 45 s, then about 2 and 5 minutes: a phone in the background can keep its socket a while.
    const waits = [firstWait, firstWait * 2, firstWait * 4];
    const alertIfAway = (roomId: string, color: Color, ply: number, tries: number) => {
      const turn = rooms.turnSeat(roomId);
      // Still this player's turn, at the same point of the game (a shoo or an undo moves it on).
      if (!turn?.playerId || turn.color !== color || turn.ply !== ply) return;
      if (!turn.connected) {
        void notifier.notify(turn.playerId, roomId).catch(error => console.error('turn alert failed', error));
        return;
      }
      if (tries >= waits.length) return;
      const timer = setTimeout(() => {
        rechecks.delete(timer);
        alertIfAway(roomId, color, ply, tries + 1);
      }, waits[tries]);
      timer.unref();
      rechecks.add(timer);
    };
    rooms.onTurn = (roomId, color, ply) => alertIfAway(roomId, color, ply, 0);
  }
  app.addHook('onClose', async () => {
    clearInterval(sweep);
    for (const timer of rechecks) clearTimeout(timer);
    rooms.dispose();
    teamRooms.dispose();
    await sharedBotThread.stop();
  });
  // Progress a reset wipes. Never ELO, rating history or moderation records (accountReset.ts).
  const accountResets: AccountReset | null = options.accounts ? createAccountReset(options.accounts.db) : null;
  if (accountResets) {
    accountResets.registerTable('profile'); // Stats, match history, avatar, titles. ELO lives in `rating`.
    accountResets.registerTable('achievement_progress');
    accountResets.registerTable('achievement_unlock');
    accountResets.registerTable('favorite_modifiers');
    accountResets.registerTable('skin_choices');
    accountResets.registerTable('progression_save'); // Collection, and Mastery and Trinkets as they land.
    accountResets.registerTable('player_game_stat'); // Stats screen (playerStats.ts).
    accountResets.registerTable('player_stat_total');
    accountResets.registerTable('player_stat_counter'); // Puzzles solved, replays watched.
    accountResets.registerTable('story_run'); // Server-checked Story runs.
    accountResets.registerTable('story_progress');
  }
  const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(app.server, {
    cors: { origin: options.corsOrigin ?? 'http://localhost:5173' },
  });

  // A signed-in client sends its session token on connect. A missing or
  // dead token just means a guest: guests can still play by room code.
  const accounts = options.accounts;
  const usage: UsageStore | null = accounts ? createUsageStore(accounts.db) : null;
  const presence: Presence | null = accounts ? attachSocial(io, accounts, rooms, id => achievements?.refresh(id), id => !!conduct?.isMuted(id), teamRooms) : null;
  if (accounts) {
    io.use((socket, next) => {
      const token: unknown = socket.handshake.auth?.token;
      if (typeof token !== 'string' || !token) return next();
      accounts
        .playerFor(token)
        .then(player => {
          if (player) socket.data.player = player;
          next();
        })
        .catch(() => next());
    });
  }

  // Fly's health check. Never fails on a full disk (a restart would not help): it reports it.
  // One statfs call, no folder walk: Fly calls this every 30 seconds.
  app.get('/health', async () => {
    const disk = options.disk?.usage() ?? null;
    return disk ? { ok: true, disk } : { ok: true };
  });
  // Clients check this at start (the Godot client shows "Please update" below minClient). The web client ignores it.
  // Without accounts there is nobody to alert; the key route still answers so the client hides the switch.
  if (!options.accounts) registerPushRoutes(app, null, null, null);
  const build = options.build ?? readBuildInfo();
  app.get('/api/version', async () => versionInfo(build));
  // Modifier of the Week: the server's clock decides the week, so every player sees the same card.
  app.get('/api/modifier-of-the-week', async (_request, reply) => {
    const now = Date.now();
    const week = weekNumber(now);
    // No cache: the reply carries the server's time, which clients use to agree on the week.
    reply.header('Cache-Control', 'no-store');
    return { week, card: modifierOfTheWeek(now), ends: weekBounds(week).end, now: new Date(now).toISOString() };
  });
  // Dev server only (devTools.ts): end an abandoned online game now, e.g. /api/dev/expire-room?code=ABCDE.
  // The route does not exist at all on the live server.
  if (options.devTools === true) {
    app.get('/api/dev/expire-room', async (request, reply) => {
      const code = String((request.query as { code?: unknown }).code ?? '');
      const res = rooms.devExpire(code);
      return res.ok ? res : reply.status(404).send(res);
    });
    // e.g. /api/dev/room-scenario?code=ABCDE&scenario=tax-dark (devRoomScenarios.ts): both seats get the new board.
    app.get('/api/dev/room-scenario', async (request, reply) => {
      const query = request.query as { code?: unknown; scenario?: unknown };
      const code = String(query.code ?? '').trim().toUpperCase();
      const res = rooms.devScenario(code, query.scenario);
      if (!res.ok) return reply.status(404).send(res);
      broadcast(code);
      return res;
    });
  }

  if (options.accounts) {
    // Sessions travel in the Authorization header, so the browser needs CORS
    // for it; set-auth-token is how Better Auth hands back a fresh token.
    void app.register(cors, {
      origin: options.corsOrigin ?? 'http://localhost:5173',
      methods: ['GET', 'POST', 'PUT'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      exposedHeaders: ['set-auth-token'],
    });
    registerAccountRoutes(app, options.accounts);
    registerAccountEmailRoutes(app, options.accounts, options.accountMailer ?? null, undefined, Boolean(options.discordRole));
    // The Discord role for linked players: a small job, every few minutes, only when the owner set it up.
    if (options.discordRole && options.accounts.discordEnabled) {
      const granter = createRoleGranter(options.accounts.db, options.discordRole, { fetch: options.discordFetch });
      const tick = () => void granter.runOnce().catch(error => console.error('discord role job failed', error));
      const first = setTimeout(tick, 30_000);
      const every = setInterval(tick, DISCORD_ROLE_EVERY_MS);
      first.unref?.();
      every.unref?.();
      app.addHook('onClose', async () => {
        clearTimeout(first);
        clearInterval(every);
      });
    }
    registerAchievementRoutes(app, options.accounts, achievements!);
    registerPlayerStatsRoutes(app, options.accounts, playerStats!);
    registerFavoriteRoutes(app, options.accounts, createFavoriteStore(options.accounts.db));
    registerPushRoutes(app, options.accounts, pushStore, options.vapid?.publicKey ?? null);
    registerAchievementFeedRoutes(app, options.accounts, feed!, Boolean(options.achievementFeedWebhook));
    const skinStore = createSkinStore(options.accounts.db, id => progression!.owned(id));
    registerSkinRoutes(app, options.accounts, skinStore);
    const storyRuns = createStoryRunStore(options.accounts.db, achievements!, progression!, id => skinStore.get(id), playerStats, options.storyRunSeed, options.storyDropSeed);
    storyProgressFor = id => storyRuns.progress(id);
    // Sign-in and profile load top up Story clear items added after the Tower was cleared (Coo-rporate Gerald).
    registerProgressionRoutes(app, options.accounts, progression!, id => storyRuns.backfill(id));
    registerStoryRunRoutes(app, options.accounts, storyRuns);
    registerAccountResetRoutes(app, options.accounts, accountResets!, (player, bearer) => {
      // Other devices would upload their old copy back; sign them out. This device stays signed in.
      const current = bearer.split('.')[0];
      options.accounts!.db.prepare('DELETE FROM session WHERE userId = ? AND token != ?').run(player.id, current);
      console.log(`account reset by ${player.username} (${player.id})`);
    });
    const feedback = createFeedbackStore(options.accounts.db);
    registerFeedbackRoutes(app, feedback, options.accounts);
    const surveys = createSurveyStore(options.accounts.db);
    registerSurveyRoutes(app, surveys, options.accounts, options.surveyMailer);
    registerUsageRoutes(app, usage!, options.accounts);
    const errors = createErrorStore(options.accounts.db);
    registerErrorRoutes(app, errors, options.accounts);
    const moderation = createModeration(options.accounts.db, options.accounts);
    const kick = (userId: string) => {
      for (const socket of io.sockets.sockets.values()) {
        if (socket.data.player?.id !== userId) continue;
        socket.emit('room:closed', 'You were signed out.');
        socket.disconnect(true);
      }
      io.of('/social').in(`user:${userId}`).disconnectSockets(true);
    };
    registerModRoutes(app, options.accounts, {
      adminIds: options.adminIds ?? new Set(),
      moderators: moderators!,
      moderation,
      conduct: conduct!,
      rooms,
      kick,
    });
    registerAdminRoutes(app, options.accounts, {
      adminIds: options.adminIds ?? new Set(),
      isModerator: id => moderators!.has(id),
      build,
      usage: usage!,
      surveys,
      errors,
      feedback,
      modifierStats: modifierStats!,
      achievements: achievements!,
      moderation,
      rooms,
      kick,
      teamQuarantined: () => teamRooms.quarantined(),
      disk: options.disk,
      endRoom(roomId) {
        if (!rooms.endRoom(roomId)) return false;
        io.to(roomId).emit('room:closed', 'This game was ended by a moderator.');
        io.in(roomId).disconnectSockets(true);
        return true;
      },
    });
  }

  // Online games for the usage stats: started once both seats fill, finished once the game ends.
  // Rooms restored after a restart were counted before it.
  const countedStart = new Set<string>();
  const countedEnd = new Set<string>();
  const syncCounted = (seed: boolean) => {
    const open = rooms.roomStates();
    const ids = new Set(open.map(room => room.id));
    for (const set of [countedStart, countedEnd]) for (const id of set) if (!ids.has(id)) set.delete(id);
    if (!seed) return;
    for (const room of open) {
      if (room.full) countedStart.add(room.id);
      if (room.over) countedEnd.add(room.id);
    }
  };
  syncCounted(true);
  const prune = setInterval(() => syncCounted(false), 60 * 60 * 1000);
  prune.unref();
  app.addHook('onClose', async () => clearInterval(prune));
  const seatRoom = (roomId: string, color: Color) => `${roomId}#${color}`;
  const broadcast = (roomId: string) => {
    const snapshot = rooms.snapshot(roomId);
    if (!snapshot) return;
    // Each seat gets only what its player may see (fog, hidden pieces).
    for (const color of ['white', 'black'] as const) {
      const view = rooms.snapshot(roomId, color);
      if (view) io.to(seatRoom(roomId, color)).emit('game:state', view);
    }
    if (!usage) return;
    if (snapshot.seats.white !== 'empty' && snapshot.seats.black !== 'empty' && !countedStart.has(roomId)) {
      countedStart.add(roomId);
      usage.count('online_start');
    }
    // An abandoned game is kept only so its players can get the replay; it never counts as played to the end.
    if (snapshot.state.status !== 'active' && snapshot.state.status !== 'abandoned' && !countedEnd.has(roomId)) {
      countedEnd.add(roomId);
      usage.count('online_end');
    }
  };

  // A clock that runs out ends the game with nobody acting: tell both seats.
  rooms.onTimeout = roomId => broadcast(roomId);

  /**
   * Ranked queue, one line per time control and draft choice. Each entry is
   * a waiting socket; the first two different accounts in a line are paired.
   */
  const queue = new Map<string, { socketId: string; player: Player; seat: (res: RoomAck) => void }[]>();
  const leaveQueue = (socketId: string) => {
    for (const [key, line] of queue) {
      const rest = line.filter(entry => entry.socketId !== socketId);
      if (rest.length) queue.set(key, rest);
      else queue.delete(key);
    }
  };

  const teamChannel = (roomId: string) => `team:${roomId}`;
  /** One friend's seat in a 2v1 room: the game view is the same for both, but each gets only their own Mastery (#990). */
  const teamSeatChannel = (roomId: string, seatName: 'A' | 'B') => `team:${roomId}#${seatName}`;
  /** Both friends get the same game view: hidden information is redacted per team. */
  const broadcastTeam = (roomId: string) => {
    for (const seatName of ['A', 'B'] as const) {
      const snapshot = teamRooms.snapshot(roomId, seatName);
      if (snapshot) io.to(teamSeatChannel(roomId, seatName)).emit('team:state', snapshot);
    }
  };
  const SQUARE = /^[a-l][1-8]$/;

  io.on('connection', socket => {
    /** A one-way hash of this browser's device id (Unstoppable's same-device check). The id itself is never kept. */
    const sentDevice = validDeviceId((socket.handshake.auth as { device?: unknown } | undefined)?.device);
    const devHash = sentDevice ? deviceHash(sentDevice) : undefined;
    let seat: SocketSeat | null = null;
    /** This socket's 2v1 seat, if it sits in a 2v1 room. */
    let teamSeat: { roomId: string; seat: 'A' | 'B' } | null = null;

    /** Which kind of room this socket joined last: chat goes there. */
    let lastMode: 'room' | 'team' = 'room';
    const leaveTeamSeat = () => {
      if (!teamSeat) return;
      const old = teamSeat;
      teamSeat = null;
      void socket.leave(teamChannel(old.roomId));
      void socket.leave(teamSeatChannel(old.roomId, old.seat));
      teamRooms.setConnected(old.roomId, old.seat, false);
      broadcastTeam(old.roomId);
    };
    const takeTeamSeat = (roomId: string, seatName: 'A' | 'B') => {
      leaveTeamSeat();
      lastMode = 'team';
      teamSeat = { roomId, seat: seatName };
      teamRooms.setConnected(roomId, seatName, true);
      void socket.join(teamChannel(roomId));
      void socket.join(teamSeatChannel(roomId, seatName));
      socket.emit('chat:history', teamRooms.chatHistory(roomId));
      broadcastTeam(roomId);
    };

    socket.on('team:create', (req, rawAck) => {
      const ack = safeAck<TeamRoomAck>(rawAck);
      const res = teamRooms.create(socket.data.player, { draft: req?.draft === true });
      ack(res);
      if (res.ok) takeTeamSeat(res.roomId, res.seat);
    });

    socket.on('team:join', (req, rawAck) => {
      const ack = safeAck<TeamRoomAck>(rawAck);
      const res = teamRooms.join(String(req?.roomId ?? ''), req?.token, socket.data.player);
      ack(res);
      if (res.ok) takeTeamSeat(res.roomId, res.seat);
    });

    socket.on('team:move', (req, rawAck) => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!teamSeat) return ack({ ok: false, reason: 'Join a 2v1 room first.' });
      if (!req || typeof req.from !== 'string' || typeof req.to !== 'string' || !SQUARE.test(req.from) || !SQUARE.test(req.to)) {
        return ack({ ok: false, reason: 'Bad move request.' });
      }
      const res = teamRooms.move(teamSeat.roomId, teamSeat.seat, req);
      ack(res);
      if (res.ok) broadcastTeam(teamSeat.roomId);
    });

    socket.on('team:resign', rawAck => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!teamSeat) return ack({ ok: false, reason: 'Join a 2v1 room first.' });
      const res = teamRooms.resign(teamSeat.roomId, teamSeat.seat);
      ack(res);
      if (res.ok) broadcastTeam(teamSeat.roomId);
    });

    // Dev only (devTools.ts): end this 2v1 game as a friends win or a bot win. Refused unless dev tools are on.
    socket.on('team:dev_end', (req, rawAck) => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!teamSeat) return ack({ ok: false, reason: 'Join a 2v1 room first.' });
      const res = teamRooms.devEnd(teamSeat.roomId, req?.outcome);
      ack(res);
      if (res.ok) broadcastTeam(teamSeat.roomId);
    });

    socket.on('team:draft_pick', (req, rawAck) => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!teamSeat) return ack({ ok: false, reason: 'Join a 2v1 room first.' });
      const res = teamRooms.draftPick(teamSeat.roomId, teamSeat.seat, req?.modifierId);
      ack(res);
      if (res.ok) broadcastTeam(teamSeat.roomId);
    });

    socket.on('team:draft_finish', rawAck => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!teamSeat) return ack({ ok: false, reason: 'Join a 2v1 room first.' });
      const res = teamRooms.draftFinish(teamSeat.roomId, teamSeat.seat);
      ack(res);
      if (res.ok) broadcastTeam(teamSeat.roomId);
    });
    /**
     * When the ranked queue seated this socket, or null. Backing out within ABORT_WINDOW_MS
     * of that, before anyone moves, calls the game off.
     */
    let queuedAt: number | null = null;

    const takeSeat = (roomId: string, color: Color, fromQueue = false) => {
      lastMode = 'room';
      seat = { roomId, color };
      rooms.setSeatDevice(roomId, color, devHash);
      queuedAt = fromQueue ? Date.now() : null;
      if (socket.data.player) presence?.seatChanged(socket.data.player.id, 1);
      void socket.join([roomId, seatRoom(roomId, color)]);
      socket.emit('chat:history', rooms.chatHistory(roomId));
      broadcast(roomId);
    };

    socket.on('room:create', (reqOrAck, rawAck) => {
      const legacy = typeof reqOrAck === 'function';
      const ack = safeAck<RoomAck>(legacy ? reqOrAck : rawAck);
      const req = legacy ? {} : (reqOrAck ?? {});
      if (seat) return ack({ ok: false, reason: 'Already in a room.' });
      leaveQueue(socket.id);
      const res = rooms.create(socket.data.player, {
        draft: req.draft === true,
        timeControl: parseTimeControl(req.timeControl),
      });
      ack(res);
      if (res.ok) takeSeat(res.roomId, res.color);
    });

    socket.on('match:find', (req, rawAck) => {
      const ack = safeAck<ActionAck>(rawAck);
      const player = socket.data.player;
      if (!player) return ack({ ok: false, reason: 'Sign in to play Ranked.' });
      if (conduct?.isRankedBanned(player.id)) return ack({ ok: false, reason: 'Your account is barred from Ranked for now. Casual games are still open.' });
      if (seat) return ack({ ok: false, reason: 'Already in a room.' });
      const timeControl = parseTimeControl(req?.timeControl);
      const draft = req?.draft === true;
      const key = `${timeControl}:${draft ? 'draft' : 'standard'}`;
      leaveQueue(socket.id);
      // One search and one timed game per account, so a second tab can't start a clock you can't watch.
      if ([...queue.values()].some(l => l.some(entry => entry.player.id === player.id))) {
        return ack({ ok: false, reason: 'You are already looking for a game in another tab.' });
      }
      if (rooms.inLiveTimedGame(player.id)) return ack({ ok: false, reason: 'Finish your timed game first.' });
      const line = queue.get(key) ?? [];
      const opponent = line.find(entry => entry.player.id !== player.id);
      if (!opponent) {
        queue.set(key, [...line, { socketId: socket.id, player, seat: res => { if (res.ok) takeSeat(res.roomId, res.color, true); socket.emit('match:found', res); } }]);
        return ack({ ok: true });
      }
      leaveQueue(opponent.socketId);
      ack({ ok: true });
      // Whoever waited longer plays White.
      const white = rooms.create(opponent.player, { draft, timeControl });
      const black = white.ok ? rooms.join(white.roomId, undefined, player) : white;
      if (!white.ok || !black.ok) {
        // Nobody is left waiting on a pairing that failed.
        if (white.ok) rooms.endRoom(white.roomId);
        const failed = { ok: false as const, reason: 'Could not start the game. Try again.' };
        opponent.seat(failed);
        return socket.emit('match:found', failed);
      }
      opponent.seat(white);
      takeSeat(black.roomId, black.color, true);
      socket.emit('match:found', black);
    });

    socket.on('match:cancel', rawAck => {
      const ack = safeAck<ActionAck>(rawAck);
      if (seat) {
        // The pairing already happened (match:found may still be on its way). Before anyone
        // has moved or picked, call the game off unrated rather than leave a clock running.
        // Only right after the pairing, so nobody can sit on a running clock and then back out.
        const { roomId, color } = seat;
        const fresh = queuedAt !== null && Date.now() - queuedAt <= ABORT_WINDOW_MS;
        if (!fresh || !rooms.abortUnstarted(roomId)) return ack({ ok: false, reason: 'Already matched.' });
        seat = null;
        queuedAt = null;
        if (socket.data.player) presence?.seatChanged(socket.data.player.id, -1);
        void socket.leave(roomId);
        void socket.leave(seatRoom(roomId, color));
        // The game was counted as started, so it is counted as ended too.
        if (usage && !countedEnd.has(roomId)) {
          countedEnd.add(roomId);
          usage.count('online_end');
        }
        // Everyone else in the room (the opponent, and any other tab of this player) still
        // holds a seat there: tell them, and a fresh connection lets them search again.
        io.to(roomId).emit('room:closed', 'A player left before the first move. The game was called off and not rated.');
        io.in(roomId).disconnectSockets(true);
        return ack({ ok: true });
      }
      leaveQueue(socket.id);
      ack({ ok: true });
    });

    socket.on('room:join', (req, rawAck) => {
      const ack = safeAck<RoomAck>(rawAck);
      if (seat) return ack({ ok: false, reason: 'Already in a room.' });
      leaveQueue(socket.id);
      const res = rooms.join(String(req?.roomId ?? ''), req?.token, socket.data.player);
      ack(res);
      if (res.ok) takeSeat(res.roomId, res.color);
    });

    socket.on('room:kind', (roomId, rawAck) => {
      const ack = safeAck<RoomKind>(rawAck);
      const code = String(roomId ?? '').trim().toUpperCase();
      ack(rooms.has(code) ? 'duel' : teamRooms.get(code) ? 'team' : null);
    });

    socket.on('room:list', (seats, rawAck) => {
      const ack = safeAck<GameSummary[]>(rawAck);
      ack(rooms.summaries(Array.isArray(seats) ? seats : [], socket.data.player));
    });

    socket.on('replay:get', (replayId, rawAck) => {
      const ack = safeAck<ReplayAck>(rawAck);
      // An online game's replay, else a game a player shared.
      const record = rooms.replay(replayId) ?? (typeof replayId === 'string' && /^[A-Za-z0-9_-]{8,40}$/.test(replayId) ? replaySharing.get(replayId) : null);
      ack(record ? { ok: true, record } : { ok: false, reason: 'That replay is gone or the link is wrong.' });
    });

    // A bot, local or Story game a player shares: kept so its link opens for anyone.
    socket.on('replay:share', (record, rawAck) => {
      const ack = safeAck<ShareReplayAck>(rawAck);
      ack(replaySharing.share(record, socketAddress(socket, Boolean(options.trustProxy))));
    });

    socket.on('game:move', (req, rawAck) => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!seat) return ack({ ok: false, reason: 'Join a room first.' });
      if (!req || typeof req.from !== 'string' || typeof req.to !== 'string') {
        return ack({ ok: false, reason: 'Bad move request.' });
      }
      const res = rooms.move(seat.roomId, seat.color, req);
      ack(res);
      if (res.ok) broadcast(seat.roomId);
    });

    socket.on('game:shoo_gerald', rawAck => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!seat) return ack({ ok: false, reason: 'Join a room first.' });
      const res = rooms.shooGerald(seat.roomId, seat.color);
      ack(res);
      if (res.ok) broadcast(seat.roomId);
    });

    socket.on('game:undo', rawAck => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!seat) return ack({ ok: false, reason: 'Join a room first.' });
      const res = rooms.undo(seat.roomId, seat.color);
      ack(res);
      if (res.ok) broadcast(seat.roomId);
    });

    socket.on('game:fake_dot', (req, rawAck) => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!seat) return ack({ ok: false, reason: 'Join a room first.' });
      const res = rooms.pickFakeDot(seat.roomId, seat.color, req);
      ack(res);
      if (res.ok) broadcast(seat.roomId);
    });

    socket.on('game:touch', (req, rawAck) => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!seat) return ack({ ok: false, reason: 'Join a room first.' });
      if (!req || typeof req.square !== 'string' || !/^[a-h][1-8]$/.test(req.square)) {
        return ack({ ok: false, reason: 'Bad touch request.' });
      }
      const { changed, ...res } = rooms.touchPiece(seat.roomId, seat.color, req.square as Square);
      ack(res);
      // Only a touch that counts changes the game, so only that one is sent out.
      if (changed) broadcast(seat.roomId);
    });

    socket.on('game:resign', rawAck => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!seat) return ack({ ok: false, reason: 'Join a room first.' });
      const res = rooms.resign(seat.roomId, seat.color);
      ack(res);
      if (res.ok) broadcast(seat.roomId);
    });

    socket.on('game:draw_offer', (req, rawAck) => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!seat) return ack({ ok: false, reason: 'Join a room first.' });
      const accept = typeof req?.accept === 'boolean' ? req.accept : undefined;
      const res = rooms.drawOffer(seat.roomId, seat.color, { accept });
      ack(res);
      if (res.ok) broadcast(seat.roomId);
    });

    socket.on('draft:pick', (req, rawAck) => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!seat) return ack({ ok: false, reason: 'Join a room first.' });
      const res = rooms.draftPick(seat.roomId, seat.color, req?.modifierId);
      ack(res);
      if (res.ok) broadcast(seat.roomId);
    });

    socket.on('draft:finish', rawAck => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!seat) return ack({ ok: false, reason: 'Join a room first.' });
      const res = rooms.draftFinish(seat.roomId, seat.color);
      ack(res);
      if (res.ok) broadcast(seat.roomId);
    });

    socket.on('quirk:choose', (req, rawAck) => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!seat) return ack({ ok: false, reason: 'Join a room first.' });
      const res = rooms.quirkChoose(seat.roomId, seat.color, req?.quirk, req?.value);
      ack(res);
      if (res.ok) broadcast(seat.roomId);
    });

    // The other seat held up the draft or a start choice too long: leave, unrated (rooms.leaveUnrated).
    socket.on('room:leave_unrated', rawAck => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!seat) return ack({ ok: false, reason: 'Join a room first.' });
      const { roomId, color } = seat;
      const res = rooms.leaveUnrated(roomId, color);
      if (!res.ok) return ack(res);
      seat = null;
      if (socket.data.player) presence?.seatChanged(socket.data.player.id, -1);
      void socket.leave(roomId);
      void socket.leave(seatRoom(roomId, color));
      if (usage && !countedEnd.has(roomId)) {
        countedEnd.add(roomId);
        usage.count('online_end');
      }
      ack({ ok: true });
      // The leaver's other tabs and the stalling player hear why the room closed.
      io.to(seatRoom(roomId, color)).emit('room:closed', 'You left while waiting. The game was ended and not rated.');
      io.to(seatRoom(roomId, color === 'white' ? 'black' : 'white')).emit('room:closed', 'Your opponent left after waiting 90 seconds for you. The game was ended and not rated.');
      io.in(roomId).disconnectSockets(true);
    });

    socket.on('draft:random', rawAck => {
      const ack = safeAck<ActionAck>(rawAck);
      if (!seat) return ack({ ok: false, reason: 'Join a room first.' });
      const res = rooms.draftRandom(seat.roomId, seat.color);
      ack(res);
      if (res.ok) broadcast(seat.roomId);
    });

    socket.on('team:skins', skins => {
      if (!teamSeat) return;
      if (teamRooms.setSkins(teamSeat.roomId, teamSeat.seat, skins)) broadcastTeam(teamSeat.roomId);
    });

    socket.on('room:upgraded', on => {
      if (!seat) return;
      if (rooms.setUpgraded(seat.roomId, seat.color, on)) broadcast(seat.roomId);
    });

    socket.on('room:avatar', parts => {
      if (!seat || socket.data.player) return;
      if (rooms.setGuestAvatar(seat.roomId, seat.color, parts)) broadcast(seat.roomId);
    });

    socket.on('room:skins', skins => {
      if (!seat) return;
      if (rooms.setSkins(seat.roomId, seat.color, skins)) broadcast(seat.roomId);
    });

    socket.on('chat:send', (req, rawAck) => {
      const ack = safeAck<ActionAck>(rawAck);
      if (muted(socket.data.player)) return ack({ ok: false, reason: 'A moderator muted your chat.' });
      // 2v1: one chat for the room, shared by both friends.
      if (teamSeat && lastMode === 'team') {
        const res = teamRooms.chat(teamSeat.roomId, teamSeat.seat, req?.text);
        if (!res.ok) return ack(res);
        ack({ ok: true });
        io.to(teamChannel(teamSeat.roomId)).emit('chat:message', res.message);
        return;
      }
      if (!seat) return ack({ ok: false, reason: 'Join a room first.' });
      const res = rooms.chat(seat.roomId, seat.color, req?.text);
      if (!res.ok) return ack(res);
      ack({ ok: true });
      io.to(seat.roomId).emit('chat:message', res.message);
    });

    socket.on('disconnect', () => {
      leaveQueue(socket.id);
      leaveTeamSeat();
      if (!seat) return;
      if (socket.data.player) presence?.seatChanged(socket.data.player.id, -1);
      rooms.setConnected(seat.roomId, seat.color, false);
      broadcast(seat.roomId);
      rooms.closeIfEmpty(seat.roomId);
    });
  });

  return { app, io, rooms, teamRooms, accountResets };
}
