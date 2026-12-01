import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { MODIFIER_IDS } from '../modifiers/ids';
import { modifierRegistry } from '../modifiers/registry';
import { endRun, finishMatch, isCurse, startRun, type RunState } from './run';
import { applyPerch, bossAnnounceLead, clearScout, isRelicId, opponentCardsShown, perchOptions, RELICS } from './relics';
import { loadoutBlocker, loadoutPointsLeft, validateLoadoutPicks } from './loadout';
import { ALL_MODIFIERS } from '../modifiers/data';
import { TOWER_1_POOL } from './pools';
import { TOWERS } from './towers';

const built = new Set(modifierRegistry.getAll().map(def => def.id));
const run = (over: Partial<RunState> = {}): RunState => ({ ...startRun({ tower: 1, seed: 5 }), ...over });

describe('relic data', () => {
  it('every pooled relic has data', () => {
    for (const id of [...TOWER_1_POOL.roostRelics, ...TOWER_1_POOL.toughRelics]) expect(isRelicId(id)).toBe(true);
    for (const def of Object.values(RELICS)) expect(def.rule).not.toMatch(/—/);
  });
});

describe('run-number relics', () => {
  it('Gold Star Sticker: +5 Feathers per win', () => {
    expect(finishMatch(run({ relics: ['gold-star-sticker'] }), 'match', 'win').feathers).toBe(35);
    expect(finishMatch(run({ relics: ['gold-star-sticker'] }), 'match', 'loss').feathers).toBe(15);
  });

  it('The Crumpled Draw Offer: one loss counts as a draw, then it is used up', () => {
    let r = finishMatch(run({ relics: ['crumpled-draw-offer'] }), 'match', 'loss');
    expect(r).toMatchObject({ composure: 3, feathers: 20, relics: [] });
    r = finishMatch(r, 'match', 'loss');
    expect(r.composure).toBe(2);
  });

  it('The Crumpled Draw Offer never saves a boss match', () => {
    const r = finishMatch(run({ relics: ['crumpled-draw-offer'] }), 'boss', 'loss');
    expect(r.status).toBe('lost');
  });

  it('Lunchbox: the first non-curse card costs 1 less', () => {
    const limits = TOWERS[1].limits;
    const crab = MODIFIER_IDS.crabRave;
    expect(loadoutPointsLeft([crab], limits)).toBe(5);
    expect(loadoutPointsLeft([crab], limits, ['lunchbox'])).toBe(6);
    expect(loadoutPointsLeft([MODIFIER_IDS.blessYou], limits, ['lunchbox'])).toBe(9);
    // Lava 3 + Crab 3 leaves 2; with the Lunchbox 3, so a 3-point card fits.
    const did = MODIFIER_IDS.didIDoThat;
    const input = { loadout: [MODIFIER_IDS.floorIsLava, crab, did], opponentIds: [], limits, implementedIds: built };
    expect(loadoutBlocker(did, [MODIFIER_IDS.floorIsLava, crab], input)).toMatch(/Over budget/);
    expect(loadoutBlocker(did, [MODIFIER_IDS.floorIsLava, crab], { ...input, relics: ['lunchbox'] })).toBeNull();
  });

  it('Toy Telescope and scouting show opponent cards', () => {
    expect(opponentCardsShown(run())).toBe(false);
    expect(opponentCardsShown(run({ relics: ['toy-telescope'] }))).toBe(true);
    const scouted = applyPerch(run(), 'scout');
    expect(opponentCardsShown(scouted)).toBe(true);
    expect(opponentCardsShown(clearScout(scouted))).toBe(false);
  });

  it('Crayon of Truth: boss effects are announced two rounds ahead', () => {
    expect(bossAnnounceLead(run())).toBe(1);
    expect(bossAnnounceLead(run({ relics: ['crayon-of-truth'] }))).toBe(2);
  });
});

describe('the Perch', () => {
  it('recovers 1 Composure, 2 with the Nap Mat, never past max', () => {
    expect(applyPerch(run({ composure: 1 }), 'recover').composure).toBe(2);
    expect(applyPerch(run({ composure: 1, relics: ['nap-mat'] }), 'recover').composure).toBe(3);
    expect(applyPerch(run({ composure: 2, relics: ['nap-mat'] }), 'recover').composure).toBe(3);
    expect(perchOptions(run()).find(o => o.choice === 'recover')!.blocker).toBe('Composure is full.');
  });

  it('removes a chosen curse', () => {
    const r = applyPerch(run({ loadout: [MODIFIER_IDS.blessYou, MODIFIER_IDS.gerald] }), 'removeCurse', MODIFIER_IDS.gerald);
    expect(r.loadout).toEqual([MODIFIER_IDS.blessYou]);
    expect(perchOptions(run()).find(o => o.choice === 'removeCurse')!.blocker).toBe('No curse to remove.');
  });

  it('an ended run cannot use the Perch', () => {
    const ended = endRun(run({ composure: 1 }), 'abandoned');
    expect(applyPerch(ended, 'recover')).toBe(ended);
  });

  it('ignores a curse id Viktor does not own', () => {
    const r = run({ loadout: [MODIFIER_IDS.blessYou] });
    expect(applyPerch(r, 'removeCurse', MODIFIER_IDS.gerald)).toBe(r);
  });

  it('with full Composure and no curse, only scouting is open', () => {
    expect(perchOptions(run()).filter(o => !o.blocker).map(o => o.choice)).toEqual(['scout']);
  });
});

describe('relic edge cases', () => {
  it('scouting lasts one match', () => {
    const scouted = applyPerch(run(), 'scout');
    expect(finishMatch(scouted, 'match', 'win').flags).not.toContain('scout-next');
  });

  it('the Draw Offer saves the run at Composure 1 and pays a Tough draw', () => {
    const r = finishMatch(run({ composure: 1, relics: ['crumpled-draw-offer', 'gold-star-sticker'] }), 'tough', 'loss');
    expect(r).toMatchObject({ status: 'active', composure: 1, feathers: 25, relics: ['gold-star-sticker'] });
  });

  it('Gold Star pays on a Tough win, not on a draw', () => {
    expect(finishMatch(run({ relics: ['gold-star-sticker'] }), 'tough', 'win').feathers).toBe(45);
    expect(finishMatch(run({ relics: ['gold-star-sticker'] }), 'match', 'draw').feathers).toBe(20);
  });

  it('the Lunchbox skips a 0-point card and is checked by validateLoadoutPicks', () => {
    const limits = TOWERS[1].limits;
    const zero = ALL_MODIFIERS.find(c => c.cost === 0 && built.has(c.id) && !isCurse(c.id))!.id;
    expect(loadoutPointsLeft([zero, MODIFIER_IDS.crabRave], limits, ['lunchbox'])).toBe(6);
    const picks = [MODIFIER_IDS.floorIsLava, MODIFIER_IDS.crabRave, MODIFIER_IDS.didIDoThat];
    const input = { loadout: picks, opponentIds: [], limits, implementedIds: built };
    expect(validateLoadoutPicks(picks, input).length).toBeGreaterThan(0);
    expect(validateLoadoutPicks(picks, { ...input, relics: ['lunchbox'] })).toEqual([]);
  });
});
