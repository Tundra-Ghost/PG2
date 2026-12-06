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

describe('The shop is live for players (SHOP_LIVE true)', () => {
  it('a normal new run gets House Rules, Napkins and Elite nodes', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
    const { SHOP_LIVE, replayRun } = await import('@pigeon-chess/game-core');
    const { devStorySave } = await import('../../story/devStory');
    expect(SHOP_LIVE).toBe(true);
    const empty = { record: null, prestige: 0, runsFinished: 3, cleared: [], paidRunId: null };
    let elites = 0;
    for (const tower of [2, 3, 4, 5] as const) {
      for (let i = 0; i < 3; i++) {
        // The real new-run path (newRun), with no dev shop flag.
        const save = devStorySave(empty, { tower, to: 'boss' });
        expect(save.record!.housePool!.length).toBeGreaterThan(0);
        expect(save.record!.napkinPool!.length).toBeGreaterThan(0);
        elites += replayRun(save.record!).session.map.floors.flat().filter(n => n.elite).length;
      }
    }
    expect(elites).toBeGreaterThan(0);
  }, 120_000);
});
