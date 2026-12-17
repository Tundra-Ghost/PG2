import { it, expect, describe } from 'vitest';
import { departure, line } from './service';
import { offer, lockHand, combos } from '../Roost/hand';
import { act, enemyTurn, moves, tickTimeout } from '../Roost/battle';
import { simulate } from '../Roost/balancePlayer';

describe('No. 00', () => {
  for (const ix of [0, 1, 2] as const) {
    it(line[ix].name + ' is winnable with each of its ten hands', () => {
      const run = departure(ix);
      const packet = offer(run.battle!);
      expect(new Set(packet).size).toBe(5);
      expect(combos(packet)).toHaveLength(2);
      expect(run.mode).toBe('sandbox');
      for (let i = 0; i < 3; i++)
        for (let j = i + 1; j < 4; j++)
          for (let k = j + 1; k < 5; k++) {
            const draft = [packet[i], packet[j], packet[k]];
            const trial = lockHand({ ...run, draft }).battle!;
            const results = (['direct', 'guard', 'capture'] as const).map((style) =>
              simulate(trial, style, 'aim'),
            );
            expect(
              results.some((r) => r.win),
              draft.join(' · '),
            ).toBe(true);
            expect(results.some((r) => r.win && r.replies < 2)).toBe(false);
          }
    });
  }
  it('marks a reachable stop and shields the rescuer before the next rival move', () => {
    const b = departure(0).battle!;
    const at = b.danger[0];
    expect(b.warning).toContain('shield');
    const hero = b.units.find((u) => !u.enemy && moves(b, u.at).includes(at))!;
    const after = enemyTurn(act(b, hero.at, at));
    expect(after.log.some((msg) => msg.includes('Passenger rescued'))).toBe(true);
    expect(after.units.find((u) => u.id === hero.id)?.at).toBe(at);
    const missed = enemyTurn(tickTimeout(b));
    expect(missed.units.find((u) => u.at === at)?.wokeOn).toBe(1);
  });
  it('moves both trains one rank per reply and keeps them separate', () => {
    let b = departure(1).battle!;
    for (let i = 1; i <= 3; i++) {
      expect(b.hazard).toBe('train');
      expect([...new Set(b.danger.map((j) => Math.floor(j / b.w)))]).toEqual([i, b.h - 1 - i]);
      b = enemyTurn(tickTimeout(b));
    }
  });
});
