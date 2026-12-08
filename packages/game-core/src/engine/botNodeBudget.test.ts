import { afterEach, describe, expect, it, vi } from 'vitest';
import '../modifiers/index';
import { chessEngine } from './ChessEngine';
import { DEFAULT_NODE_BUDGET, getPigeonBotMove, lastPigeonSearch } from './bot';
import { storyBotMove } from '../story/botMove';
import { TOWER_1_NPCS } from '../story/tower1Npcs';
import type { GameState } from './types';

/** A middlegame-ish position: a few moves in, so depth 2 has real work. */
function midgame(): GameState {
  let s = chessEngine.beginTurn(chessEngine.getInitialState());
  for (const [from, to] of [['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3'], ['b8', 'c6'], ['f1', 'c4'], ['g8', 'f6']] as const) {
    s = chessEngine.applyMove(s, { from, to, playerColor: s.turn });
  }
  return s;
}

const fixed = () => 0.5;

/** Every Date.now() call moves the clock on by `step` ms: a very slow device. */
function slowClock(step: number) {
  let t = 1_000_000;
  vi.spyOn(Date, 'now').mockImplementation(() => (t += step));
}

afterEach(() => vi.restoreAllMocks());

describe('Pigeon bot search budget', () => {
  it('plays the same move on a slow device as on a fast one (depth 2, as Wren)', () => {
    const fast = getPigeonBotMove(midgame(), 'white', { depth: 2, random: fixed });
    expect(lastPigeonSearch.depth).toBe(2);
    // 5 ms per clock read (one read per position): the old 900 ms budget ran out after 180
    // positions, before depth 2 (about 240 here) finished, so the bot dropped to depth 1.
    slowClock(5);
    const slow = getPigeonBotMove(midgame(), 'white', { depth: 2, random: fixed });
    expect(lastPigeonSearch.depth).toBe(2);
    expect(slow).toEqual(fast);
  });

  it("Wren's Story settings reach depth 2 on a slow device", () => {
    const wren = TOWER_1_NPCS.find(npc => npc.id === 'npc:wren')!;
    slowClock(5);
    storyBotMove(midgame(), 'white', { bot: 'pigeon', depth: wren.depth });
    expect(lastPigeonSearch.depth).toBe(2);
  });

  it('stops at the position budget, the same way every time', () => {
    const a = getPigeonBotMove(midgame(), 'white', { depth: 3, nodeBudget: 200, random: fixed });
    const reached = lastPigeonSearch.depth;
    expect(reached).toBeLessThan(3);
    const b = getPigeonBotMove(midgame(), 'white', { depth: 3, nodeBudget: 200, random: fixed });
    expect(lastPigeonSearch.depth).toBe(reached);
    expect(b).toEqual(a);
  });

  it('the time limit is only a safety net: a frozen device still gets a legal move', () => {
    slowClock(10_000);
    const state = midgame();
    const move = getPigeonBotMove(state, 'white', { depth: 3, random: fixed });
    expect(lastPigeonSearch.depth).toBe(1);
    expect(chessEngine.validateMove(state, move!).valid).toBe(true);
  });

  it('is generous enough that depth 2 always fits', () => {
    expect(DEFAULT_NODE_BUDGET).toBeGreaterThanOrEqual(5000);
  });
});
