import { COLLECTION, emptyProgression, ownedItems, visibleAchievements, type AchievementDefinition } from './gameCoreLite';
import { readProgression, storyClearItems } from './progression';

export type { AchievementDefinition };
export type MatchMode = 'story' | 'quick' | 'online';

/**
 * The match mode a bot game from the Play card records. Every bot game
 * (New Run draft, quick or practice) is 'quick'. Only a real Story run
 * records 'story', so Tower Walker counts Story matches only (#298).
 */
export function botMatchMode(): MatchMode {
  return 'quick';
}

/**
 * A saved bot game's mode when it is resumed. Games saved before #298 may say
 * 'story'; until Story runs ship, they finish as bot games like any other.
 */
export function resumedBotMatchMode(saved: MatchMode): MatchMode {
  return saved === 'online' ? saved : botMatchMode();
}

/** The profile's match history split for display: every offline game, or every online game. */
export function historyGroup<T extends { mode: MatchMode }>(history: readonly T[], group: 'offline' | 'online'): T[] {
  return history.filter(match => (group === 'online' ? match.mode === 'online' : match.mode !== 'online'));
}
export type MatchResult = 'win' | 'loss' | 'draw';
export type MatchOutcome = 'checkmate' | 'draw' | 'abandoned' | 'timeout' | 'resigned';

