import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { MODIFIER_IDS } from '../modifiers/ids';
import { modifierRegistry } from '../modifiers/registry';
import { clearFlag, endRun, setFlag, startRun, type RunState } from './run';
import { applyChoice, choiceStatus, drawEvent, type StoryEvent } from './events';
import { ALL_TOWER_1_EVENTS, TOWER_1_EVENTS, TOWER_1_TEXT } from './tower1Events';
import { CORE_RELICS, TOWER_1_POOL } from './pools';

const built = new Set(modifierRegistry.getAll().map(def => def.id));
const run = (over: Partial<RunState> = {}): RunState => ({ ...startRun({ tower: 1, seed: 3 }), ...over });
const event = (id: string): StoryEvent => ALL_TOWER_1_EVENTS.find(e => e.id === id)!;

describe('Tower 1 event data', () => {
  it('has text for every scene, choice and reply', () => {
    for (const e of ALL_TOWER_1_EVENTS) {
      expect(TOWER_1_TEXT[e.scene]).toBeTruthy();
      for (const c of e.choices) {
        expect(TOWER_1_TEXT[c.text]).toBeTruthy();
        if (c.reply) expect(TOWER_1_TEXT[c.reply]).toBeTruthy();
      }
    }
  });

  it('only gives pool cards and known relics', () => {
    const relics = new Set<string>([...TOWER_1_POOL.toughRelics, ...CORE_RELICS]);
    for (const e of ALL_TOWER_1_EVENTS) for (const c of e.choices) for (const fx of c.effects) {
      if (fx.t === 'gainCard') expect(TOWER_1_POOL.cards).toContain(fx.id);
      if (fx.t === 'gainRelic') expect(relics.has(fx.id)).toBe(true);
    }
  });

  it('never offers an unbuilt card: such a choice is hidden', () => {
    const unbuilt = new Set([...built].filter(id => id !== MODIFIER_IDS.hatchery));
    const feed = event('bird-watching-window').choices.find(c => c.id === 'feed')!;
    expect(choiceStatus(run({ feathers: 50 }), feed, unbuilt).visible).toBe(false);
    expect(applyChoice(run({ feathers: 50 }), event('bird-watching-window'), 'feed', unbuilt).error).toBe('That choice is not offered.');
  });
});

describe('effects', () => {
  it('Gerald Wants In: let him in gives the curse and 30 Feathers', () => {
    const r = applyChoice(run(), event('gerald-wants-in'), 'let-in', built).run;
    expect(r.loadout).toContain(MODIFIER_IDS.gerald);
    expect(r.feathers).toBe(40);
  });

  it('a paid choice is greyed out without the Feathers', () => {
    const r = run({ feathers: 5 });
    const feed = event('gerald-wants-in').choices.find(c => c.id === 'feed')!;
    expect(choiceStatus(r, feed, built)).toEqual({ visible: true, blocker: 'Not enough Feathers.' });
    expect(applyChoice(r, event('gerald-wants-in'), 'feed', built).run).toBe(r);
  });

  it('Wash the wall is hidden without a curse and removes the chosen curse', () => {
    const wash = event('crayon-rules').choices.find(c => c.id === 'wash')!;
    expect(choiceStatus(run(), wash, built).visible).toBe(false);
    const cursed = run({ loadout: [MODIFIER_IDS.blessYou, MODIFIER_IDS.conscientiousObjector] });
    const r = applyChoice(cursed, event('crayon-rules'), 'wash', built, MODIFIER_IDS.conscientiousObjector).run;
    expect(r.loadout).toEqual([MODIFIER_IDS.blessYou]);
    expect(r.feathers).toBe(0);
  });

  it('Show and Tell: the Sicilian gives a seeded 2-point pool card', () => {
    const a = applyChoice(run(), event('show-and-tell'), 'sicilian', built).run;
    const b = applyChoice(run(), event('show-and-tell'), 'sicilian', built).run;
    expect(a.loadout).toEqual(b.loadout);
    expect(a.loadout).toHaveLength(1);
    expect(TOWER_1_POOL.cards).toContain(a.loadout[0]);
  });

  it('Composure choices stay within the max', () => {
    expect(applyChoice(run({ composure: 2 }), event('nap-time'), 'rest', built).run.composure).toBe(3);
  });

  it('Lost Property: the bent pawn gives a relic and a curse; full relics grey it out', () => {
    const r = applyChoice(run(), event('lost-property'), 'pawn', built).run;
    expect(r.relics).toEqual(['bent-pawn']);
    expect(r.loadout).toEqual([MODIFIER_IDS.blessYou]);
    expect(applyChoice(run({ relics: ['a', 'b', 'c'] }), event('lost-property'), 'pawn', built).error).toBe('Your relics are full.');
  });

  it('Margaret Is Watching: ignoring her sets the flag the boss reads', () => {
    expect(applyChoice(run(), event('margaret-is-watching'), 'ignore', built).run.flags).toContain('margaret-ignored');
  });

  it('Welcome: the long name asks for a card pick', () => {
    const result = applyChoice(run(), event('welcome-to-saturday-juniors'), 'grandmaster', built);
    expect(result.cardOffer).toHaveLength(3);
  });

  it('every choice of every event applies without error when affordable', () => {
    for (const e of ALL_TOWER_1_EVENTS) for (const c of e.choices) {
      const r = run({ feathers: 100, composure: 2, loadout: ['MOD-B001'] }); // a curse no event gives
      expect(applyChoice(r, e, c.id, built).error).toBeNull();
    }
  });
});

