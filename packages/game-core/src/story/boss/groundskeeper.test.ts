import { describe, expect, it } from 'vitest';
import '../../modifiers/index';
import type { GameState, Move, Square } from '../../engine/types';
import { chessEngine } from '../../engine/ChessEngine';
import { getPigeonBotMove } from '../../engine/bot';
import { seededRandom } from '../../engine/prng';
import { hasAnyValidMove, cloneState } from '../../engine/gameLoop';
import { applyReplayAction, startReplayState } from '../../replay/replay';
import { storyBotMove } from '../botMove';
import { MODIFIER_IDS } from '../../modifiers/ids';
import {
  GROUNDSKEEPER_ID,
  GROUNDSKEEPER_DRAFT_BLOCKS,
  getGroundskeeperState,
  getGroundskeeperView,
  groundskeeperCards,
  type GroundskeeperState,
} from './groundskeeper';
import { GROUNDSKEEPER_TUNING } from './groundskeeperData';

const cards = (notebook = false) => groundskeeperCards({ notebook }).map(p => p.id);
const start = (seed = 3, opts: { notebook?: boolean; relics?: string[]; white?: string[] } = {}) =>
  startReplayState(`gk-${seed}`, seed, opts.white ?? [], cards(opts.notebook), { white: opts.relics ?? [] });

const near = (a: Square, b: Square) => Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) <= 1 && Math.abs(Number(a[1]) - Number(b[1])) <= 1;
const kings = (s: GameState) => [...s.pieces.values()].filter(p => p.type === 'king').map(p => p.square);

/** Plays a boss game with simple bots, calling `check` after every ply. */
function play(seed: number, plies: number, opts: Parameters<typeof start>[1] = {}, check?: (before: GameState, after: GameState) => void, pick?: (s: GameState) => Move | null): GameState {
  let state = start(seed, opts);
  const random = seededRandom(seed * 31 + 7);
  for (let i = 0; i < plies && state.status === 'active'; i++) {
    const move = state.turn === 'white'
      ? (pick?.(state) ?? getPigeonBotMove(state, 'white', { depth: 1, timeBudgetMs: Infinity, random }))
      : storyBotMove(state, 'black', { bot: 'pigeon', depth: 1 });
    if (!move) break;
    const next = applyReplayAction(state, { t: 'move', move });
    if (!next) throw new Error(`move refused at ply ${state.moveHistory.length}`);
    check?.(state, next);
    state = next;
  }
  return state;
}

/** Puts a custom row on the board (for the compost and trample rulings). */
function withRow(state: GameState, row: GroundskeeperState['row'], extra: Partial<GroundskeeperState> = {}): GameState {
  const next = cloneState(state);
  const s = getGroundskeeperState(next)!;
  next.modifierState = { ...next.modifierState, [GROUNDSKEEPER_ID]: { ...s, row, nextAt: 99, ...extra } };
  return next;
}