export interface ModeStats {
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface MatchRecord {
  id: string;
  playedAt: string;
  mode: MatchMode;
  opponentName: string;
  opponentType: 'bot' | 'player';
  result: MatchResult;
  outcome: MatchOutcome;
  moveCount: number;
  draftedModifierIds: string[];
}

export interface LocalProfileStats {
  modes: Record<MatchMode, ModeStats>;
}

export interface LocalProfile {
  displayName: string;
  motto: string;
  region: string;
  country: string;
  selectedTitleId: string;
  elo: number;
  createdAt: string;
  updatedAt: string;
  stats: LocalProfileStats;
  matchHistory: MatchRecord[];
  unlockedAchievements: Record<string, string>;
}

export interface TitleDefinition {
  id: string;
  name: string;
  unlockText: string;
  unlock:
    | { type: 'starter' }
    | { type: 'level'; level: number }
    | { type: 'elo'; elo: number }
    | { type: 'achievement'; achievementId: string }
    /** A collection title item (`title:...`), owned when found or earned. `achievementId` also unlocks it. */
    | { type: 'item'; itemId: string; achievementId?: string };
}

interface ProfileInput {
  displayName: string;
  motto: string;
  region: string;
  country: string;
  selectedTitleId: string;
}

interface MatchCompletionInput {
  matchId: string;
  playedAt: string;
  mode: MatchMode;
  opponentName: string;
  opponentType: 'bot' | 'player';
  result: MatchResult;
  outcome: MatchOutcome;
  moveCount: number;
  draftedModifierIds: string[];
}

const KEY = 'pg2-profile';
const STARTING_ELO = 1200;

/** The achievements a player can see. Names and rules live in game-core's achievements folder (#275). */
export const ACHIEVEMENTS: AchievementDefinition[] = visibleAchievements();

const hasAchievement = (id: string): boolean => ACHIEVEMENTS.some(def => def.id === id);

export const TITLE_DEFINITIONS: TitleDefinition[] = [
  { id: 'title_street_pigeon', name: 'Street Pigeon', unlockText: 'Starter title', unlock: { type: 'starter' } },
  { id: 'title_rookery_scout', name: 'Rookery Scout', unlockText: 'Starter title', unlock: { type: 'starter' } },
  { id: 'title_bread_bandit', name: 'Bread Bandit', unlockText: 'Starter title', unlock: { type: 'starter' } },
  { id: 'title_park_regular', name: 'Park Regular', unlockText: 'Starter title', unlock: { type: 'starter' } },
  { id: 'title_rooftop_rival', name: 'Rooftop Rival', unlockText: 'Reach level 4', unlock: { type: 'level', level: 4 } },
  { id: 'title_clocktower_keeper', name: 'Clocktower Keeper', unlockText: 'Reach level 7', unlock: { type: 'level', level: 7 } },
  { id: 'title_skyline_tactician', name: 'Skyline Tactician', unlockText: 'Reach level 10', unlock: { type: 'level', level: 10 } },
  { id: 'title_ladder_climber', name: 'Ladder Climber', unlockText: 'Reach 1400 Elo', unlock: { type: 'elo', elo: 1400 } },
  { id: 'title_city_master', name: 'City Master', unlockText: 'Reach 1600 Elo', unlock: { type: 'elo', elo: 1600 } },
  { id: 'title_crumb_conqueror', name: 'Crumb Conqueror', unlockText: 'Unlock First Crumb', unlock: { type: 'achievement', achievementId: 'ach_first_win' } },
  { id: 'title_chaos_curator', name: 'Chaos Curator', unlockText: 'Unlock Chaos Courier', unlock: { type: 'achievement', achievementId: 'ach_modifier_drafter' } },
  { id: 'title_seasoned_forager', name: 'Seasoned Forager', unlockText: 'Unlock Seasoned Forager', unlock: { type: 'achievement', achievementId: 'ach_ten_games' } },
  // Collection titles (collection.json, kind "title"): Story clears, achievement rewards and the rest.
  ...COLLECTION.filter(item => item.kind === 'title' && !item.planned).map((item): TitleDefinition => {
    const tower = item.source.type === 'story' ? /^tower(\d)_clear$/.exec(item.source.ref ?? '')?.[1] : undefined;
    return {
      id: item.id,
      name: item.name,
      unlockText: item.source.hint,
      // A Tower's boss achievement also gives its title, for a device without the Story save.
      unlock: { type: 'item', itemId: item.id, ...(tower && hasAchievement(`ach_tower_${tower}`) ? { achievementId: `ach_tower_${tower}` } : {}) },
    };
  }),
];

/** Title ids from before the collection titles (#483), and the collection title each became. */
const RENAMED_TITLES: Readonly<Record<string, string>> = {
  title_on_schedule: 'title:on_schedule',
  title_green_fingers: 'title:green_fingers',
  title_plenipotentiary: 'title:plenipotentiary',
  title_world_champion: 'title:world_champion',
};

/**
 * Item ids this browser's player owns, for collection titles: found items,
 * achievement rewards and Tower clear items (like Settings > Looks).
 */
export function ownedTitleItems(profile: Pick<LocalProfile, 'unlockedAchievements'>): ReadonlySet<string> {
  const save = readProgression()?.save ?? emptyProgression();
  return new Set([...Object.keys(ownedItems(save, profile.unlockedAchievements)), ...storyClearItems()]);
}

function buildEmptyModeStats(): ModeStats {
  return { gamesPlayed: 0, wins: 0, losses: 0, draws: 0 };
}

function buildDefaultProfileStats(): LocalProfileStats {
  return {
    modes: {
      story: buildEmptyModeStats(),
      quick: buildEmptyModeStats(),
      online: buildEmptyModeStats(),
    },
  };
}

function normalizeMatchHistory(records: unknown): MatchRecord[] {
  if (!Array.isArray(records)) return [];
  return records
    .filter((record): record is MatchRecord => {
      return (
        typeof record === 'object' &&
        record !== null &&
        typeof (record as MatchRecord).id === 'string' &&
        typeof (record as MatchRecord).mode === 'string'
      );
    })
    .map(record => ({
      ...record,
      draftedModifierIds: Array.isArray(record.draftedModifierIds) ? record.draftedModifierIds : [],
    }));
}

function normalizeModeStats(value: unknown): Record<MatchMode, ModeStats> {
  const source = typeof value === 'object' && value !== null ? value as Partial<Record<MatchMode, Partial<ModeStats>>> : {};
  return {
    story: {
      gamesPlayed: source.story?.gamesPlayed ?? 0,
      wins: source.story?.wins ?? 0,
      losses: source.story?.losses ?? 0,
      draws: source.story?.draws ?? 0,
    },
    quick: {
      gamesPlayed: source.quick?.gamesPlayed ?? 0,
      wins: source.quick?.wins ?? 0,
      losses: source.quick?.losses ?? 0,
      draws: source.quick?.draws ?? 0,
    },
    online: {
      gamesPlayed: source.online?.gamesPlayed ?? 0,
      wins: source.online?.wins ?? 0,
      losses: source.online?.losses ?? 0,
      draws: source.online?.draws ?? 0,
    },
  };
}

function persistProfile(profile: LocalProfile): LocalProfile {
  localStorage.setItem(KEY, JSON.stringify(profile));
  return profile;
}

function normalizeProfile(parsed: Partial<LocalProfile>): LocalProfile | null {
  if (typeof parsed.displayName !== 'string') return null;

  const createdAt = typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString();
  const matchHistory = normalizeMatchHistory(parsed.matchHistory);
  const profile: LocalProfile = {
    displayName: parsed.displayName.trim(),
    motto: typeof parsed.motto === 'string' ? parsed.motto.trim() : '',
    region: typeof parsed.region === 'string' ? parsed.region : 'North America',
    country: typeof parsed.country === 'string' ? parsed.country : '',
    selectedTitleId: typeof parsed.selectedTitleId === 'string' ? RENAMED_TITLES[parsed.selectedTitleId] ?? parsed.selectedTitleId : 'title_street_pigeon',
    elo: typeof parsed.elo === 'number' ? parsed.elo : STARTING_ELO,
    createdAt,
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    stats: {
      modes: normalizeModeStats(parsed.stats && typeof parsed.stats === 'object' ? parsed.stats.modes : undefined),
    },
    matchHistory,
    unlockedAchievements:
      parsed.unlockedAchievements && typeof parsed.unlockedAchievements === 'object'
        ? parsed.unlockedAchievements
        : {},
  };

  profile.selectedTitleId = keptTitleId(profile);

  return profile;
}

export function loadProfile(): LocalProfile | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalProfile> & { avatarDataUrl?: unknown };
    const normalized = normalizeProfile(parsed);
    if (!normalized) return null;
    // Uploaded photo avatars are gone (the pigeon is the only avatar): an old save drops its photo here.
    if ('avatarDataUrl' in parsed) {
      try {
        persistProfile(normalized);
      } catch {
        // Storage full or blocked: the photo is still left out of this copy.
      }
    }
    return normalized;
  } catch {
    return null;
  }
}

