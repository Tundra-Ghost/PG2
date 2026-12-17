import { expect, it } from 'vitest';
import { practice } from './Trials';
import { act, applyDraft, enemyTurn, tickTimeout, useCard, usePower } from './battle';
it('teaches the eight practice positions using the real move resolver', () => {
  expect(act(practice(0), 22, 7).phase).toBe('won');
  expect(enemyTurn(tickTimeout(practice(1))).casualties).toContain('rook');
  expect(enemyTurn(tickTimeout(useCard(practice(2), 'heal'))).casualties).not.toContain('rook');
  expect(act(usePower(practice(3), 22), 22, 12).phase).toBe('player');
  expect(act(practice(4), 22, 7).casualties).toContain('friend');
  const paired = applyDraft(practice(5), ['escort', 'bunker', 'overtime']);
  expect(paired.units[0].hp).toBe(4);
  expect(paired.units[0].shield).toBeTruthy();
  expect(act(practice(6), 22, 12).collected).toBe(1);
  expect(act(practice(7), 22, 7).units[1].at).toBe(22);
});
