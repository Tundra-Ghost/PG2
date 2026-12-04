import { describe, expect, it } from 'vitest';
import { STREAK_GOAL as CORE_GOAL } from '@pigeon-chess/game-core';
import { INCOMING_TEXT, PAYOFF_NAME, REVEAL_REAL_NAMES, STREAK_NAME, STREAK_RULE, milestoneToast, payoffResultLine } from './streakText';

const SECRET = /\b(nukes?|tactical|kill ?streaks?)\b/i;

describe('streak text', () => {
  it('stays secret until launch: no real names on screen', () => {
    expect(REVEAL_REAL_NAMES).toBe(false);
    const shown = [PAYOFF_NAME, STREAK_NAME, INCOMING_TEXT, STREAK_RULE, payoffResultLine('Rocky')];
    for (const count of [5, 10, 15, 20, 24, 25]) {
      for (const mine of [true, false]) shown.push(milestoneToast(count, mine)?.text ?? '');
    }
    expect(shown.filter(text => SECRET.test(text))).toEqual([]);
    expect(shown.join(' ')).not.toMatch(/—/);
  });

  it('pops up at the milestones only, and the opponent never at 5', () => {
    expect(milestoneToast(5, true)?.text).toBe(`${STREAK_NAME}: 5`);
    expect(milestoneToast(5, false)).toBeNull();
    expect(milestoneToast(7, true)).toBeNull();
    expect(milestoneToast(24, false)?.sticky).toBe(true);
    expect(milestoneToast(25, true)?.text).toBe(`${PAYOFF_NAME} ready`);
  });

  it('uses the same goal as the rules', () => {
    expect(CORE_GOAL).toBe(25);
  });
});
