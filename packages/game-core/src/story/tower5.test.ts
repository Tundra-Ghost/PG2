import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { ALL_MODIFIERS } from '../modifiers/data';
import { modifierRegistry } from '../modifiers/registry';
import { MODIFIER_IDS } from '../modifiers/ids';
import { TIMED_EVENT_CARDS } from '../modifiers/definitions/crystal-ball';
import { pickBlocker } from '../draft/rules';
import { generateMap, validateMap } from './map';
import { chessEngine } from '../engine/ChessEngine';
import { botSlipMove } from '../engine/bot';
import { storyBotMove } from './botMove';
import {
  MAGNUS_GATE_DEPTH,
  MAGNUS_GATE_SLIP,
  MAGNUS_ID,
  OLD_FRIENDS,
  TOWER_5_FLOOR_ASIDES,
  TOWER_5_NPCS,
  WAS_THERE_ID,
  margaretOnMap,
  tower5Opponent,
  tower5Opponents,
} from './tower5Npcs';
import { ALL_TOWER_5_EVENTS, BREAD_AT_DOOR_EVENT, MARGARET_ON_MAP_FLAG, TOWER_5_EVENTS, TOWER_5_SUBS, TOWER_5_TEXT, WAS_THERE_FLAG } from './tower5Events';
import { TOWER_5_POOL, TOWER_5_PRICES } from './pools';
import { bossAnnounceLead, applyPerch, opponentCardsShown, RELICS } from './relics';
import { applyChoice, drawEvent } from './events';
import { cardRewardOffer, inviteFlock, rollRoostStock } from './roost';
import { addCard, addRelic, finishMatch, isCurse, madness, startRun, type RunState } from './run';
import { newSession, stepRun, type RunRecord, type RunSession } from './session';
import { STORY_MATCH_LINES, STORY_MATCH_SUBS } from './matchLines';
import { storyLineText } from './tower1Npcs';
import { simulateStoryRun } from './simulate';
import { storyMatchSetup, verifyStoryRun } from './verify';

const built = new Set(modifierRegistry.getAll().map(def => def.id));
const ctx = { implemented: built };
const card = (id: string) => ALL_MODIFIERS.find(c => c.id === id)!;
const run = (over: Partial<RunState> = {}): RunState => ({ ...startRun({ tower: 5, seed: 5 }), ...over });
const event = (id: string) => ALL_TOWER_5_EVENTS.find(e => e.id === id)!;
const record: RunRecord = { version: 2, id: 't5', tower: 5, seed: 777, teachingMap: false, bonuses: {}, implemented: [...built], actions: [] };
const curses = ALL_MODIFIERS.filter(c => isCurse(c.id) && built.has(c.id)).map(c => c.id);