/** Takes a profile saved on the player's account and makes it this browser's profile. */
export function adoptProfile(raw: unknown): LocalProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const normalized = normalizeProfile(raw as Partial<LocalProfile>);
  return normalized ? persistProfile(normalized) : null;
}

const GUEST_ADJECTIVES = [
  'Sly', 'Brave', 'Dusty', 'Grumpy', 'Swift', 'Sneaky', 'Lucky', 'Rooftop', 'Midnight', 'Crafty',
  'Bold', 'Plucky', 'Feral', 'Dapper', 'Rusty', 'Velvet', 'Stormy', 'Quiet', 'Royal', 'Puffy',
];
const GUEST_NOUNS = [
  'Pigeon', 'Beak', 'Feather', 'Crumb', 'Rook', 'Knight', 'Bishop', 'Pawn', 'Coo', 'Flock',
  'Wing', 'Roost', 'Baguette', 'Gambit', 'Perch', 'Squab',
];

function pick<T>(items: T[], random: () => number): T {
  return items[Math.floor(random() * items.length)];
}

/** A throwaway name like "SneakyBeak4821", so a new player can start without a form. */
export function randomGuestName(random: () => number = Math.random): string {
  const digits = String(Math.floor(random() * 9000) + 1000);
  return `${pick(GUEST_ADJECTIVES, random)}${pick(GUEST_NOUNS, random)}${digits}`;
}