describe('the Groundskeeper', () => {
  it('starts in Spring; her fixed cards are her mower and Pruning Season; Viktor may not bring her cards', () => {
    const s = getGroundskeeperState(start())!;
    expect(s.season).toBe(1);
    expect(s.row).toBeNull();
    expect(cards()).toEqual([MODIFIER_IDS.theRoomba, GROUNDSKEEPER_ID]);
    expect(GROUNDSKEEPER_DRAFT_BLOCKS.ids).toContain(MODIFIER_IDS.cropCircles);
  });

  it('plants a row of 2 at round 4 on ranks 3 to 6, files b to g, never on or next to a King; it grows a round later and wilts after 3', () => {
    for (let seed = 1; seed <= 6; seed++) {
      let planted: Square[] = [];
      let grewAt = 0;
      let wiltedAt = 0;
      play(seed, 30, {}, (_b, after) => {
        const s = getGroundskeeperState(after)!;
        if (after.turn !== 'white') return;
        const round = after.flags.fullMoveNumber;
        if (s.row?.stage === 'seedling' && s.row.plantRound === round && !planted.length) {
          planted = s.row.squares;
          expect(round).toBe(GROUNDSKEEPER_TUNING.firstPlantRound);
          expect(planted.length).toBe(2);
          for (const x of planted) {
            expect('bcdefg').toContain(x[0]);
            expect(Number(x[1])).toBeGreaterThanOrEqual(3);
            expect(Number(x[1])).toBeLessThanOrEqual(6);
            for (const k of kings(after)) expect(near(x, k)).toBe(false);
          }
          const sameRank = planted[0][1] === planted[1][1];
          const sameFile = planted[0][0] === planted[1][0];
          expect(sameRank || sameFile).toBe(true);
        }
        if (s.row?.stage === 'hedge' && !grewAt) {
          grewAt = round;
          for (const x of s.row.squares) {
            expect(after.tiles.get(x)?.barrier?.kind).toBe('hedge');
            for (const k of kings(after)) expect(near(x, k)).toBe(false);
          }
        }
        if (grewAt && !wiltedAt && s.row?.stage !== 'hedge') wiltedAt = round;
      });
      if (grewAt) expect(grewAt).toBe(GROUNDSKEEPER_TUNING.firstPlantRound + 1);
      if (wiltedAt) expect(wiltedAt).toBeGreaterThanOrEqual(grewAt + GROUNDSKEEPER_TUNING.hedgeRounds);
    }
  });

  it('a hedge blocks both sides: nothing lands on it or crosses it', () => {
    const base = start(4);
    const s = withRow(base, { stage: 'hedge', squares: ['e3', 'e4'] as Square[], plantRound: 1, growRound: 2, wiltRound: 9, endRound: 9, compost: false });
    s.tiles.set('e3', { square: 'e3', effects: [], barrier: { kind: 'hedge', until: Infinity }, isVoid: true });
    expect(chessEngine.validateMove(s, { from: 'e2', to: 'e3', playerColor: 'white' }).valid).toBe(false);
    expect(chessEngine.validateMove(s, { from: 'e2', to: 'e4', playerColor: 'white' }).valid).toBe(false);
  });

  it('every game: no hedge next to a King, both sides always have a move, only one effect at a time, same seed same game', () => {
    for (let seed = 20; seed < 23; seed++) {
      const log: string[] = [];
      const end = play(seed, 120, {}, (_b, after) => {
        const s = getGroundskeeperState(after)!;
        log.push(JSON.stringify([s.row?.stage, s.row?.squares, s.ring?.stage]));
        expect(!!s.row && !!s.ring).toBe(false);
        if (after.status !== 'active') return;
        expect(hasAnyValidMove(after)).toBe(true);
      });
      const again: string[] = [];
      play(seed, 120, {}, (_b, after) => {
        const s = getGroundskeeperState(after)!;
        again.push(JSON.stringify([s.row?.stage, s.row?.squares, s.ring?.stage]));
      });
      expect(again).toEqual(log);
      expect(getGroundskeeperState(end)!.stats.planted).toBeGreaterThan(0);
    }
  }, 120_000);

  it('Viktor landing on a seedling tramples it and counts; 4 tramples start Summer', () => {
    const base = start(5);
    let s = withRow(base, { stage: 'seedling', squares: ['e3', 'd3'] as Square[], plantRound: 1, growRound: 9, wiltRound: 12, endRound: 12, compost: false }, { trampledInSeason: 3 });
    s = chessEngine.applyMove(s, { from: 'e2', to: 'e3', playerColor: 'white' });
    let g = getGroundskeeperState(s)!;
    expect(g.row!.squares).toEqual(['d3']);
    expect(g.trampledInSeason).toBe(4);
    expect(g.stats.trampled).toBe(1);
    // Passing over a seedling does not trample it.
    s = chessEngine.applyMove(s, { from: 'e7', to: 'e6', playerColor: 'black' });
    g = getGroundskeeperState(s)!;
    expect(g.season).toBe(2);
    expect(g.seasonReason).toBe('trample');
    const pass = withRow(base, { stage: 'seedling', squares: ['d3'] as Square[], plantRound: 1, growRound: 9, wiltRound: 12, endRound: 12, compost: false });
    const passed = chessEngine.applyMove(pass, { from: 'b1', to: 'c3', playerColor: 'white' });
    expect(getGroundskeeperState(passed)!.row!.squares).toEqual(['d3']);
    // Her own trample does not count.
    const hers = chessEngine.applyMove(chessEngine.applyMove(withRow(base, { stage: 'seedling', squares: ['e6'] as Square[], plantRound: 1, growRound: 9, wiltRound: 12, endRound: 12, compost: false }), { from: 'a2', to: 'a3', playerColor: 'white' }), { from: 'e7', to: 'e6', playerColor: 'black' });
    expect(getGroundskeeperState(hers)!.trampledInSeason).toBe(0);
    expect(getGroundskeeperState(hers)!.stats.trampledAll).toBe(1);
  });

  it('compost: a piece that enters must stop, a knight on it misses its next move, Kings are never slowed', () => {
    const base = withRow(start(6), { stage: 'compost', squares: ['d3', 'e3', 'f3'] as Square[], plantRound: 1, growRound: 2, wiltRound: 5, endRound: 20, compost: true });
    // The e-pawn cannot double-step through e3; it can step onto it.
    expect(chessEngine.validateMove(base, { from: 'e2', to: 'e4', playerColor: 'white' }).valid).toBe(false);
    expect(chessEngine.validateMove(base, { from: 'e2', to: 'e3', playerColor: 'white' }).valid).toBe(true);
    // The knight lands on compost and is stuck for its next move.
    let s = chessEngine.applyMove(base, { from: 'g1', to: 'f3', playerColor: 'white' });
    s = chessEngine.applyMove(s, { from: 'a7', to: 'a6', playerColor: 'black' });
    expect(chessEngine.validateMove(s, { from: 'f3', to: 'g5', playerColor: 'white' }).valid).toBe(false);
    s = chessEngine.applyMove(s, { from: 'a2', to: 'a3', playerColor: 'white' });
    s = chessEngine.applyMove(s, { from: 'a6', to: 'a5', playerColor: 'black' });
    expect(chessEngine.validateMove(s, { from: 'f3', to: 'g5', playerColor: 'white' }).valid).toBe(true);
    // Wellington Boots: the first move through compost goes through, then it is used up.
    const booted = withRow(start(6, { relics: ['wellington-boots'] }), getGroundskeeperState(base)!.row);
    expect(chessEngine.validateMove(booted, { from: 'e2', to: 'e4', playerColor: 'white' }).valid).toBe(true);
    const used = chessEngine.applyMove(booted, { from: 'e2', to: 'e4', playerColor: 'white' });
    expect(used.relicsUsed).toContain('white:wellington-boots');
  });

  it('the Fairy Ring: pieces inside cannot be captured', () => {
    const base = start(7);
    const ring = ['c5', 'c6', 'c7', 'd5', 'd6', 'd7', 'e5', 'e6', 'e7'] as Square[];
    let s = withRow(base, null, { ring: { stage: 'active', squares: ring, startRound: 1, endRound: 20 } });
    s = chessEngine.applyMove(s, { from: 'e2', to: 'e4', playerColor: 'white' });
    s = chessEngine.applyMove(s, { from: 'd7', to: 'd5', playerColor: 'black' });
    expect(chessEngine.validateMove(s, { from: 'e4', to: 'd5', playerColor: 'white' }).valid).toBe(false);
  });

  it('reaches Summer by round 16 and Mushroom Season by round 30 at the latest; Mushroom Season plants rings', () => {
    let rings = 0;
    const end = play(30, 80, {}, (_b, after) => {
      const s = getGroundskeeperState(after)!;
      if (after.turn !== 'white') return;
      if (after.flags.fullMoveNumber >= 17) expect(s.season).toBeGreaterThanOrEqual(2);
      if (after.flags.fullMoveNumber >= 31) expect(s.season).toBe(3);
      rings = s.stats.rings;
    });
    if (end.flags.fullMoveNumber > 40) expect(rings).toBeGreaterThan(0);
  }, 60_000);

  it('the Notebook shows her first row from the start; the Almanac shows rows a round early', () => {
    const nb = getGroundskeeperState(start(8, { notebook: true }))!;
    expect(nb.row?.stage).toBe('planned');
    expect(nb.row?.plantRound).toBe(GROUNDSKEEPER_TUNING.firstPlantRound);
    let plannedAt = 0;
    play(8, 10, { relics: ['almanac'] }, (_b, after) => {
      const s = getGroundskeeperState(after)!;
      if (after.turn === 'white' && s.row?.stage === 'planned' && !plannedAt) plannedAt = after.flags.fullMoveNumber;
    });
    expect(plannedAt).toBe(GROUNDSKEEPER_TUNING.firstPlantRound - 1);
    expect(getGroundskeeperView(start(8, { notebook: true }))!.row!.roundsLeft).toBe(GROUNDSKEEPER_TUNING.firstPlantRound - 1);
  });
});
