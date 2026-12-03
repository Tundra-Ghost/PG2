import { describe, expect, it } from 'vitest';
import { LINES, reginaldReview, reviewTopics, type GameFacts } from './reginaldReview';

const base: GameFacts = {
  outcome: 'win',
  how: 'checkmate',
  plies: 60,
  queenLost: false,
  comeback: false,
  threwLead: false,
  timeTrouble: false,
  modifierCount: 2,
  promoted: false,
  revived: false,
  boss: false,
};

describe('Reginald Beak reviews', () => {
  it('has at least 60 lines, all short, with no em dashes', () => {
    const all = Object.values(LINES).flat();
    expect(all.length).toBeGreaterThanOrEqual(60);
    for (const line of all) {
      expect(line).not.toMatch(/—/);
      expect(line.length).toBeLessThanOrEqual(70);
    }
    expect(new Set(all).size).toBe(all.length);
  });

  it('gives the same line for the same game', () => {
    expect(reginaldReview(base, 'game-1')).toBe(reginaldReview(base, 'game-1'));
  });

  it('picks the most telling facts first', () => {
    expect(reviewTopics({ ...base, boss: true, comeback: true })[0]).toBe('bossWin');
    expect(reviewTopics({ ...base, outcome: 'loss', queenLost: true })).toContain('queenLost');
    expect(reviewTopics({ ...base, outcome: 'loss', how: 'timeout' })).toContain('timeLoss');
    expect(reviewTopics({ ...base, revived: true })[0]).toBe('revived');
  });

  it('only uses lines that fit the result', () => {
    const lossPools = new Set(['loss', 'queenLost', 'quickLoss']);
    for (let i = 0; i < 50; i++) {
      const line = reginaldReview({ ...base, outcome: 'loss', plies: 20, queenLost: true }, `g${i}`);
      const topic = Object.entries(LINES).find(([, lines]) => lines.includes(line))![0];
      expect(lossPools.has(topic)).toBe(true);
    }
  });

  it('never says "you" in a game with no player side', () => {
    for (let i = 0; i < 50; i++) {
      const line = reginaldReview({ ...base, outcome: 'decided' }, `g${i}`);
      expect(line.toLowerCase()).not.toMatch(/\byou\b/);
    }
  });
});
