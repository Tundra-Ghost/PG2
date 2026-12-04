import { describe, expect, it } from 'vitest';
import type { GameFacts } from '../achievements/facts';
import { applyReplayAction, replayFrames, startReplayState } from '../replay/replay';
import { buildMove } from '../engine/gameLoop';
import type { ReplayAction } from '../replay/record';
import type { Color, GameState, Square } from '../engine/types';
import { countsForRecords, statLineFromFacts, statLineFromResult, statLineFromState, type GameStatLine } from './line';
import { addGame, emptyTotals, foldTotals, normalizeTotals } from './totals';

const T0 = Date.UTC(2026, 11, 1, 12);
const DAY = 86_400_000;

/** Plays plain moves ("e2e4", "e7e8q") from the start, White first. */
function play(moves: string[], extra: ReplayAction[] = [], modifiers: Record<Color, string[]> = { white: [], black: [] }): GameState {
  // Moves are built the way the board builds them, so castling and en passant carry their flags.
  let state = startReplayState('stats-test', 1, modifiers.white, modifiers.black);
  const actions: ReplayAction[] = [];
  for (const m of moves) {
    const move = buildMove(state, m.slice(0, 2) as Square, m.slice(2, 4) as Square);
    if (m[4]) move.promotion = ({ q: 'queen', r: 'rook', b: 'bishop', n: 'knight' } as const)[m[4] as 'q'];
    actions.push({ t: 'move', move });
    const next = applyReplayAction(state, { t: 'move', move });
    if (!next) throw new Error(`illegal test move ${m}`);
    state = next;
  }
  const frames = replayFrames('stats-test', 1, modifiers, [...actions, ...extra]);
  if (!frames) throw new Error('illegal test game');
  return frames[frames.length - 1];
}

// Scholar's mate: White mates on move 4.
const SCHOLAR = ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'];

function line(state: GameState, color: Color, over: Partial<Parameters<typeof statLineFromState>[2]> = {}): GameStatLine {
  const out = statLineFromState(state, color, { gameKey: `g${Math.random()}`, kind: 'casual', finishedAt: T0, opponent: { id: 'opp' }, ...over });
  if (!out) throw new Error('game not over');
  return out;
}

describe('statLineFromState', () => {
  it("reads Scholar's mate for the winner", () => {
    const won = line(play(SCHOLAR), 'white');
    expect(won.result).toBe('win');
    expect(won.ending).toBe('checkmate');
    expect(won.plies).toBe(7);
    expect(won.myMoves).toBe(4);
    expect(won.theirMoves).toBe(3);
    expect(won.captured).toEqual({ pawn: 1 });
    expect(won.capturedBy).toEqual({ queen: 1 });
    expect(won.lost).toEqual({});
    expect(won.checksGiven).toBe(1);
    expect(won.mate).toMatchObject({ by: 'queen', castle: false, promotion: false });
    expect(won.firstMove).toBe('e4');
    expect(won.opening).toBe('e4 e5 Bc4 Nc6');
    expect(won.maxLead).toBe(1);
    expect(won.maxDeficit).toBe(0);
    expect(won.firstCaptureMove).toBe(4);
  });

  it("reads Scholar's mate for the loser", () => {
    const lost = line(play(SCHOLAR), 'black');
    expect(lost.result).toBe('loss');
    expect(lost.lost).toEqual({ pawn: 1 });
    expect(lost.checksReceived).toBe(1);
    expect(lost.mate).toBeNull();
    expect(lost.firstMove).toBe('e5');
    expect(lost.maxDeficit).toBe(1);
    expect(lost.piecesLeft).toBe(15);
  });

  it('counts castling, en passant and resignation', () => {
    const state = play(
      ['e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6', 'a6a5', 'g1f3', 'a5a4', 'f1e2', 'b7b6', 'e1g1'],
      [{ t: 'resign', color: 'black' }],
    );
    const white = line(state, 'white');
    expect(white.result).toBe('win');
    expect(white.ending).toBe('resigned');
    expect(white.enPassant).toBe(1);
    expect(white.castles).toEqual({ kingside: 1, queenside: 0 });
    expect(white.captured).toEqual({ pawn: 1 });
    expect(white.mate).toBeNull();
  });

  it('keeps own-card events only and sums draft cost', () => {
    const state = play(SCHOLAR);
    const white = line(state, 'white', { drafted: ['MOD-A001'] });
    expect(white.drafted).toEqual(['MOD-A001']);
    expect(white.draftCost).toBeGreaterThanOrEqual(0);
  });

  it('uses the given game time', () => {
    expect(line(play(SCHOLAR), 'white', { durationMs: 4000 }).durationMs).toBe(4000);
  });
});

describe('statLineFromResult', () => {
  it('splits plies by colour and reads guests', () => {
    const base = {
      gameKey: 'result:1', kind: 'ranked' as const, finishedAt: T0, status: 'checkmate' as const, winner: 'black' as const,
      plies: 9, timeControl: 'blitz' as const, thinkMs: [1000, 2000], opponentThinkMs: [500], opponentId: null,
      eloBefore: 1200, eloDelta: 16, opponentEloBefore: 1300,
    };
    const black = statLineFromResult({ ...base, color: 'black' });
    expect(black.result).toBe('win');
    expect(black.myMoves).toBe(4);
    expect(black.durationMs).toBe(3500);
    expect(black.think).toEqual({ totalMs: 3000, count: 2, fastestMs: 1000, slowestMs: 2000 });
    expect(black.opponent.guest).toBe(true);
    expect(countsForRecords(black)).toBe(false);
    expect(statLineFromResult({ ...base, color: 'white' }).myMoves).toBe(5);
  });
});