describe('Tower 5 data', () => {
  it('the pool is every card, offered by Tier weight; rewards never offer a curse below Madness 51', () => {
    expect(TOWER_5_POOL.cards.length).toBe(ALL_MODIFIERS.length);
    expect(TOWER_5_POOL.tierWeights).toEqual({ B: 45, A: 40, S: 15 });
    const tiers = { S: 0, A: 0, B: 0 };
    for (let seed = 0; seed < 400; seed++) {
      const [offer] = cardRewardOffer(run({ seed, rngState: seed }), built);
      expect(offer.length).toBe(3);
      for (const id of offer) {
        expect(isCurse(id)).toBe(false);
        expect(built.has(id)).toBe(true);
        tiers[card(id).tier]++;
      }
    }
    const total = tiers.S + tiers.A + tiers.B;
    expect(tiers.S / total).toBeGreaterThan(0.1);
    expect(tiers.S / total).toBeLessThan(0.2);
    expect(tiers.B / total).toBeGreaterThan(0.38);
  });

  it('at Madness 51+, one card in each reward is a curse, and taking it pays 15 Feathers', () => {
    const cursed = [...curses].sort((a, b) => card(b).curseLevel - card(a).curseLevel).slice(0, 3);
    const mad = run({ loadout: cursed });
    expect(madness(mad.loadout)).toBeGreaterThanOrEqual(51);
    const [offer] = cardRewardOffer(mad, built);
    expect(offer.filter(isCurse).length).toBe(1);
    const s: RunSession = { ...newSession(record, ctx), run: mad, pending: { t: 'reward', offer, relicOffer: null, skipPays: true } };
    expect(cardRewardOffer(mad, built, 3, undefined, undefined, ['S'])[0].filter(isCurse)).toHaveLength(0);
    const curse = offer.find(isCurse)!;
    const after = stepRun(s, { t: 'reward', cardId: curse }, ctx).session.run;
    expect(after.feathers).toBe(mad.feathers + 15);
    expect(after.loadout).toContain(curse);
  });

  it('the Bread Stall prices, and Invite the Flock: a random curse rated 1 to 3 for 30 Feathers', () => {
    expect(TOWER_5_PRICES.cardByCost).toEqual({ 1: 20, 2: 28, 3: 36, 4: 44, 5: 52 });
    expect(TOWER_5_PRICES).toMatchObject({ relic: 50, curseRemoval: 35, curseRemovalStep: 10, composure: 40, sell: 10, invite: 30 });
    const out = inviteFlock(run({ feathers: 0 }), built);
    if (typeof out === 'string') throw new Error(out);
    expect(out.feathers).toBe(30);
    expect(out.loadout.filter(isCurse)).toHaveLength(1);
    expect([1, 2, 3]).toContain(card(out.loadout[0]).curseLevel);
    expect(inviteFlock(startRun({ tower: 4, seed: 1 }), built)).toBe('This shop does not invite the Flock.');
    for (let seed = 0; seed < 40; seed++) {
      const [stock] = rollRoostStock(startRun({ tower: 5, seed }), built);
      expect(stock.cards.length).toBe(3);
      for (const c of stock.cards) expect(isCurse(c.id)).toBe(false);
    }
  });

  it('relics: every one named exists; Ballot Box warns early; the Scoresheet adds Composure; the Whistle scouts further', () => {
    for (const id of [...TOWER_5_POOL.roostRelics, ...TOWER_5_POOL.toughRelics, 'ballot-box', 'margarets-name-tag']) expect(RELICS[id as keyof typeof RELICS], id).toBeDefined();
    expect(bossAnnounceLead(run({ relics: ['ballot-box'] }))).toBe(2);
    const sheet = addRelic(run({ composure: 2 }), 'viktors-old-scoresheet');
    expect(sheet.maxComposure).toBe(4);
    expect(sheet.composure).toBe(3);
    let scouted = applyPerch(run({ relics: ['pigeon-whistle'] }), 'scout');
    for (let i = 0; i < 3; i++) {
      expect(opponentCardsShown(scouted), `match ${i + 1}`).toBe(true);
      scouted = finishMatch(scouted, 'match', 'win');
    }
    expect(opponentCardsShown(scouted)).toBe(false);
    const tagged = addRelic(run({ composure: 1 }), 'margarets-name-tag');
    expect(tagged.composure).toBe(2);
    expect(applyPerch(tagged, 'recover').composure).toBe(3);
    expect(applyPerch({ ...tagged, flags: ['name-tag-used'] }, 'recover').composure).toBe(3);
  });

  it('the Birdseed Pouch pays 15 each time the Madness state changes', () => {
    const r = run({ relics: ['birdseed-pouch'], feathers: 0 });
    const three = curses.find(id => card(id).curseLevel === 3)!;
    const cursed = addCard(r, three);
    expect(cursed.feathers).toBe(15);
    expect(addCard(r, MODIFIER_IDS.theBirds).feathers).toBe(0);
  });
});

describe('Tower 5 map', () => {
  it('valid for 300 seeds; floor 1 is Brother Pip and Sister Crumb; Magnus guards floor 8; Old Friends on floor 12; never Overgrown and Masked at once', () => {
    let overgrown = 0;
    let masked = 0;
    for (let seed = 0; seed < 300; seed++) {
      const map = generateMap(5, seed);
      expect(validateMap(map), String(seed)).toEqual([]);
      expect(map.floors[0].map(n => n.content)).toEqual(['npc:brother-pip', 'npc:sister-crumb']);
      expect(map.floors[7].map(n => n.content ?? null)).toEqual([MAGNUS_ID, null]);
      expect(map.floors[11].every(n => n.content === OLD_FRIENDS)).toBe(true);
      for (const n of map.floors.flat()) {
        expect(n.overgrown && n.masked).toBeFalsy();
        if (n.overgrown) overgrown++;
        if (n.masked) masked++;
      }
    }
    expect(overgrown).toBeGreaterThan(0);
    expect(masked).toBeGreaterThan(0);
  });
});