describe('drawEvent', () => {
  it('is seeded and avoids events already seen', () => {
    const [a] = drawEvent(run(), TOWER_1_EVENTS, []);
    const [b] = drawEvent(run(), TOWER_1_EVENTS, []);
    expect(a).toBe(b);
    const seen = TOWER_1_EVENTS.slice(1).map(e => e.id);
    expect(drawEvent(run(), TOWER_1_EVENTS, seen)[0]).toBe(TOWER_1_EVENTS[0]);
  });

  it('Margaret Is Watching only on floors 5 or 6, at most once', () => {
    for (let seed = 0; seed < 200; seed++) {
      for (const floor of [2, 3, 4]) expect(drawEvent(run({ rngState: seed }), TOWER_1_EVENTS, [], floor)[0]!.id).not.toBe('margaret-is-watching');
      expect(drawEvent(run({ rngState: seed }), TOWER_1_EVENTS, ['margaret-is-watching'], 5)[0]!.id).not.toBe('margaret-is-watching');
    }
    const all = TOWER_1_EVENTS.filter(e => e.id !== 'margaret-is-watching').map(e => e.id);
    expect(drawEvent(run(), TOWER_1_EVENTS, all, 6)[0]!.id).toBe('margaret-is-watching');
  });
});

describe('review fixes', () => {
  it('an ended run takes no choices and draws no events', () => {
    const ended = endRun(run(), 'abandoned');
    expect(applyChoice(ended, event('welcome-to-saturday-juniors'), 'grandmaster', built)).toEqual({ run: ended, cardOffer: null, error: 'The run is over.' });
    expect(drawEvent(ended, TOWER_1_EVENTS, [])).toEqual([null, ended]);
  });

  it('greys out a choice that would give a card or relic already owned', () => {
    const owned = run({ feathers: 50, loadout: [MODIFIER_IDS.monumentToGerald, MODIFIER_IDS.gerald] });
    const gerald = event('gerald-wants-in');
    expect(choiceStatus(owned, gerald.choices.find(c => c.id === 'feed')!, built).blocker).toBe('Already owned.');
    expect(choiceStatus(owned, gerald.choices.find(c => c.id === 'let-in')!, built).blocker).toBe('Already owned.');
    const held = run({ relics: ['margarets-feather'] });
    expect(choiceStatus(held, event('margaret-is-watching').choices.find(c => c.id === 'bow')!, built).blocker).toBe('Already held.');
  });

  it('hides a random-card or pick choice with nothing to give', () => {
    const none = new Set<string>();
    const sicilian = event('show-and-tell').choices.find(c => c.id === 'sicilian')!;
    expect(choiceStatus(run(), sicilian, none).visible).toBe(false);
    const grand = event('welcome-to-saturday-juniors').choices.find(c => c.id === 'grandmaster')!;
    expect(choiceStatus(run(), grand, none).visible).toBe(false);
  });

  it('greys out a Composure-only choice at full Composure', () => {
    const rest = event('nap-time').choices.find(c => c.id === 'rest')!;
    expect(choiceStatus(run(), rest, built).blocker).toBe('Composure is full.');
    expect(choiceStatus(run({ composure: 2 }), rest, built).blocker).toBeNull();
  });

  it('rejects removing a curse Viktor does not own', () => {
    const cursed = run({ loadout: [MODIFIER_IDS.blessYou] });
    expect(applyChoice(cursed, event('crayon-rules'), 'wash', built, MODIFIER_IDS.gerald).error).toBe('Not a curse in your loadout.');
  });

  it('clearFlag removes a flag', () => {
    expect(clearFlag(setFlag(run(), 'scout-next'), 'scout-next').flags).toEqual([]);
  });
});