/** A name the game picked (a guest name, or the old "Player" default), not one the player chose. */
export function isGeneratedName(name: string): boolean {
  if (name === 'Player') return true;
  const match = name.match(/^([A-Z][a-z]+)([A-Z][a-z]+)(\d{4})$/);
  return Boolean(match && GUEST_ADJECTIVES.includes(match[1]) && GUEST_NOUNS.includes(match[2]));
}

/** Written by "Reset my account" (accountReset.ts): the name, region and ELO the fresh profile keeps. */
const RESET_SEED_KEY = 'pg2-profile-reset';

function takeResetSeed(): { displayName?: string; region?: string; elo?: number } | null {
  try {
    const raw = localStorage.getItem(RESET_SEED_KEY);
    if (!raw) return null;
    localStorage.removeItem(RESET_SEED_KEY);
    const seed = JSON.parse(raw) as { displayName?: unknown; region?: unknown; elo?: unknown };
    return {
      ...(typeof seed.displayName === 'string' && seed.displayName.trim() ? { displayName: seed.displayName } : {}),
      ...(typeof seed.region === 'string' ? { region: seed.region } : {}),
      ...(typeof seed.elo === 'number' && Number.isFinite(seed.elo) ? { elo: seed.elo } : {}),
    };
  } catch {
    return null;
  }
}

/** This browser's profile, made on the spot with a random name the first time. */
export function ensureProfile(): LocalProfile {
  const existing = loadProfile();
  if (existing) return existing;
  const seed = takeResetSeed();
  const guest = createProfile({ displayName: seed?.displayName ?? randomGuestName(), region: seed?.region });
  // A reset never touches ELO.
  if (seed?.elo !== undefined) guest.elo = seed.elo;
  try {
    return persistProfile(guest);
  } catch {
    // Storage blocked: the profile lasts until the tab closes.
    return guest;
  }
}

export function createProfile(input?: Partial<ProfileInput>): LocalProfile {
  const now = new Date().toISOString();
  return {
    displayName: input?.displayName?.trim() || 'Player',
    motto: input?.motto?.trim() || '',
    region: input?.region || 'North America',
    country: input?.country || '',
    selectedTitleId: input?.selectedTitleId || 'title_street_pigeon',
    elo: STARTING_ELO,
    createdAt: now,
    updatedAt: now,
    stats: buildDefaultProfileStats(),
    matchHistory: [],
    unlockedAchievements: {},
  };
}

export function saveProfile(input: ProfileInput): LocalProfile {
  const existing = loadProfile();
  const next = createProfile({
    displayName: input.displayName,
    motto: input.motto,
    region: input.region,
    country: input.country,
    selectedTitleId: input.selectedTitleId,
  });

  const merged: LocalProfile = {
    ...next,
    createdAt: existing?.createdAt ?? next.createdAt,
    updatedAt: new Date().toISOString(),
    elo: existing?.elo ?? next.elo,
    stats: existing?.stats ?? next.stats,
    matchHistory: existing?.matchHistory ?? next.matchHistory,
    unlockedAchievements: existing?.unlockedAchievements ?? next.unlockedAchievements,
  };

  return persistProfile(merged);
}

export function updateProfile(current: LocalProfile, patch: Partial<ProfileInput>): LocalProfile {
  const candidate: LocalProfile = {
    ...current,
    displayName: patch.displayName?.trim() ?? current.displayName,
    motto: patch.motto?.trim() ?? current.motto,
    region: patch.region ?? current.region,
    country: patch.country ?? current.country,
    selectedTitleId: patch.selectedTitleId ?? current.selectedTitleId,
    updatedAt: new Date().toISOString(),
  };

  candidate.selectedTitleId = keptTitleId(candidate);

  return persistProfile(candidate);
}

/** Takes the rating the server keeps for this account. The client never works ELO out itself. */
export function setProfileElo(current: LocalProfile, elo: number): LocalProfile {
  if (current.elo === elo) return current;
  return persistProfile({ ...current, elo, updatedAt: new Date().toISOString() });
}

