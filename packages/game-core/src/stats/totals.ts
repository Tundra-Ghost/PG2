import type { PieceType } from '../engine/types';
import { ALL_MODIFIERS } from '../modifiers/data';
import { countsForRecords, STORY_BOSSES, type GameStatLine, type StatKind, type StoryBoss } from './line';

/**
 * A player's running totals and personal records (docs/stats/catalog.md).
 * Built by folding their game lines in finish order, so the server keeps one
 * small row per player and never scans games to show the Stats screen.
 */

export interface WLD {
  games: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface RecordEntry {
  value: number;
  at: number;
  gameKey: string;
}

export type PersonalRecordKey =
  | 'fastestWinMoves'
  | 'fastestWinMs'
  | 'longestGame'
  | 'longestGameMs'
  | 'longestRanked'
  | 'shortestRanked'
  | 'biggestComeback'
  | 'biggestSwing'
  | 'mostCaptures'
  | 'mostChecks'
  | 'mostPromotions'
  | 'mostEvents'
  | 'longestWinStreak'
  | 'longestRankedWinStreak'
  | 'peakElo'
  | 'bestWin'
  | 'biggestEloGain'
  | 'fastestBossWin'
  | 'mostGamesInADay';

/** Lower is better for these. Everything else: higher is better. */
export const LOWER_IS_BETTER: ReadonlySet<PersonalRecordKey> = new Set(['fastestWinMoves', 'fastestWinMs', 'shortestRanked', 'fastestBossWin']);

export const PERSONAL_RECORD_KEYS: readonly PersonalRecordKey[] = [
  'fastestWinMoves', 'fastestWinMs', 'longestGame', 'longestGameMs', 'longestRanked', 'shortestRanked', 'biggestComeback',
  'biggestSwing', 'mostCaptures', 'mostChecks', 'mostPromotions', 'mostEvents', 'longestWinStreak', 'longestRankedWinStreak',
  'peakElo', 'bestWin', 'biggestEloGain', 'fastestBossWin', 'mostGamesInADay',
];

/**
 * "First player to do X" moments (docs/stats/catalog.md, Firsts). Each player's
 * totals keep when they first did each one; the server keeps the earliest player.
 * Only games the server judged count (online 1v1 against an account, and checked Story matches).
 */
export const FIRST_KEYS = [
  'first-ranked-win',
  'elo-1500',
  'elo-1800',
  'elo-2000',
  'elo-2200',
  ...STORY_BOSSES.map(boss => `boss-${boss}` as const),
  'all-towers',
  'all-cards-drafted',
  'all-cards-won',
  'games-100',
  'games-1000',
  'win-streak-10',
  'lone-king-win',
  'pawn-mate',
  'castle-mate',
] as const;
export type FirstKey = (typeof FIRST_KEYS)[number];
const ELO_MILESTONES = [1500, 1800, 2000, 2200] as const;
const CARD_COUNT = ALL_MODIFIERS.length;

/** A win after being this far behind is a comeback. */
export const COMEBACK_DEFICIT = 5;
/** Wins in this many own moves or fewer. */
export const MINIATURE_MOVES = 25;
/** Games this long or longer. */
export const MARATHON_PLIES = 100;
/** Ranked wins against someone this much higher. */
export const UPSET_GAP = 200;
/** Maps keyed by free text (openings) keep this many entries. */
const MAX_KEYS = 60;

export interface PlayerTotals {
  v: 1;
  all: WLD;
  byKind: Partial<Record<StatKind, WLD>>;
  byColor: { white: WLD; black: WLD };
  byTime: Record<string, WLD>;
  byBot: Record<string, WLD>;
  /** "win:checkmate", "loss:timeout", "draw:stalemate", ... */
  endings: Record<string, number>;
  abandonedByMe: number;
  /** Games built from the board: the base for capture and check averages. */
  detailGames: number;
  captured: Partial<Record<PieceType, number>>;
  lost: Partial<Record<PieceType, number>>;
  capturedBy: Partial<Record<PieceType, number>>;
  materialWon: number;
  materialLost: number;
  checksGiven: number;
  checksReceived: number;
  mates: number;
  /** Piece type, or "castle", "enPassant", "promotion", "ability". */
  mateBy: Record<string, number>;
  castles: { kingside: number; queenside: number };
  noCastleGames: number;
  promotions: Partial<Record<PieceType, number>>;
  underpromotions: number;
  enPassant: number;
  abilityMoves: number;
  abilityCaptures: number;
  extraTurns: number;
  myMoves: number;
  plies: number;
  timeMs: number;
  timedGames: number;
  think: { totalMs: number; count: number; fastestMs: number | null; slowestMs: number | null };
  miniatures: number;
  marathons: number;
  noCaptureGames: number;
  loneKingWins: number;
  comebacks: number;
  thrown: number;
  maxDeficit: number;
  maxLead: number;
  firstMoves: Record<string, WLD>;
  replies: Record<string, WLD>;
  openings: Record<string, number>;
  cards: Record<string, { games: number; wins: number }>;
  cardEvents: Record<string, number>;
  events: number;
  draftedGames: number;
  draftCost: number;
  curses: number;
  randomDrafts: number;
  noCardGames: number;
  fogGames: number;
  distance: number;
  firstCaptureMoves: { total: number; games: number };
  streak: {
    win: number;
    rankedWin: number;
    unbeaten: number;
    unbeatenBest: number;
    losing: number;
    losingBest: number;
  };
  days: { last: string | null; count: number; run: number; bestRun: number; today: number };
  hours: number[];
  weekdays: number[];
  elo: { low: number | null; ranked: number; upsets: number };
  /** Internal only: opponent account id -> games. Never sent as is. */
  opponents: Record<string, number>;
  guestGames: number;
  friendChallenges: number;
  story: {
    matches: number;
    wins: number;
    bosses: Partial<Record<StoryBoss, { won: number; lost: number }>>;
    flockSittingBest: number;
    scriptsBroken: number;
    hedges: number;
    trampled: number;
    treatiesLaid: number;
    treatiesAccepted: number;
  };
  coachGraduations: number;
  team: { games: number; wins: number; revives: number };
  firstAt: number | null;
  lastAt: number | null;
  records: Partial<Record<PersonalRecordKey, RecordEntry>>;
  /** Server-judged games (online 1v1 against an account, not expired, and checked Story matches). */
  trusted: { games: number; drafted: string[]; wonWith: string[]; winStreak: number };
  /** When this player first did each First. */
  milestones: Partial<Record<FirstKey, number>>;
}

const wld = (): WLD => ({ games: 0, wins: 0, losses: 0, draws: 0 });

export function emptyTotals(): PlayerTotals {
  return {
    v: 1,
    all: wld(),
    byKind: {},
    byColor: { white: wld(), black: wld() },
    byTime: {},
    byBot: {},
    endings: {},
    abandonedByMe: 0,
    detailGames: 0,
    captured: {},
    lost: {},
    capturedBy: {},
    materialWon: 0,
    materialLost: 0,
    checksGiven: 0,
    checksReceived: 0,
    mates: 0,
    mateBy: {},
    castles: { kingside: 0, queenside: 0 },
    noCastleGames: 0,
    promotions: {},
    underpromotions: 0,
    enPassant: 0,
    abilityMoves: 0,
    abilityCaptures: 0,
    extraTurns: 0,
    myMoves: 0,
    plies: 0,
    timeMs: 0,
    timedGames: 0,
    think: { totalMs: 0, count: 0, fastestMs: null, slowestMs: null },
    miniatures: 0,
    marathons: 0,
    noCaptureGames: 0,
    loneKingWins: 0,
    comebacks: 0,
    thrown: 0,
    maxDeficit: 0,
    maxLead: 0,
    firstMoves: {},
    replies: {},
    openings: {},
    cards: {},
    cardEvents: {},
    events: 0,
    draftedGames: 0,
    draftCost: 0,
    curses: 0,
    randomDrafts: 0,
    noCardGames: 0,
    fogGames: 0,
    distance: 0,
    firstCaptureMoves: { total: 0, games: 0 },
    streak: { win: 0, rankedWin: 0, unbeaten: 0, unbeatenBest: 0, losing: 0, losingBest: 0 },
    days: { last: null, count: 0, run: 0, bestRun: 0, today: 0 },
    hours: Array(24).fill(0),
    weekdays: Array(7).fill(0),
    elo: { low: null, ranked: 0, upsets: 0 },
    opponents: {},
    guestGames: 0,
    friendChallenges: 0,
    story: { matches: 0, wins: 0, bosses: {}, flockSittingBest: 0, scriptsBroken: 0, hedges: 0, trampled: 0, treatiesLaid: 0, treatiesAccepted: 0 },
    coachGraduations: 0,
    team: { games: 0, wins: 0, revives: 0 },
    firstAt: null,
    lastAt: null,
    records: {},
    trusted: { games: 0, drafted: [], wonWith: [], winStreak: 0 },
    milestones: {},
  };
}

/** Reads a stored row. Anything missing starts empty, so new fields need no migration. */
export function normalizeTotals(raw: unknown): PlayerTotals {
  const base = emptyTotals();
  if (!raw || typeof raw !== 'object' || (raw as { v?: unknown }).v !== 1) return base;
  const merged = { ...base, ...(raw as Partial<PlayerTotals>) };
  merged.streak = { ...base.streak, ...merged.streak };
  merged.days = { ...base.days, ...merged.days };
  merged.elo = { ...base.elo, ...merged.elo };
  merged.story = { ...base.story, ...merged.story };
  merged.team = { ...base.team, ...merged.team };
  merged.think = { ...base.think, ...merged.think };
  merged.trusted = { ...base.trusted, ...merged.trusted };
  merged.milestones = { ...merged.milestones };
  return merged;
}

function addWld(target: WLD, result: GameStatLine['result']): void {
  target.games += 1;
  if (result === 'win') target.wins += 1;
  else if (result === 'loss') target.losses += 1;
  else target.draws += 1;
}

function addTo<K extends string>(map: Partial<Record<K, number>>, from: Partial<Record<K, number>>): void {
  for (const [key, n] of Object.entries(from) as [K, number][]) map[key] = (map[key] ?? 0) + n;
}

function trim(map: Record<string, number>): void {
  const keys = Object.keys(map);
  if (keys.length <= MAX_KEYS) return;
  keys.sort((a, b) => map[a] - map[b]).slice(0, keys.length - MAX_KEYS).forEach(key => delete map[key]);
}

const VALUE: Partial<Record<PieceType, number>> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9 };
const material = (map: Partial<Record<PieceType, number>>) =>
  Object.entries(map).reduce((sum, [type, n]) => sum + (VALUE[type as PieceType] ?? 0) * (n ?? 0), 0);