describe('Tower 5 NPCs', () => {
  it('every fixed loadout is built and passes the draft conflict checks', () => {
    for (const npc of TOWER_5_NPCS) {
      const cards = npc.cards.filter(id => !id.startsWith('BOSS-'));
      expect(cards.length, npc.id).toBeGreaterThan(0);
      cards.forEach((id, i) => {
        expect(built.has(id), `${npc.id} ${id}`).toBe(true);
        expect(pickBlocker(card(id), cards.slice(0, i), [], built, 'x', { unlimited: true }), `${npc.id} ${id}`).toBeNull();
      });
    }
  });

  it('Magnus runs on the Magnus bot; Old Friends never slip; floor 1 are gentle', () => {
    const by = (id: string) => TOWER_5_NPCS.find(n => n.id === id)!;
    expect(by(MAGNUS_ID).bot).toBe('magnus');
    for (const id of ['npc:margaret-old-friends', 'npc:folio-old-friends', 'npc:basil-old-friends', 'npc:envoy-old-friends']) expect(by(id)).toMatchObject({ bot: 'pigeon', depth: 2, slip: 0 });
    expect(by('npc:brother-pip')).toMatchObject({ depth: 1, slip: 0.1 });
    expect(by('npc:folio-old-friends').cards).toEqual([MODIFIER_IDS.forgiveMe, MODIFIER_IDS.heavyIsTheCrown]);
  });

  it('each opponent once per map while the pool lasts; floor limits hold; Margaret is never both a Tough Match and an Old Friend', () => {
    for (let seed = 0; seed < 150; seed++) {
      const map = generateMap(5, seed);
      const who = tower5Opponents(map, seed);
      const matches = map.floors.flat().filter(n => n.type === 'match' && !n.content).map(n => who.get(n.id)!);
      const toughs = map.floors.flat().filter(n => n.type === 'tough' && !n.content).map(n => who.get(n.id)!);
      const met = [...matches, ...toughs];
      if (met.length <= 8) expect(new Set(met).size).toBe(met.length);
      const ids = [...who.values()];
      expect(ids.includes('npc:margaret-sanctum') && ids.includes('npc:margaret-old-friends')).toBe(false);
      const friends = map.floors[11].map(n => who.get(n.id));
      expect(new Set(friends).size).toBe(2);
      for (const n of map.floors.flat()) {
        if (n.type !== 'match' && n.type !== 'tough') continue;
        const npc = tower5Opponent(n, seed, map)!;
        expect(npc, n.id).toBeTruthy();
        if (n.floor < 5) expect(npc.id).not.toBe('npc:hildegard-plume');
        if (n.floor < 4) expect(npc.id).not.toBe('npc:feral-choir');
        if (n.type === 'tough' && !n.content) expect(npc.id).not.toBe(MAGNUS_ID);
      }
      expect(newSession({ ...record, seed }, ctx).run.flags.includes(MARGARET_ON_MAP_FLAG)).toBe(margaretOnMap(map, seed));
    }
  });

  it('pigeons only coo; with Subtitles on they show their meaning, Viktor coos nonsense and they are jarred', () => {
    const lines = [...TOWER_5_NPCS.flatMap(n => [...n.intro, ...(n.onLose ?? []), ...(n.onWin ?? [])]), ...Object.values(TOWER_5_FLOOR_ASIDES).flat()];
    const ids = lines.map(l => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of lines) {
      if (l.sub === undefined) continue;
      if (l.speaker === 'Viktor') {
        // To himself, or (at the very end) one real coo.
        expect(l.text.startsWith('(to himself)') || /Coo\.$/.test(l.text), l.id).toBe(true);
        expect(l.sub, l.id).toMatch(/Coo/);
      } else {
        expect(l.text, l.id).toMatch(/coo/i);
        expect(l.sub, l.id).toMatch(/\[.+\]$/);
      }
      if (l.subsOnly) expect(storyLineText(l, false)).toBeNull();
    }
    const pip = TOWER_5_NPCS.find(n => n.id === 'npc:brother-pip')!;
    expect(pip.intro.map(l => storyLineText(l, false)).filter(Boolean).length).toBeLessThan(pip.intro.map(l => storyLineText(l, true)).filter(Boolean).length);
    for (const l of Object.values(TOWER_5_FLOOR_ASIDES).flat()) expect(l.sub).toBeUndefined();
  });

  it('every coo opponent has in-match lines, and the subtitled lines match them one for one', () => {
    for (const npc of TOWER_5_NPCS.filter(n => n.intro.some(l => l.sub))) {
      const off = STORY_MATCH_LINES[npc.id];
      const on = STORY_MATCH_SUBS[npc.id];
      expect(off, npc.id).toBeDefined();
      for (const key of Object.keys(off!) as (keyof typeof off)[]) {
        expect(on?.[key]?.length, `${npc.id} ${key}`).toBe(off![key]!.length);
        on![key]!.forEach((s, i) => expect(s.startsWith(off![key]![i]), `${npc.id} ${key}`).toBe(true));
      }
    }
  });
});