export function recordProfileMatchStart(current: LocalProfile, mode: MatchMode): LocalProfile {
  const next: LocalProfile = {
    ...current,
    updatedAt: new Date().toISOString(),
    stats: {
      modes: {
        ...current.stats.modes,
        [mode]: {
          ...current.stats.modes[mode],
          gamesPlayed: current.stats.modes[mode].gamesPlayed + 1,
        },
      },
    },
  };

  return persistProfile(next);
}

/** The result of an online match as the profile keeps it. */
export interface OnlineMatchResult {
  /** Room code plus game id: unique per game, even when a code is reused. */
  matchId: string;
  opponentName: string;
  result: MatchResult;
  outcome: MatchOutcome;
  moveCount: number;
  draftedModifierIds: string[];
}

/**
 * Counts a finished online game on the profile: its stats, history and the
 * modifiers it drafted (so "most played" includes online games). Online games
 * have no start step, so this counts the game as played too. A game already in
 * the history is not counted again.
 */
export function recordProfileOnlineMatch(current: LocalProfile, game: OnlineMatchResult): LocalProfile {
  if (current.matchHistory.some(match => match.id === game.matchId)) return current;
  const started = recordProfileMatchStart(current, 'online');
  return recordProfileMatchCompletion(started, {
    ...game,
    playedAt: new Date().toISOString(),
    mode: 'online',
    opponentType: 'player',
  });
}

export function recordProfileMatchCompletion(
  current: LocalProfile,
  input: MatchCompletionInput,
): LocalProfile {
  const modeStats = current.stats.modes[input.mode];
  const updatedModeStats: ModeStats = {
    ...modeStats,
    wins: modeStats.wins + (input.result === 'win' ? 1 : 0),
    losses: modeStats.losses + (input.result === 'loss' ? 1 : 0),
    draws: modeStats.draws + (input.result === 'draw' ? 1 : 0),
  };

  const next: LocalProfile = {
    ...current,
    updatedAt: new Date().toISOString(),
    stats: {
      modes: {
        ...current.stats.modes,
        [input.mode]: updatedModeStats,
      },
    },
    matchHistory: [
      {
        id: input.matchId,
        playedAt: input.playedAt,
        mode: input.mode,
        opponentName: input.opponentName,
        opponentType: input.opponentType,
        result: input.result,
        outcome: input.outcome,
        moveCount: input.moveCount,
        draftedModifierIds: input.draftedModifierIds,
      },
      ...current.matchHistory,
    ].slice(0, 100),
  };

  return persistProfile(next);
}

function getTotalWins(profile: LocalProfile): number {
  return profile.stats.modes.story.wins + profile.stats.modes.quick.wins + profile.stats.modes.online.wins;
}

function getTotalGames(profile: LocalProfile): number {
  return profile.stats.modes.story.gamesPlayed +
    profile.stats.modes.quick.gamesPlayed +
    profile.stats.modes.online.gamesPlayed;
}

export function getDaysOnPigeonChess(profile: LocalProfile): number {
  const createdAt = new Date(profile.createdAt).getTime();
  const now = Date.now();
  const elapsed = Math.max(0, now - createdAt);
  return Math.max(1, Math.floor(elapsed / 86400000) + 1);
}

/** XP each player level takes. */
export const PROFILE_LEVEL_XP = 220;

/** The player's level XP: games, wins and achievements. */
export function getProfileXp(profile: LocalProfile): number {
  const totalGames = getTotalGames(profile);
  const totalWins = getTotalWins(profile);
  const achievementCount = Object.keys(profile.unlockedAchievements).length;
  return totalGames * 80 + totalWins * 140 + achievementCount * 60;
}

export function getProfileLevel(profile: LocalProfile): number {
  return Math.max(1, Math.floor(getProfileXp(profile) / PROFILE_LEVEL_XP) + 1);
}

