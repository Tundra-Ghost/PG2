import { describe, expect, it } from 'vitest';
import { MODIFIER_IDS, getEggBotMove } from '@pigeon-chess/game-core';
import { applyAction, startMatchState } from './savedBotReplay';
import { recordFinishedGame } from './replays';
import { replayFrames } from '@pigeon-chess/game-core';

describe('Story matches as Black (Tower 2)', () => {
  it('puts the player on Black: the bot opens as White with its cards; the replay record matches', () => {
    const state = startMatchState('b1', 5, [MODIFIER_IDS.crystalBall], [MODIFIER_IDS.gottaGoFast], ['oil-can'], 'black');
    expect(state.turn).toBe('white');
    expect(state.activeModifiers.find(m => m.id === MODIFIER_IDS.gottaGoFast)?.sourceColor).toBe('white');
    expect(state.activeModifiers.find(m => m.id === MODIFIER_IDS.crystalBall)?.sourceColor).toBe('black');
    expect(state.relics?.black).toEqual(['oil-can']);
    const move = getEggBotMove(state, 'white')!;
    const after = applyAction(state, { t: 'move', move })!;
    const done = { ...after, status: 'resigned' as const, resignedBy: 'black' as const };
    const record = recordFinishedGame({
      kind: 'bot', state: done, actions: [{ t: 'move', move }], startedAt: '', finishedAt: '',
      players: { white: 'Penny', black: 'Viktor' }, modifiers: { white: [MODIFIER_IDS.gottaGoFast], black: [MODIFIER_IDS.crystalBall] },
      timeControl: 'untimed', relics: ['oil-can'], seat: 'black',
    })!;
    expect(record.seat).toBe('black');
    expect(record.relics).toEqual({ black: ['oil-can'] });
    const frames = replayFrames('b1', 5, record.modifiers, record.actions, record.relics);
    expect(frames).not.toBeNull();
    expect(frames![1].moveHistory).toHaveLength(1);
  });
});

describe('Story Boons stay in Story', () => {
  it('a match started without Story Boons has none', () => {
    // Quick, Practice and New Run bot games start here with no Boons.
    expect(startMatchState('quick', 7, [], []).boons).toBeUndefined();
    expect(startMatchState('practice', 7, [MODIFIER_IDS.crabRave], [], [], 'white', [], undefined).boons).toBeUndefined();
  });

  it('a Story match as Black gets its Boons on its own side, and its replay record keeps them', () => {
    const boons = [{ id: 'boon:spare-pawn' }];
    const state = startMatchState('story', 7, [], [], [], 'black', [], 'on', boons);
    expect(state.boons?.black?.picks).toEqual(boons);
    expect(state.boons?.white).toBeUndefined();
    expect([...state.pieces.values()].filter(p => p.color === 'black' && p.type === 'pawn')).toHaveLength(9);
    // The Replays screen rebuilds the same start.
    const frames = replayFrames('story', 7, { white: [], black: [] }, [], {}, 'on', undefined, { black: boons })!;
    expect([...frames[0].pieces.values()].map(p => `${p.square}${p.type}${p.color}`).sort())
      .toEqual([...state.pieces.values()].map(p => `${p.square}${p.type}${p.color}`).sort());
  });
});
