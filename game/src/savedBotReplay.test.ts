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