describe('Tower 5 events', () => {
  it('have text; subtitled text only for lines that coo', () => {
    for (const e of ALL_TOWER_5_EVENTS) {
      expect(TOWER_5_TEXT[e.scene], e.scene).toBeDefined();
      for (const c of e.choices) {
        expect(TOWER_5_TEXT[c.text], c.text).toBeDefined();
        if (c.reply) expect(TOWER_5_TEXT[c.reply], c.reply).toBeDefined();
        for (const fx of c.effects) if (fx.t === 'gainCard') expect(built.has(fx.id), fx.id).toBe(true);
        for (const fx of c.effects) if (fx.t === 'gainRelic') expect(RELICS[fx.id as keyof typeof RELICS], fx.id).toBeDefined();
      }
    }
    for (const [id, text] of Object.entries(TOWER_5_SUBS)) {
      expect(TOWER_5_TEXT[id], id).toBeDefined();
      expect(text, id).toMatch(/coo/i);
      expect(text, id).toMatch(/\[/);
    }
  });

  it('the first run meets Bread at the Door on floor 2', () => {
    const s = newSession({ ...record, teachingMap: true }, ctx);
    expect(s.map.floors[1][0]).toMatchObject({ type: 'event', content: BREAD_AT_DOOR_EVENT.id });
  });

  it('The Forecast always gives Crystal Ball a partner', () => {
    const out = applyChoice(run(), event('the-forecast'), 'trust', built);
    expect(out.error).toBeNull();
    expect(out.run.loadout).toContain(MODIFIER_IDS.crystalBall);
    expect(out.run.loadout.some(id => TIMED_EVENT_CARDS.includes(id))).toBe(true);
  });

  it('The Council and the Department give the cards they say', () => {
    const yes = applyChoice(run(), event('the-council-meets'), 'yes', built).run;
    expect(yes.loadout.filter(id => !isCurse(id)).every(id => ['A', 'S'].includes(card(id).tier))).toBe(true);
    expect(yes.loadout.filter(isCurse).every(id => [1, 2].includes(card(id).curseLevel))).toBe(true);
    const climb = applyChoice(run(), event('department-of-perches'), 'climb', built).run;
    expect(climb.composure).toBe(2);
    expect(card(climb.loadout[0]).tier).toBe('A');
  });

  it('A Letter from Wren is never drawn while Margaret is on the map', () => {
    for (let i = 0; i < 40; i++) {
      const [e] = drawEvent(run({ rngState: i, flags: [MARGARET_ON_MAP_FLAG] }), TOWER_5_EVENTS, TOWER_5_EVENTS.filter(x => x.id !== 'a-letter-from-wren').map(x => x.id), 3);
      expect(e?.id).not.toBe('a-letter-from-wren');
    }
  });

  it('The Pigeon Who Was There turns the next node into a Tough Match against it; a win offers the Ballot Box', () => {
    let s = newSession(record, ctx);
    s = { ...s, run: { ...s.run, flags: [...s.run.flags, WAS_THERE_FLAG], floor: 2, loadout: [MODIFIER_IDS.holdMyBread] }, at: s.map.floors[0][0].id, pending: { t: 'map' } };
    const to = s.map.floors[0][0].next[0];
    s = stepRun(s, { t: 'go', nodeId: to }, ctx).session;
    expect(s.pending.t).toBe('match');
    if (s.pending.t !== 'match') return;
    expect(s.pending.node).toMatchObject({ type: 'tough', content: WAS_THERE_ID });
    expect(s.run.flags).not.toContain(WAS_THERE_FLAG);
    const won = stepRun(s, { t: 'match', result: 'win' }, ctx).session;
    expect(won.pending.t).toBe('reward');
    if (won.pending.t !== 'reward') return;
    expect(won.run.relics).toContain('ballot-box');
    expect(won.run.feathers).toBe(s.run.feathers + 35);
  });
});

describe('Tower 5 runs', () => {
  it('an Old Friends win pays 30 Feathers and 1 Composure', () => {
    let s = newSession(record, ctx);
    const node = s.map.floors[11][0];
    s = { ...s, run: { ...s.run, floor: 12, composure: 2, loadout: [MODIFIER_IDS.holdMyBread] }, pending: { t: 'match', node, seed: 1 } };
    const won = stepRun(s, { t: 'match', result: 'win' }, ctx).session;
    expect(won.run.feathers).toBe(s.run.feathers + 30);
    expect(won.run.composure).toBe(3);
  });

  it('Magnus pays 50 Feathers and the gatekeeper Prestige', () => {
    let s = newSession(record, ctx);
    const node = s.map.floors[7][0];
    s = { ...s, run: { ...s.run, floor: 8, loadout: [MODIFIER_IDS.holdMyBread] }, pending: { t: 'match', node, seed: 1 } };
    const won = stepRun(s, { t: 'match', result: 'win' }, ctx).session;
    expect(won.run.feathers).toBe(s.run.feathers + 50);
    expect(won.run.flags).toContain('gatekeeper-won');
  });

  it('a simulated run up to the boss replays on the server', () => {
    const sim = simulateStoryRun(record);
    const v = verifyStoryRun(JSON.parse(JSON.stringify(sim.record)));
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.matches.length).toBeGreaterThan(0);
  }, 300_000);
});

