import { describe, expect, it, vi } from 'vitest';
import { startReplayState, type GameState, type Square } from '@pigeon-chess/game-core';
import { buildSquareViews } from '../Board/boardView';
import { houseStatusText } from './HouseRuleChips';
import { eliteName } from './TowerMap';

function viewsOf(state: GameState) {
  return buildSquareViews({ state, orientation: 'white', selected: null, legalMoves: [], showLegalMoves: false, checkSquare: null, lastFrom: null, lastTo: null, bursts: new Map(), viewer: 'white' } as never);
}

describe('House Rule screens', () => {
  it('draws Crayon Wall and Imaginary Friend squares, which the board drew as nothing before', () => {
    const state = startReplayState('house-board', 3, [], []);
    const tiles = new Map(state.tiles);
    const put = (sq: Square, kind: 'crayon' | 'ghost') => tiles.set(sq, { ...(tiles.get(sq) ?? { effects: [] }), effects: [], isVoid: true, barrier: { kind, until: 99 } } as never);
    put('d4', 'crayon');
    put('e6', 'ghost');
    const views = viewsOf({ ...state, tiles });
    expect(views.find(v => v.square === 'd4')?.houseBarrier).toBe('crayon');
    expect(views.find(v => v.square === 'e6')?.houseBarrier).toBe('ghost');
    // Not drawn as an empty shaft either.
    expect(views.find(v => v.square === 'd4')?.isShaft).toBe(false);
    expect(views.find(v => v.square === 'a3')?.houseBarrier).toBeUndefined();
  });

  it('says when a House Rule happens in plain words', () => {
    expect(houseStatusText({ status: 'announced', inRounds: 1 })).toBe('In 1 round');
    expect(houseStatusText({ status: 'announced', inRounds: 3 })).toBe('In 3 rounds');
    expect(houseStatusText({ status: 'passive', inRounds: 4 })).toBe('4 rounds left');
    expect(houseStatusText({ status: 'passive' })).toBe('In play');
    expect(houseStatusText({ status: 'used' })).toBe('Used');
    // No Tricks runs from the start and counts down.
    expect(houseStatusText({ status: 'active', inRounds: 6 })).toBe('6 rounds left');
    expect(houseStatusText({ status: 'active' })).toBe('Now');
    expect(houseStatusText({ status: 'ready' })).toBe('Not used yet');
  });

  it('names Elite Tough Matches on the map', () => {
    expect(eliteName({ type: 'tough', elite: 'house:updraft' }, 'Tough Match')).toBe('Elite Tough Match');
    expect(eliteName({ type: 'tough' }, 'Tough Match')).toBe('Tough Match');
    expect(eliteName({ type: 'match', elite: 'x' }, 'Match')).toBe('Match');
  });
});

describe('House Rules stay hidden while the shop is off (SHOP_LIVE false)', () => {
  it('a normal new run has no Elite node, no Elite label and no House Rules in any match', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
    const { SHOP_LIVE, GATEKEEPER_HOUSE_RULES, houseRuleViews, matchHouseRules, replayRun, startReplayState, storyMatchSetup } = await import('@pigeon-chess/game-core');
    const { devStorySave } = await import('../../story/devStory');
    expect(SHOP_LIVE).toBe(false);
    const empty = { record: null, prestige: 0, runsFinished: 3, cleared: [], paidRunId: null };
    for (const tower of [1, 2, 3, 4, 5] as const) {
      for (let i = 0; i < 4; i++) {
        // The real new-run path (newRun), played forward to the boss's door.
        const save = devStorySave(empty, { tower, to: 'boss' });
        expect(save.record!.housePool).toEqual([]);
        const { session } = replayRun(save.record!);
        const nodes = session.map.floors.flat();
        expect(nodes.filter(n => n.elite)).toEqual([]);
        expect(nodes.map(n => eliteName(n, 'Tough Match')).filter(s => s.startsWith('Elite'))).toEqual([]);
        // Gatekeepers, Elites and bosses bring no House Rule from an empty pool.
        for (const content of Object.keys(GATEKEEPER_HOUSE_RULES)) expect(matchHouseRules({ tower, kind: 'tough', content }, new Set(save.record!.housePool))).toEqual([]);
        expect(matchHouseRules({ tower, kind: 'boss' }, new Set(save.record!.housePool))).toEqual([]);
        // At the boss: the match setup has no House Rules, so no chips.
        const boss = nodes.find(n => n.type === 'boss')!;
        const at = { ...session, at: session.at, pending: { t: 'match' as const, node: boss, seed: 1 } };
        const setup = storyMatchSetup(at, save.record!);
        expect(setup).not.toBeNull();
        if (setup) {
          expect(setup.houseRules).toEqual([]);
          expect(houseRuleViews(startReplayState('hidden', 1, [], setup.opponentCards.filter(id => !id.startsWith('house:'))))).toEqual([]);
          expect(setup.opponentCards.some(id => id.startsWith('house:'))).toBe(false);
        }
      }
    }
    // The control: with the shop on (the dev flag), Elite nodes do appear.
    let elites = 0;
    for (let i = 0; i < 6; i++) {
      const shop = devStorySave(empty, { tower: 3, to: 'boss', shop: true });
      elites += replayRun(shop.record!).session.map.floors.flat().filter(n => n.elite).length;
    }
    expect(elites).toBeGreaterThan(0);
  }, 120_000);
});
