import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import RedemptionTree from '../components/Story/RedemptionTree';

vi.mock('../online/account', () => ({ syncStoryRun: vi.fn() }));
const { buyLocalTree, newRun } = await import('./storySave');

const base = { record: null, prestige: 30, runsFinished: 2, cleared: [], paidRunId: null };

describe('the Redemption Tree (guest save)', () => {
  it('buys with device Prestige, needs the first node, and freezes upgrades into the next run', () => {
    expect(buyLocalTree(base, 'deeper-pockets')).toBe('Needs Opening Theory.');
    const one = buyLocalTree(base, 'thick-skin');
    if (typeof one === 'string') throw new Error(one);
    expect(one.prestige).toBe(15);
    expect(one.tree).toEqual(['thick-skin']);
    expect(buyLocalTree(one, 'familiar-faces')).toBe('Needs Bread in Pocket.');
    expect(buyLocalTree({ ...one, prestige: 5 }, 'opening-theory')).toBe('Needs 10 Prestige.');
    expect(newRun(one, 2).record!.bonuses).toEqual({ composure: 4 });
    expect(newRun(base, 2).record!.bonuses).toEqual({});
  });
});

describe('the Redemption Tree screen', () => {
  const html = (owned: string[], prestige: number) =>
    renderToStaticMarkup(createElement(RedemptionTree, { prestige, owned, onBuy: async () => null, onBack: () => {}, source: "This device's Prestige." }));

  it('says every state in words: owned, buy with its price, locked with the reason', () => {
    const out = html(['opening-theory'], 20);
    expect(out).toContain('Owned');
    expect(out).toContain('Buy (15)');
    expect(out).toContain('Locked: Needs Thick Skin<');
    expect(out).toContain('Needs 25 Prestige<');
    expect(out).toContain('Tactician');
    expect(out).toContain('Flock Whisperer');
  });

  it("a failed account read says so and offers no Buy, instead of showing nothing owned", () => {
    const out = renderToStaticMarkup(createElement(RedemptionTree, { prestige: 0, owned: [], onBuy: async () => null, onBack: () => {}, source: '', error: "Couldn't reach the server" }));
    expect(out).toContain("Couldn&#x27;t reach the server");
    expect(out).not.toContain('Buy (');
    expect(out).not.toContain('Needs 10 Prestige');
  });
});