describe('Tower 5 boss in the run', () => {
  it('the boss is the Flock with The Birds and The Vote; Viktor is White and may not bring The Birds; a whole run replays', () => {
    let s = newSession(record, ctx);
    const node = s.map.floors[14][0];
    s = { ...s, run: { ...s.run, floor: 15 }, pending: { t: 'match', node, seed: 3 } };
    const setup = storyMatchSetup(s, record)!;
    expect(setup.npc.id).toBe('npc:flock');
    expect(setup.viktor).toBe('white');
    expect(setup.opponentCards).toEqual([MODIFIER_IDS.theBirds, 'BOSS-flock']);
    expect(setup.input.bossBlocks?.ids).toContain(MODIFIER_IDS.theBirds);
    const sim = simulateStoryRun({ ...record, seed: 4321 });
    expect(sim.session.pending.t).toBe('over');
    const v = verifyStoryRun(JSON.parse(JSON.stringify(sim.record)));
    expect(v.ok).toBe(true);
  }, 300_000);
});

describe('Magnus, the Tower 5 gatekeeper: a fair fight', () => {
  it('plays at a fixed depth with a seeded slip, the same on every device and replay', () => {
    const magnus = TOWER_5_NPCS.find(npc => npc.id === MAGNUS_ID)!;
    expect(magnus.bot).toBe('magnus');
    expect(magnus.depth).toBe(MAGNUS_GATE_DEPTH);
    expect(magnus.slip).toBe(MAGNUS_GATE_SLIP);
    expect(MAGNUS_GATE_SLIP).toBeGreaterThan(0);
    expect(MAGNUS_GATE_SLIP).toBeLessThan(0.5);
  });

  it('slips on about the set share of moves, and a replay slips the same way', () => {
    const settings = { bot: 'magnus' as const, depth: 1, slip: MAGNUS_GATE_SLIP, timeBudgetMs: Infinity };
    let slips = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const state = { ...chessEngine.getInitialState(), prngSeed: seed };
      const move = storyBotMove(state, 'white', settings)!;
      expect(storyBotMove(state, 'white', settings)).toEqual(move);
      if (botSlipMove(state, 'white', MAGNUS_GATE_SLIP)) slips++;
    }
    expect(slips).toBeGreaterThan(200 * MAGNUS_GATE_SLIP * 0.6);
    expect(slips).toBeLessThan(200 * MAGNUS_GATE_SLIP * 1.4);
  });
});