describe('statLineFromFacts', () => {
  it('is a thin bot line that never counts for records', () => {
    const facts = {
      gameId: 'x', opponent: 'bot', matchMode: 'quick', ranked: false, bot: 'chick', friendChallenge: false, result: 'win',
      ending: 'checkmate', drawReason: null, myMoves: 10, piecesLost: 2, maxDeficit: 3, enPassant: 0, promotions: ['knight'],
      piecesLeft: 12, modifiers: [], drafted: null, draftCost: 0, usedRandom: false, fog: false, cursed: false,
      timeControl: 'untimed', clockLeftMs: null, theirMoves: 9,
    } satisfies GameFacts;
    const out = statLineFromFacts(facts, T0);
    expect(out.kind).toBe('bot');
    expect(out.gameKey).toBe('client:x');
    expect(out.promotions).toEqual({ knight: 1 });
    expect(countsForRecords(out)).toBe(false);
  });
});

describe('totals', () => {
  const win = (at: number, over: Partial<GameStatLine> = {}) => ({ ...line(play(SCHOLAR), 'white', { finishedAt: at }), ...over });
  const loss = (at: number, over: Partial<GameStatLine> = {}) => ({ ...line(play(SCHOLAR), 'black', { finishedAt: at }), ...over });

  it('adds up results, captures and mates', () => {
    const t = foldTotals([win(T0), loss(T0 + 1000)]);
    expect(t.all).toEqual({ games: 2, wins: 1, losses: 1, draws: 0 });
    expect(t.byColor.white.wins).toBe(1);
    expect(t.captured.pawn).toBe(1);
    expect(t.lost.pawn).toBe(1);
    expect(t.mates).toBe(1);
    expect(t.mateBy.queen).toBe(1);
    expect(t.endings['win:checkmate']).toBe(1);
    expect(t.firstMoves.e4.wins).toBe(1);
    expect(t.replies.e5.losses).toBe(1);
    expect(t.miniatures).toBe(1);
  });

  it('keeps win streaks and records, counted games only', () => {
    const t = foldTotals([
      win(T0, { gameKey: 'a' }),
      win(T0 + 1, { gameKey: 'b' }),
      // A bot win neither extends nor breaks the streak.
      win(T0 + 2, { gameKey: 'c', kind: 'bot' }),
      win(T0 + 3, { gameKey: 'd' }),
      loss(T0 + 4, { gameKey: 'e' }),
      win(T0 + 5, { gameKey: 'f' }),
    ]);
    expect(t.records.longestWinStreak).toMatchObject({ value: 3, gameKey: 'd' });
    expect(t.streak.win).toBe(1);
    expect(t.records.fastestWinMoves).toMatchObject({ value: 4, gameKey: 'a' });
    expect(t.records.mostCaptures?.value).toBe(1);
  });

  it('leaves guest and abandoned games out of records', () => {
    const t = foldTotals([win(T0, { opponent: { id: null, guest: true, bot: null, eloBefore: null } }), win(T0 + 1, { abandoned: true })]);
    expect(t.all.wins).toBe(2);
    expect(t.records.fastestWinMoves).toBeUndefined();
    expect(t.records.longestWinStreak).toBeUndefined();
  });

  it('tracks ranked ELO records', () => {
    const t = foldTotals([
      win(T0, { kind: 'ranked', eloBefore: 1200, eloDelta: 20, opponent: { id: 'x', guest: false, bot: null, eloBefore: 1450 } }),
      loss(T0 + 1, { kind: 'ranked', eloBefore: 1220, eloDelta: -15, opponent: { id: 'y', guest: false, bot: null, eloBefore: 1100 } }),
    ]);
    expect(t.records.peakElo?.value).toBe(1220);
    expect(t.records.bestWin?.value).toBe(1450);
    expect(t.elo.upsets).toBe(1);
    expect(t.elo.low).toBe(1200);
    expect(t.records.shortestRanked?.value).toBe(7);
  });

  it('counts day runs in UTC', () => {
    const t = foldTotals([win(T0), win(T0 + DAY), win(T0 + 2 * DAY), win(T0 + 2 * DAY + 1), win(T0 + 5 * DAY)]);
    expect(t.days.count).toBe(4);
    expect(t.days.bestRun).toBe(3);
    expect(t.records.mostGamesInADay?.value).toBe(2);
  });

  it('folds in finish order whatever order lines come in', () => {
    const lines = [win(T0 + 2, { gameKey: 'x' }), loss(T0, { gameKey: 'y' }), win(T0 + 1, { gameKey: 'z' })];
    expect(foldTotals(lines)).toEqual(foldTotals([...lines].reverse()));
    expect(foldTotals(lines)).toEqual(lines.sort((a, b) => a.finishedAt - b.finishedAt).reduce(addGame, emptyTotals()));
  });

  it('survives a JSON round trip and old rows', () => {
    const t = foldTotals([win(T0)]);
    expect(normalizeTotals(JSON.parse(JSON.stringify(t)))).toEqual(t);
    expect(normalizeTotals({ v: 1, all: { games: 1, wins: 1, losses: 0, draws: 0 } }).streak.win).toBe(0);
    expect(normalizeTotals(null)).toEqual(emptyTotals());
  });
});
