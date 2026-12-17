import { describe, expect, it, vi } from 'vitest';
import { blank, buy, deals, fresh, launch, route, settle, type Deal, type Run } from './campaign';
import { battleGains, growth, reviewOffer, unitName } from './aftermathView';

function visit(kind: string): Run {
  for (let seed = 0; seed < 100; seed++) {
    const run = fresh('campaign', 0, 0, seed);
    const nodes = route(run);
    const step = nodes.findIndex((row) => row.some((n) => n.kind === kind));
    if (step >= 0)
      return { ...run, phase: 'shop', step, choice: nodes[step].findIndex((n) => n.kind === kind), crumbs: 60 };
  }
  throw Error('No matching stop');
}

describe('Aftermath previews', () => {
  it('counts only XP applied to the roster and shows points before and after', () => {
    const run = launch(fresh('campaign'));
    run.squad[1].xp = 5;
    run.battle!.phase = 'won';
    run.battle!.xp = { p1: 2, p3: 1, temporary: 7 };
    const [won] = settle(run, blank());
    const gains = battleGains(won);
    expect(gains.reduce((n, g) => n + g.earned, 0)).toBe(3);
    expect(gains[1]).toMatchObject({ prior: 5, earned: 2, unit: { xp: 7 } });
    expect(growth(gains[1].unit)?.remaining).toBe(0);
    expect(growth({ ...gains[1].unit, evo: 'bomb' })).toMatchObject({ stage: 'Mutation', remaining: 7 });
    expect(growth(gains[0].unit)).toBeNull();
  });
  it('distinguishes pawns, previews the exact sacrifice and waits for a purchase', () => {
    const run = visit('statue');
    run.squad.push({ id: 'spare', kind: 'rook', xp: 0 });
    run.squad[2].xp = 5;
    const before = JSON.stringify(run);
    const review = reviewOffer(run, deals(run, 'p2')[0]);
    expect(review.warning).toContain('permanently');
    expect(review.details).toContain('Pawn 2 · 5 XP lost');
    expect(JSON.stringify(run)).toBe(before);
    const bought = buy(run, 'p2', 'trade');
    expect(bought.squad.some((u) => u.id === 'p2')).toBe(false);
    expect(bought.squad.some((u) => u.id === 'p1')).toBe(true);
  });
  it('previews training with the same cost and XP as purchase', () => {
    const run = visit('nest');
    const pawn = run.squad[1];
    pawn.xp = 4;
    const deal = deals(run, pawn.id).find((d) => d.id === 'train')!;
    const review = reviewOffer(run, deal);
    const after = buy(run, pawn.id, deal.id);
    expect(review.details).toContain(unitName(pawn, run.squad) + ' XP · ' + pawn.xp + ' → ' + after.squad[1].xp);
    expect(review.details).toContain('Crumbs · ' + run.crumbs + ' → ' + after.crumbs);
    expect(review.details).toContain('Evolution ready');
  });
  it('never reveals a seeded wager in advance', () => {
    const run = visit('fountain');
    const apply = vi.fn<Deal['apply']>();
    const review = reviewOffer(run, { ...deals(run, 'p1')[0], apply });
    expect(review.details).toEqual(['Wallet after a win · 70', 'Wallet after a loss · 50']);
    expect(apply).not.toHaveBeenCalled();
  });
});
