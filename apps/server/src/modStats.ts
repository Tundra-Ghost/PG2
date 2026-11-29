import type { DatabaseSync } from 'node:sqlite';
import type { Color } from '@pigeon-chess/game-core';

/**
 * Modifier stats from finished online drafted games (#248). One row per
 * game: both drafts, whether each side used Random, the result and the
 * length. Only account ids are kept, never names; guests are null.
 */
export interface FinishedDraftGame {
  roomId: string;
  finishedAt: number;
  kind: 'ranked' | 'casual';
  winner: Color | 'draw';
  /** Half-moves played. */
  plies: number;
  picks: Record<Color, string[]>;
  random: Record<Color, boolean>;
  accounts: Record<Color, string | null>;
}

export interface ModifierRow {
  id: string;
  /** Drafts (one side of one game) that held this modifier. */
  games: number;
  wins: number;
  draws: number;
  losses: number;
  /** Wins plus half the draws, over games. Null with no games. */
  winRate: number | null;
  /** Share of all drafts that held this modifier. */
  pickRate: number;
  /** Enough games and a win rate outside 40% to 60%. */
  flagged: boolean;
}

export interface RandomWeek {
  /** Monday of the week, YYYY-MM-DD (UTC). */
  week: string;
  random: number;
  hand: number;
}

export interface ModifierStatsSummary {
  games: number;
  drafts: number;
  averagePlies: number | null;
  random: { random: number; hand: number; weeks: RandomWeek[] };
  modifiers: ModifierRow[];
  minGamesForFlag: number;
}

/** A card needs this many games before its win rate is flagged. */
export const MIN_GAMES_FOR_FLAG = 20;
export const FLAG_LOW = 0.4;
export const FLAG_HIGH = 0.6;

export interface ModifierStats {
  /** Saves one finished game. A room id is only ever saved once; repeats are ignored. */
  record(game: FinishedDraftGame): void;
  summary(): ModifierStatsSummary;
}

/** Monday of the UTC week holding `ms`, as YYYY-MM-DD. */
export function weekOf(ms: number): string {
  const day = new Date(ms);
  const offset = (day.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() - offset)).toISOString().slice(0, 10);
}

/** Works the summary out of saved games. Pure, so it is easy to test. */
export function summarize(games: FinishedDraftGame[]): ModifierStatsSummary {
  const byId = new Map<string, { games: number; wins: number; draws: number; losses: number }>();
  const weeks = new Map<string, RandomWeek>();
  let random = 0;
  let hand = 0;
  for (const game of games) {
    for (const color of ['white', 'black'] as const) {
      const used = game.random[color];
      if (used) random += 1;
      else hand += 1;
      const week = weekOf(game.finishedAt);
      const row = weeks.get(week) ?? { week, random: 0, hand: 0 };
      if (used) row.random += 1;
      else row.hand += 1;
      weeks.set(week, row);
      for (const id of new Set(game.picks[color])) {
        const stat = byId.get(id) ?? { games: 0, wins: 0, draws: 0, losses: 0 };
        stat.games += 1;
        if (game.winner === 'draw') stat.draws += 1;
        else if (game.winner === color) stat.wins += 1;
        else stat.losses += 1;
        byId.set(id, stat);
      }
    }
  }
  const drafts = games.length * 2;
  const modifiers = [...byId.entries()]
    .map(([id, s]) => {
      const winRate = s.games ? (s.wins + s.draws / 2) / s.games : null;
      return {
        id,
        ...s,
        winRate,
        pickRate: drafts ? s.games / drafts : 0,
        flagged: winRate !== null && s.games >= MIN_GAMES_FOR_FLAG && (winRate < FLAG_LOW || winRate > FLAG_HIGH),
      };
    })
    .sort((a, b) => b.games - a.games || a.id.localeCompare(b.id));
  return {
    games: games.length,
    drafts,
    averagePlies: games.length ? Math.round(games.reduce((n, g) => n + g.plies, 0) / games.length) : null,
    random: { random, hand, weeks: [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week)) },
    modifiers,
    minGamesForFlag: MIN_GAMES_FOR_FLAG,
  };
}

export function createModifierStats(db: DatabaseSync): ModifierStats {
  db.exec(`CREATE TABLE IF NOT EXISTS draft_game (
    roomId TEXT NOT NULL,
    finishedAt INTEGER NOT NULL,
    kind TEXT NOT NULL,
    winner TEXT NOT NULL,
    plies INTEGER NOT NULL,
    whitePicks TEXT NOT NULL,
    blackPicks TEXT NOT NULL,
    whiteRandom INTEGER NOT NULL,
    blackRandom INTEGER NOT NULL,
    whiteId TEXT,
    blackId TEXT,
    PRIMARY KEY (roomId)
  )`);
  const insert = db.prepare(`INSERT OR IGNORE INTO draft_game
    (roomId, finishedAt, kind, winner, plies, whitePicks, blackPicks, whiteRandom, blackRandom, whiteId, blackId)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const all = db.prepare('SELECT * FROM draft_game ORDER BY finishedAt');
  type Row = {
    roomId: string; finishedAt: number; kind: string; winner: string; plies: number;
    whitePicks: string; blackPicks: string; whiteRandom: number; blackRandom: number;
    whiteId: string | null; blackId: string | null;
  };
  return {
    record(game) {
      insert.run(
        game.roomId, game.finishedAt, game.kind, game.winner, game.plies,
        JSON.stringify(game.picks.white), JSON.stringify(game.picks.black),
        game.random.white ? 1 : 0, game.random.black ? 1 : 0,
        game.accounts.white, game.accounts.black,
      );
    },
    summary() {
      const games = (all.all() as Row[]).map(row => ({
        roomId: row.roomId,
        finishedAt: row.finishedAt,
        kind: row.kind === 'ranked' ? 'ranked' as const : 'casual' as const,
        winner: row.winner as Color | 'draw',
        plies: row.plies,
        picks: { white: JSON.parse(row.whitePicks) as string[], black: JSON.parse(row.blackPicks) as string[] },
        random: { white: row.whiteRandom === 1, black: row.blackRandom === 1 },
        accounts: { white: row.whiteId, black: row.blackId },
      }));
      return summarize(games);
    },
  };
}
