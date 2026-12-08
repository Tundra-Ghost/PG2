import { afterEach, describe, expect, it, vi } from 'vitest';
import '../modifiers/index';
import { chessEngine } from './ChessEngine';
import { getPigeonBotMove, lastPigeonSearch, STORY_NODE_BUDGET } from './bot';
import { storyBotMove } from '../story/botMove';
import { TOWER_1_NPCS } from '../story/tower1Npcs';
import { MODIFIER_IDS } from '../modifiers/ids';
import type { GameState } from './types';

const fixed = () => 0.5;

/** A few moves in, so depth 2 has real work (about 240 positions). */
function midgame(cards: string[] = []): GameState {
  let s = chessEngine.getInitialState();
  if (cards.length) s = chessEngine.activateDraftModifiers(s, cards.map(id => ({ id, sourceColor: 'black' as const })));
  s = chessEngine.beginTurn(s);
  if (cards.length) {
    // Cards can block a scripted opening: let a quick bot play six plies instead.
    for (let i = 0; i < 6 && s.status === 'active'; i++) s = chessEngine.applyMove(s, getPigeonBotMove(s, s.turn, { depth: 1, timeBudgetMs: Infinity, random: fixed })!);
    return s;
  }
  for (const [from, to] of [['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3'], ['b8', 'c6'], ['f1', 'c4'], ['g8', 'f6']] as const) {
    s = chessEngine.applyMove(s, { from, to, playerColor: s.turn });
  }
  return s;
}

const wren = TOWER_1_NPCS.find(npc => npc.id === 'npc:wren')!;

/** Every Date.now() call moves the clock on by `step` ms: a slow device. */
function slowClock(step: number) {
  let t = 1_000_000;
  vi.spyOn(Date, 'now').mockImplementation(() => (t += step));
}

afterEach(() => vi.restoreAllMocks());

describe('Story opponents search the same on every device', () => {
  it('Wren reaches depth 2 and plays the same move on a slow device', () => {
    const fast = storyBotMove(midgame(), 'white', { bot: 'pigeon', depth: wren.depth, story: true });
    expect(lastPigeonSearch.depth).toBe(2);
    // 5 ms per clock read (one read per position): the old 900 ms limit ran out after 180
    // positions, before depth 2 finished, so Wren dropped to depth 1.
    slowClock(5);
    const slow = storyBotMove(midgame(), 'white', { bot: 'pigeon', depth: wren.depth, story: true });
    expect(lastPigeonSearch.depth).toBe(2);
    expect(slow).toEqual(fast);
  });

  it('a whole depth-2 move fits the Story budget, with cards too', () => {
    for (const cards of [[], [MODIFIER_IDS.bandersnatch], [MODIFIER_IDS.floorIsLava, MODIFIER_IDS.crabRave]]) {
      const pos = midgame(cards);
      storyBotMove(pos, pos.turn, { bot: 'pigeon', depth: 2, story: true });
      expect(lastPigeonSearch.depth, cards.join()).toBe(2);
      expect(lastPigeonSearch.nodes, cards.join()).toBeLessThan(STORY_NODE_BUDGET);
    }
  });

  it('casual bots keep their quick time limit: on a slow device they stop sooner', () => {
    slowClock(5);
    getPigeonBotMove(midgame(), 'white', { depth: 2, random: fixed });
    expect(lastPigeonSearch.depth).toBe(1);
  });

  it('stops at the position budget, the same way every time', () => {
    const a = getPigeonBotMove(midgame(), 'white', { depth: 3, nodeBudget: 200, random: fixed });
    const reached = lastPigeonSearch.depth;
    expect(reached).toBeLessThan(3);
    const b = getPigeonBotMove(midgame(), 'white', { depth: 3, nodeBudget: 200, random: fixed });
    expect(lastPigeonSearch.depth).toBe(reached);
    expect(b).toEqual(a);
  });

  it('time is only a safety net: a frozen device still gets a legal move', () => {
    slowClock(10_000);
    const state = midgame();
    const move = storyBotMove(state, 'white', { bot: 'pigeon', depth: 2, story: true });
    expect(lastPigeonSearch.depth).toBe(1);
    expect(chessEngine.validateMove(state, move!).valid).toBe(true);
  });
});

describe('Magnus in Story', () => {
  it('stops at the same depth on a slow device as on a fast one', async () => {
    const { magnusStats } = await import('./magnus');
    const pos = midgame();
    const fast = storyBotMove(pos, 'white', { bot: 'magnus', depth: 3, story: true });
    const depth = magnusStats.depth;
    // 30 ms per clock read (one read per 16 positions): his old 2.5 s limit stopped after about
    // 1,300 positions, short of the ~2,600 this search needs.
    slowClock(30);
    const slow = storyBotMove(pos, 'white', { bot: 'magnus', depth: 3, story: true });
    expect(magnusStats.depth).toBe(depth);
    expect(slow).toEqual(fast);
  });

  it('stops at its position budget at his Story depth, the same way every time', async () => {
    const { getMagnusBotMove, magnusStats } = await import('./magnus');
    const a = getMagnusBotMove(midgame(), 'white', { depth: 4, nodeBudget: 500, timeBudgetMs: Infinity, random: fixed });
    expect(magnusStats.depth).toBeLessThan(4);
    const reached = magnusStats.depth;
    const b = getMagnusBotMove(midgame(), 'white', { depth: 4, nodeBudget: 500, timeBudgetMs: Infinity, random: fixed });
    expect(magnusStats.depth).toBe(reached);
    expect(b).toEqual(a);
  });
});