const sum = (map: Partial<Record<string, number>>) => Object.values(map).reduce<number>((a, b) => a + (b ?? 0), 0);

/** UTC day, "2026-12-04". */
export const dayOf = (at: number) => new Date(at).toISOString().slice(0, 10);
const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

function offer(totals: PlayerTotals, key: PersonalRecordKey, value: number | null, line: GameStatLine): void {
  if (value === null || !Number.isFinite(value)) return;
  const current = totals.records[key];
  const better = !current || (LOWER_IS_BETTER.has(key) ? value < current.value : value > current.value);
  if (better) totals.records[key] = { value, at: line.finishedAt, gameKey: line.gameKey };
}

/** Adds one finished game. Lines must come in finish order (streaks and days depend on it). */
export function addGame(input: PlayerTotals, line: GameStatLine): PlayerTotals {
  const t: PlayerTotals = JSON.parse(JSON.stringify(input)) as PlayerTotals;
  const { result } = line;
  addWld(t.all, result);
  addWld((t.byKind[line.kind] ??= wld()), result);
  if (line.color) addWld(t.byColor[line.color], result);
  addWld((t.byTime[line.timeControl] ??= wld()), result);
  if (line.opponent.bot && (line.kind === 'bot' || line.kind === 'story')) addWld((t.byBot[line.opponent.bot] ??= wld()), result);
  const ending = result === 'draw' ? `draw:${line.drawReason ?? 'other'}` : `${result}:${line.ending}`;
  t.endings[ending] = (t.endings[ending] ?? 0) + 1;
  if (line.abandonedByMe) t.abandonedByMe += 1;

  if (line.detail) {
    t.detailGames += 1;
    addTo(t.captured, line.captured);
    addTo(t.lost, line.lost);
    addTo(t.capturedBy, line.capturedBy);
    t.materialWon += material(line.captured);
    t.materialLost += material(line.lost);
    t.checksGiven += line.checksGiven;
    t.checksReceived += line.checksReceived;
    t.castles.kingside += line.castles.kingside;
    t.castles.queenside += line.castles.queenside;
    if (line.castles.kingside + line.castles.queenside === 0) t.noCastleGames += 1;
    if (sum(line.captured) + sum(line.lost) === 0) t.noCaptureGames += 1;
    t.abilityMoves += line.abilityMoves;
    t.abilityCaptures += line.abilityCaptures;
    t.extraTurns += line.extraTurns;
    t.distance += line.distance;
    if (line.firstCaptureMove !== null) {
      t.firstCaptureMoves.total += line.firstCaptureMove;
      t.firstCaptureMoves.games += 1;
    }
    if (line.color === 'white' && line.firstMove) addWld((t.firstMoves[line.firstMove] ??= wld()), result);
    if (line.color === 'black' && line.firstMove) addWld((t.replies[line.firstMove] ??= wld()), result);
    if (line.opening) {
      t.openings[line.opening] = (t.openings[line.opening] ?? 0) + 1;
      trim(t.openings);
    }
    if (result === 'win' && line.piecesLeft === 1) t.loneKingWins += 1;
  }
  if (line.mate) {
    t.mates += 1;
    t.mateBy[line.mate.by] = (t.mateBy[line.mate.by] ?? 0) + 1;
    for (const flag of ['castle', 'enPassant', 'promotion', 'ability'] as const) if (line.mate[flag]) t.mateBy[flag] = (t.mateBy[flag] ?? 0) + 1;
  }
  addTo(t.promotions, line.promotions);
  t.underpromotions += sum(line.promotions) - (line.promotions.queen ?? 0);
  t.enPassant += line.enPassant;
  t.myMoves += line.myMoves;
  t.plies += line.plies;
  if (line.durationMs !== null) {
    t.timeMs += line.durationMs;
    t.timedGames += 1;
  }
  if (line.think) {
    t.think.totalMs += line.think.totalMs;
    t.think.count += line.think.count;
    t.think.fastestMs = Math.min(t.think.fastestMs ?? Infinity, line.think.fastestMs);
    t.think.slowestMs = Math.max(t.think.slowestMs ?? 0, line.think.slowestMs);
  }
  if (result === 'win' && line.myMoves <= MINIATURE_MOVES && !line.abandoned && line.theirMoves > 0) t.miniatures += 1;
  if (line.plies >= MARATHON_PLIES) t.marathons += 1;
  if (result === 'win' && line.maxDeficit >= COMEBACK_DEFICIT) t.comebacks += 1;
  if (result === 'loss' && line.maxLead >= COMEBACK_DEFICIT) t.thrown += 1;
  t.maxDeficit = Math.max(t.maxDeficit, line.maxDeficit);
  t.maxLead = Math.max(t.maxLead, line.maxLead);

  if (line.drafted.length > 0) {
    t.draftedGames += 1;
    t.draftCost += line.draftCost;
    for (const id of new Set(line.drafted)) {
      const card = (t.cards[id] ??= { games: 0, wins: 0 });
      card.games += 1;
      if (result === 'win') card.wins += 1;
    }
  } else {
    t.noCardGames += 1;
  }
  t.curses += line.curses;
  if (line.usedRandom) t.randomDrafts += 1;
  if (line.fog) t.fogGames += 1;
  for (const [id, n] of Object.entries(line.events)) {
    t.cardEvents[id] = (t.cardEvents[id] ?? 0) + n;
    t.events += n;
  }

  // Rating: ranked games only.
  if (line.kind === 'ranked') {
    t.elo.ranked += 1;
    if (line.eloBefore !== null && line.eloDelta !== null) {
      const after = line.eloBefore + line.eloDelta;
      t.elo.low = Math.min(t.elo.low ?? after, after, line.eloBefore);
      if (!line.abandoned) {
        offer(t, 'peakElo', after, line);
        offer(t, 'biggestEloGain', line.eloDelta > 0 ? line.eloDelta : null, line);
      }
    }
    const opp = line.opponent.eloBefore;
    if (result === 'win' && opp !== null && !line.abandoned) {
      offer(t, 'bestWin', opp, line);
      if (line.eloBefore !== null && opp - line.eloBefore >= UPSET_GAP) t.elo.upsets += 1;
    }
  }

  if (line.opponent.id) {
    t.opponents[line.opponent.id] = (t.opponents[line.opponent.id] ?? 0) + 1;
  }
  if (line.opponent.guest && (line.kind === 'ranked' || line.kind === 'casual')) t.guestGames += 1;
  if (line.friendChallenge) t.friendChallenges += 1;

  if (line.story) {
    t.story.matches += 1;
    if (result === 'win') t.story.wins += 1;
    if (line.story.boss) {
      const boss = (t.story.bosses[line.story.boss] ??= { won: 0, lost: 0 });
      if (result === 'win') {
        boss.won += 1;
        offer(t, 'fastestBossWin', line.myMoves, line);
      } else {
        boss.lost += 1;
      }
    }
  }
  if (line.bossStats) {
    const b = line.bossStats;
    t.story.flockSittingBest = Math.max(t.story.flockSittingBest, b.flockSitting ?? 0);
    t.story.scriptsBroken += b.scriptsBroken ?? 0;
    t.story.hedges += b.hedges ?? 0;
    t.story.trampled += b.trampled ?? 0;
    t.story.treatiesLaid += b.treatiesLaid ?? 0;
    t.story.treatiesAccepted += b.treatiesAccepted ?? 0;
  }
  if (line.coachTrack && result === 'win') t.coachGraduations += 1;
  if (line.kind === 'team') {
    t.team.games += 1;
    if (result === 'win') t.team.wins += 1;
    if (line.revived) t.team.revives += 1;
  }

  // Days and habits: every kind counts.
  const day = dayOf(line.finishedAt);
  if (t.days.last !== day) {
    t.days.count += 1;
    t.days.run = t.days.last !== null && dayNumber(day) - dayNumber(t.days.last) === 1 ? t.days.run + 1 : 1;
    t.days.bestRun = Math.max(t.days.bestRun, t.days.run);
    t.days.today = 0;
    t.days.last = day;
  }
  t.days.today += 1;
  offer(t, 'mostGamesInADay', t.days.today, line);
  const when = new Date(line.finishedAt);
  t.hours[when.getUTCHours()] += 1;
  t.weekdays[when.getUTCDay()] += 1;
  t.firstAt = t.firstAt === null ? line.finishedAt : Math.min(t.firstAt, line.finishedAt);
  t.lastAt = Math.max(t.lastAt ?? 0, line.finishedAt);

  // Streaks and records: counted games only (no bot, local, Coach, guest or expired games).
  if (countsForRecords(line)) {
    if (result === 'win') {
      t.streak.win += 1;
      t.streak.losing = 0;
    } else {
      t.streak.win = 0;
    }
    if (result === 'loss') {
      t.streak.losing += 1;
      t.streak.unbeaten = 0;
    } else {
      t.streak.unbeaten += 1;
      if (result === 'draw') t.streak.losing = 0;
    }
    t.streak.unbeatenBest = Math.max(t.streak.unbeatenBest, t.streak.unbeaten);
    t.streak.losingBest = Math.max(t.streak.losingBest, t.streak.losing);
    offer(t, 'longestWinStreak', t.streak.win || null, line);
    if (line.kind === 'ranked') {
      t.streak.rankedWin = result === 'win' ? t.streak.rankedWin + 1 : 0;
      offer(t, 'longestRankedWinStreak', t.streak.rankedWin || null, line);
    }

    if (result === 'win' && line.theirMoves > 0) {
      offer(t, 'fastestWinMoves', line.myMoves, line);
      offer(t, 'fastestWinMs', line.durationMs, line);
      offer(t, 'biggestComeback', line.maxDeficit > 0 ? line.maxDeficit : null, line);
    }
    offer(t, 'longestGame', line.plies, line);
    offer(t, 'longestGameMs', line.durationMs, line);
    if (line.kind === 'ranked') {
      offer(t, 'longestRanked', line.plies, line);
      if (line.ending === 'checkmate' || line.ending === 'resigned' || line.ending === 'timeout') offer(t, 'shortestRanked', line.plies, line);
    }
    if (line.detail) {
      offer(t, 'biggestSwing', line.swing || null, line);
      offer(t, 'mostCaptures', sum(line.captured) || null, line);
      offer(t, 'mostChecks', line.checksGiven || null, line);
      offer(t, 'mostPromotions', sum(line.promotions) || null, line);
      offer(t, 'mostEvents', sum(line.events) || null, line);
    }
  }
  milestonesFor(t, line);
  return t;
}