/**
 * The line under "Level N!" on the result card: the title this level opened, else the next level
 * title, else the XP to the next level. Titles are the only level rewards (TITLE_DEFINITIONS).
 * `from` is the level before the match.
 */
export function levelUpNote(level: number, xp: number, from: number = level - 1): string {
  const levelTitles = TITLE_DEFINITIONS.flatMap(title => (title.unlock.type === 'level' ? [{ name: title.name, level: title.unlock.level }] : []));
  // One match can raise more than one level (a win and its achievements): any title passed counts, the highest named.
  const opened = levelTitles.filter(title => title.level > from && title.level <= level).sort((a, b) => b.level - a.level)[0];
  if (opened) return `New title: ${opened.name}`;
  const next = levelTitles.filter(title => title.level > level).sort((a, b) => a.level - b.level)[0];
  if (next) return `${next.name} title at Level ${next.level}`;
  const into = Math.max(0, xp - (level - 1) * PROFILE_LEVEL_XP);
  return `${Math.min(into, PROFILE_LEVEL_XP)} / ${PROFILE_LEVEL_XP} XP to Level ${level + 1}`;
}

export function getTotalModeStats(profile: LocalProfile): ModeStats {
  return {
    gamesPlayed: getTotalGames(profile),
    wins: getTotalWins(profile),
    losses:
      profile.stats.modes.story.losses +
      profile.stats.modes.quick.losses +
      profile.stats.modes.online.losses,
    draws:
      profile.stats.modes.story.draws +
      profile.stats.modes.quick.draws +
      profile.stats.modes.online.draws,
  };
}

export function getFavoriteModifiers(profile: LocalProfile, scope: 'all' | 'recent'): string[] {
  const counts = new Map<string, number>();
  const source =
    scope === 'recent'
      ? profile.matchHistory.slice(0, 10)
      : profile.matchHistory;

  for (const record of source) {
    for (const modifierId of record.draftedModifierIds) {
      counts.set(modifierId, (counts.get(modifierId) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0]);
    })
    .slice(0, 3)
    .map(entry => entry[0]);
}

/**
 * Games that ended: wins, losses and draws. `gamesPlayed` goes up when a match starts, so a
 * match left unfinished counts there but not here. Stat cards show this number (#1059).
 */
export function finishedGames(stats: ModeStats): number {
  return stats.wins + stats.losses + stats.draws;
}

/** Matches that ended, over every mode. */
export function getFinishedTotal(profile: LocalProfile): number {
  const { story, quick, online } = profile.stats.modes;
  return finishedGames(story) + finishedGames(quick) + finishedGames(online);
}

/**
 * Counts the achievement system reads from this profile's stats, so the first
 * 8 achievements keep the progress players had before #275.
 */
export function achievementStatsFromProfile(profile: LocalProfile): Record<string, number> {
  // Finished games only: gamesPlayed goes up when a match starts, so First
  // Flight and the other game counts would unlock before the first match ends.
  const { story, quick, online } = profile.stats.modes;
  const games = finishedGames(story) + finishedGames(quick) + finishedGames(online);
  const wins = getTotalWins(profile);
  return {
    ach_first_flight: games,
    ach_ten_games: games,
    ach_first_win: wins,
    ach_three_wins: wins,
    ach_story_runner: finishedGames(story),
    ach_quick_draw: finishedGames(quick),
    ach_modifier_drafter: profile.matchHistory.filter(match => match.draftedModifierIds.length > 0).length,
    daysOn: getDaysOnPigeonChess(profile),
  };
}

/** Copies the unlocked achievements onto the profile, which titles and level read. */
export function setProfileAchievements(current: LocalProfile, unlocked: Record<string, string>): LocalProfile {
  const same =
    Object.keys(unlocked).length === Object.keys(current.unlockedAchievements).length &&
    Object.entries(unlocked).every(([id, at]) => current.unlockedAchievements[id] === at);
  if (same) return current;
  return persistProfile({ ...current, unlockedAchievements: { ...unlocked }, updatedAt: new Date().toISOString() });
}

