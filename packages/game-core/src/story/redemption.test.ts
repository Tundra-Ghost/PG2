import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { cleanTree, TREE_NODES, treeBlocker, treeBonuses } from './redemption';
import { newSession, recordContext, replayRun, stepRun, type RunRecord } from './session';
import { removeCurse, curseRemovalPrice } from './roost';
import { towerSettings } from './towers';
import { STARTER_RELICS_FLAG } from './run';
import { MODIFIER_IDS } from '../modifiers/ids';
import { fastForwardRun } from './devJump';
import { storyMatchSetup } from './verify';

const implemented = modifierRegistry.getAll().map(d => d.id);
const ctx = { implemented: new Set(implemented) };
const ALL = TREE_NODES.map(n => n.id);

describe('the Redemption Tree', () => {
  it('six nodes, 105 tokens in all', () => {
    expect(TREE_NODES).toHaveLength(6);
    expect(TREE_NODES.reduce((n, x) => n + x.cost, 0)).toBe(105);
  });

  it('a second node needs the first, enough Prestige, and is bought once', () => {
    expect(treeBlocker([], 100, 'deeper-pockets')).toMatch(/Needs Opening Theory/);
    expect(treeBlocker([], 9, 'opening-theory')).toMatch(/Needs 10 Prestige/);
    expect(treeBlocker([], 10, 'opening-theory')).toBeNull();
    expect(treeBlocker(['opening-theory'], 50, 'opening-theory')).toMatch(/Already/);
    expect(treeBlocker(['opening-theory'], 25, 'deeper-pockets')).toBeNull();
    expect(treeBlocker([], 99, 'nope')).toMatch(/No such/);
  });

  it('cleanTree keeps known ids once, in tree order', () => {
    expect(cleanTree(['familiar-faces', 'x', 'opening-theory', 'opening-theory'])).toEqual(['opening-theory', 'familiar-faces']);
    expect(cleanTree('junk')).toEqual([]);
  });

  it('no nodes give no bonuses, so old records replay the same', () => {
    expect(treeBonuses(1, [])).toEqual({});
  });

  it('bonuses per Tower', () => {
    expect(treeBonuses(5, ALL)).toEqual({ starterChoices: 4, budget: 1, composure: 4, curseDiscount: 10, feathers: 40, starterRelics: true });
    expect(treeBonuses(1, ['bread-in-pocket']).feathers).toBe(25);
  });
});

describe('the bonuses in a run', () => {
  const record = (tower: 1 | 3, owned: string[]): Pick<RunRecord, 'tower' | 'seed' | 'teachingMap' | 'bonuses'> => ({ tower, seed: 77, teachingMap: false, bonuses: treeBonuses(tower, owned) });

  it('Opening Theory offers 4 starting cards', () => {
    expect(newSession(record(1, []), ctx).pending).toMatchObject({ t: 'startPick' });
    const s = newSession(record(1, ['opening-theory']), ctx);
    expect(s.pending.t === 'startPick' && s.pending.offer).toHaveLength(4);
  });

  it('Thick Skin and Bread in Pocket set Composure and Feathers', () => {
    const s = newSession(record(3, ['thick-skin', 'bread-in-pocket']), ctx);
    expect(s.run.composure).toBe(4);
    expect(s.run.maxComposure).toBe(4);
    expect(s.run.feathers).toBe(towerSettings(3).startFeathers + 15);
  });

  it('Familiar Faces offers 2 relics after the starting card; one can be kept or both refused', () => {
    let s = newSession(record(3, ['bread-in-pocket', 'familiar-faces']), ctx);
    expect(s.run.flags).toContain(STARTER_RELICS_FLAG);
    const card = s.pending.t === 'startPick' ? s.pending.offer[0] : '';
    s = stepRun(s, { t: 'start', cardId: card }, ctx).session;
    expect(s.pending.t).toBe('relic');
    const offer = s.pending.t === 'relic' ? s.pending.offer : [];
    expect(offer).toHaveLength(2);
    const kept = stepRun(s, { t: 'relic', relicId: offer[0] }, ctx).session;
    expect(kept.run.relics).toEqual([offer[0]]);
    expect(kept.pending.t).toBe('map');
    expect(stepRun(s, { t: 'relic', relicId: null }, ctx).session.pending.t).toBe('map');
  });

  it('Deeper Pockets and Sweeping Up are kept on the run', () => {
    const s = newSession(record(1, ['opening-theory', 'deeper-pockets', 'thick-skin', 'sweeping-up']), ctx);
    expect(s.run.bonusBudget).toBe(1);
    expect(s.run.curseDiscount).toBe(10);
    const run = { ...s.run, loadout: [MODIFIER_IDS.blessYou], feathers: 100 };
    const out = removeCurse(run, MODIFIER_IDS.blessYou, run.curseDiscount);
    expect(typeof out === 'string' ? out : 100 - out.feathers).toBe(curseRemovalPrice(run) - 10);
  });

  it("Deeper Pockets adds 1 to every match's loadout budget", () => {
    const base: RunRecord = { version: 2, id: 'r', tower: 1, seed: 21, teachingMap: false, bonuses: {}, implemented, actions: [] };
    const budgetAt = (rec: RunRecord) => {
      const { session } = fastForwardRun(rec, 1);
      const go = stepRun(session, { t: 'go', nodeId: session.map.floors[0][0].id }, recordContext(rec)).session;
      return storyMatchSetup(go, rec)?.input.limits.budget;
    };
    const plain = budgetAt(base);
    expect(plain).toBe(towerSettings(1).limits.budget);
    expect(budgetAt({ ...base, bonuses: treeBonuses(1, ['opening-theory', 'deeper-pockets']) })).toBe(plain! + 1);
  });

  it('a record with bonuses replays to the same run', () => {
    const rec: RunRecord = { version: 2, id: 'r', tower: 1, seed: 9, teachingMap: false, bonuses: treeBonuses(1, ALL), implemented, actions: [] };
    const s = newSession(rec, ctx);
    const card = s.pending.t === 'startPick' ? s.pending.offer[3] : '';
    const actions = [{ t: 'start' as const, cardId: card }];
    expect(replayRun({ ...rec, actions }).session.run).toEqual(stepRun(s, actions[0], ctx).session.run);
  });
});