function addUnique(list: string[], ids: readonly string[]): void {
  for (const id of ids) if (!list.includes(id)) list.push(id);
  list.sort();
}

function milestonesFor(t: PlayerTotals, line: GameStatLine): void {
  const trusted = countsForRecords(line) || (line.kind === 'story' && line.detail);
  if (!trusted) return;
  const reach = (key: FirstKey, ok: boolean) => {
    if (ok && t.milestones[key] === undefined) t.milestones[key] = line.finishedAt;
  };
  const win = line.result === 'win';
  t.trusted.games += 1;
  addUnique(t.trusted.drafted, line.drafted);
  if (win) addUnique(t.trusted.wonWith, line.drafted);
  reach('games-100', t.trusted.games >= 100);
  reach('games-1000', t.trusted.games >= 1000);
  reach('all-cards-drafted', ALL_MODIFIERS.every(card => t.trusted.drafted.includes(card.id)) && CARD_COUNT > 0);
  reach('all-cards-won', ALL_MODIFIERS.every(card => t.trusted.wonWith.includes(card.id)) && CARD_COUNT > 0);
  if (line.story?.boss && win) reach(`boss-${line.story.boss}`, true);
  reach('all-towers', STORY_BOSSES.every(boss => (t.story.bosses[boss]?.won ?? 0) > 0));
  if (!countsForRecords(line)) return;
  if (line.kind === 'ranked') {
    reach('first-ranked-win', win);
    if (line.eloBefore !== null && line.eloDelta !== null) {
      for (const elo of ELO_MILESTONES) reach(`elo-${elo}`, line.eloBefore + line.eloDelta >= elo);
    }
  }
  // Online 1v1 wins only: bot, local and Coach wins never feed this first.
  t.trusted.winStreak = win ? t.trusted.winStreak + 1 : 0;
  reach('win-streak-10', t.trusted.winStreak >= 10);
  reach('lone-king-win', win && line.detail && line.piecesLeft === 1);
  reach('pawn-mate', line.mate?.by === 'pawn');
  reach('castle-mate', line.mate?.castle === true);
}

/** Folds lines in finish order. */
export function foldTotals(lines: readonly GameStatLine[]): PlayerTotals {
  const sorted = [...lines].sort((a, b) => a.finishedAt - b.finishedAt || a.gameKey.localeCompare(b.gameKey));
  return sorted.reduce(addGame, emptyTotals());
}