/**
 * Titles the profile has. `owned` is the item ids its player owns (collection
 * titles); it defaults to this browser's, so pass an empty set for someone else's profile.
 */
export function getUnlockedTitles(profile: LocalProfile, owned: ReadonlySet<string> = ownedTitleItems(profile)): TitleDefinition[] {
  const level = getProfileLevel(profile);
  return TITLE_DEFINITIONS.filter(title => {
    if (title.unlock.type === 'starter') return true;
    if (title.unlock.type === 'level') return level >= title.unlock.level;
    if (title.unlock.type === 'elo') return profile.elo >= title.unlock.elo;
    if (title.unlock.type === 'item') return owned.has(title.unlock.itemId) || Boolean(title.unlock.achievementId && profile.unlockedAchievements[title.unlock.achievementId]);
    return Boolean(profile.unlockedAchievements[title.unlock.achievementId]);
  });
}

/**
 * The title a profile keeps: its choice when unlocked, else the first unlocked one.
 * A collection title is kept even when this browser cannot see it yet (signing in on
 * a new device loads the account's items later), so the choice is never reset and uploaded.
 */
function keptTitleId(profile: LocalProfile): string {
  if (TITLE_DEFINITIONS.some(title => title.id === profile.selectedTitleId && title.unlock.type === 'item')) return profile.selectedTitleId;
  const unlocked = getUnlockedTitles(profile).map(title => title.id);
  return unlocked.includes(profile.selectedTitleId) ? profile.selectedTitleId : unlocked[0] ?? 'title_street_pigeon';
}

export function getLockedTitles(profile: LocalProfile, owned: ReadonlySet<string> = ownedTitleItems(profile)): TitleDefinition[] {
  const unlockedIds = new Set(getUnlockedTitles(profile, owned).map(title => title.id));
  return TITLE_DEFINITIONS.filter(title => !unlockedIds.has(title.id));
}

export function getSelectedTitle(profile: LocalProfile): TitleDefinition {
  return (
    TITLE_DEFINITIONS.find(title => title.id === (RENAMED_TITLES[profile.selectedTitleId] ?? profile.selectedTitleId)) ??
    TITLE_DEFINITIONS[0]
  );
}

export function getAchievementCompletion(profile: LocalProfile): {
  unlocked: AchievementDefinition[];
  locked: AchievementDefinition[];
} {
  const unlocked = ACHIEVEMENTS.filter(item => profile.unlockedAchievements[item.id]);
  const locked = ACHIEVEMENTS.filter(item => !profile.unlockedAchievements[item.id]);
  return { unlocked, locked };
}

export function getWinRate(stats: ModeStats): number {
  // Out of finished games, so a match left unfinished never lowers the rate (#1059).
  const finished = finishedGames(stats);
  if (finished === 0) return 0;
  return Math.round((stats.wins / finished) * 100);
}

/** Viktor's rank in Story matches: "Grandmaster" until the Flock is beaten, then "World Champion" (tower-5.md section 11). */
export function viktorRank(profile: Pick<LocalProfile, 'unlockedAchievements'> | null | undefined, owned?: ReadonlySet<string>): string {
  if (!profile) return 'Grandmaster';
  if (profile.unlockedAchievements?.ach_tower_5) return 'World Champion';
  return (owned ?? ownedTitleItems(profile)).has('title:world_champion') ? 'World Champion' : 'Grandmaster';
}

/** Whether the player has finished at least one match. Until then the park keeps first-visit things
    simple: no Modifier of the Week ribbon (first-time audit). */
export function hasFinishedAMatch(profile: Pick<LocalProfile, 'stats' | 'matchHistory'> | null | undefined): boolean {
  if (!profile) return false;
  if (profile.matchHistory.length > 0) return true;
  return Object.values(profile.stats.modes).some(mode => mode.wins + mode.losses + mode.draws > 0);
}
