import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { startReplayState } from '../replay/replay';
import { botSlipMove, listBotMoves } from './bot';

describe('botSlipMove', () => {
  it('slips about as often as asked, the same way every time for the same game', () => {
    let slips = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const state = startReplayState(`slip-${seed}`, seed, [], []);
      const a = botSlipMove(state, 'white', 0.1);
      expect(botSlipMove(state, 'white', 0.1)).toEqual(a);
      if (a) {
        slips++;
        expect(listBotMoves(state, 'white')).toContainEqual(a);
      }
    }
    expect(slips).toBeGreaterThan(20);
    expect(slips).toBeLessThan(65);
  });

  it('never slips at rate 0', () => {
    expect(botSlipMove(startReplayState('s', 1, [], []), 'white', 0)).toBeNull();
  });
});
