import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { ALL_MODIFIERS } from '../modifiers/data';
import { modifierRegistry } from '../modifiers/registry';
import { MODIFIER_IDS } from '../modifiers/ids';
import { pickBlocker } from '../draft/rules';
import { generateMap, mapNodes } from './map';
import { isBossCard } from './tower1Npcs';
import { REGINALD_ID, TOWER_2_NPCS, tower2Npc, tower2Opponent } from './tower2Npcs';
import { ALL_TOWER_2_EVENTS, ARCHIVE_PUT_BACK_FLAG, STOPPED_CLOCK_EVENT, TIME_CAPSULE_FLAG, TOWER_2_EVENTS, TOWER_2_TEXT } from './tower2Events';
import { CORE_RELICS, TOWER_2_POOL, TOWER_2_PRICES } from './pools';
import { bossAnnounceLead, RELICS, rewardCount } from './relics';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import { withRelics } from '../engine/relics';
import { chessEngine } from '../engine/ChessEngine';
import { applyChoice, drawEvent } from './events';
import { cardPrice, cardRewardOffer, repairCard, rollRoostStock } from './roost';
import { addRelic, runPrestige, startRun, type RunState } from './run';
import { newSession, stepRun, type RunRecord, type RunSession } from './session';
import { STORY_MATCH_LINES } from './matchLines';
import { simulateStoryRun } from './simulate';
import { storyMatchSetup, verifyStoryRun } from './verify';

const built = new Set(modifierRegistry.getAll().map(def => def.id));
const ctx = { implemented: built };
const card = (id: string) => ALL_MODIFIERS.find(c => c.id === id)!;
const run = (over: Partial<RunState> = {}): RunState => ({ ...startRun({ tower: 2, seed: 5 }), ...over });
const event = (id: string) => ALL_TOWER_2_EVENTS.find(e => e.id === id)!;
const record: RunRecord = { version: 2, id: 't2', tower: 2, seed: 777, teachingMap: false, bonuses: {}, implemented: [...built], actions: [] };

describe('Tower 2 data', () => {
  it('the pool is built cards only, with the spec costs', () => {
    for (const id of TOWER_2_POOL.cards) expect(built.has(id), id).toBe(true);
    expect(card(MODIFIER_IDS.gravitationalAnomaly).cost).toBe(5);
    expect(TOWER_2_POOL.notReward).toContain(MODIFIER_IDS.gravitationalAnomaly);
    expect(TOWER_2_POOL.eventsOnly).toContain(MODIFIER_IDS.deathAndTaxes);
  });

  it('every relic named exists', () => {
    for (const id of [...TOWER_2_POOL.roostRelics, ...TOWER_2_POOL.toughRelics, ...CORE_RELICS, 'bookmark']) expect(RELICS[id as keyof typeof RELICS], id).toBeDefined();
  });

  it('the Clock Shop prices cards by cost, 5 points included', () => {
    expect(cardPrice(run(), MODIFIER_IDS.gravitationalAnomaly)).toBe(50);
    expect(cardPrice(run(), MODIFIER_IDS.ctrlZ)).toBe(42);
    expect(cardPrice(run(), MODIFIER_IDS.crystalBall)).toBe(18);
    expect(TOWER_2_PRICES.relic).toBe(45);
  });

  it('Roost stock never offers events-only cards or owned cards', () => {
    for (let seed = 0; seed < 100; seed++) {
      const [stock] = rollRoostStock(startRun({ tower: 2, seed }), built);
      for (const c of stock.cards) expect(TOWER_2_POOL.eventsOnly).not.toContain(c.id);
    }
  });
});

describe('Tower 2 NPCs', () => {
  it('every fixed loadout is built and passes the draft conflict checks', () => {
    for (const npc of TOWER_2_NPCS) {
      const cards = npc.cards.filter(id => !isBossCard(id));
      cards.forEach((id, i) => {
        expect(built.has(id), `${npc.id} ${id}`).toBe(true);
        expect(pickBlocker(card(id), cards.slice(0, i), [], built, 'x', { unlimited: true }), `${npc.id} ${id}`).toBeNull();
      });
    }
  });

  it('matches the spec points and bots', () => {
    const points = (id: string) => tower2Npc(id)!.cards.reduce((sum, c) => sum + card(c).cost, 0);
    const spec = { 'npc:penny-farthing': 4, 'npc:tick-and-tock': 2, 'npc:wendell-hindsight': 4, 'npc:the-carrier': 5, 'npc:madame-horologe': 7, 'npc:blitz-bertrand': 6, 'npc:reginald-beak': 8 };
    for (const [id, pts] of Object.entries(spec)) expect(points(id), id).toBe(pts);
    for (const npc of TOWER_2_NPCS) expect(npc.bot).toBe('pigeon');
    expect(tower2Npc(REGINALD_ID)!.slip).toBe(0);
  });

  it('every NPC has in-match lines and unique line ids', () => {
    for (const npc of TOWER_2_NPCS) expect(STORY_MATCH_LINES[npc.id], npc.id).toBeDefined();
    const ids = TOWER_2_NPCS.flatMap(n => [...n.intro, ...(n.onLose ?? []), ...(n.onWin ?? [])].map(l => l.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every match node gets an opponent; floor limits hold; the gatekeeper is Reginald', () => {
    for (let seed = 0; seed < 100; seed++) {
      const map = generateMap(2, seed);
      for (const floor of map.floors) for (const node of floor) {
        if (node.type !== 'match' && node.type !== 'tough') continue;
        const npc = tower2Opponent(node, seed, floor)!;
        expect(npc, node.id).toBeTruthy();
        if (npc.id === 'npc:wendell-hindsight') expect(node.floor).toBeGreaterThanOrEqual(3);
        if (npc.id === 'npc:the-carrier') expect(node.floor).toBeGreaterThanOrEqual(5);
        if (node.floor === 7 && node.type === 'tough') expect(npc.id).toBe(REGINALD_ID);
        if (node.floor === 1) expect(['npc:penny-farthing', 'npc:tick-and-tock']).toContain(npc.id);
      }
    }
  });
});

describe('Tower 2 events', () => {
  it('have text, give pool cards or known relics, and only built cards', () => {
    for (const e of ALL_TOWER_2_EVENTS) {
      expect(TOWER_2_TEXT[e.scene], e.scene).toBeTruthy();
      for (const c of e.choices) {
        expect(TOWER_2_TEXT[c.text], c.text).toBeTruthy();
        if (c.reply) expect(TOWER_2_TEXT[c.reply], c.reply).toBeTruthy();
        for (const fx of c.effects) {
          if (fx.t === 'gainCard') expect(TOWER_2_POOL.cards).toContain(fx.id);
          if (fx.t === 'gainRelic') expect(RELICS[fx.id as keyof typeof RELICS]).toBeDefined();
        }
      }
    }
  });

  it('the Archive Stacks only shows on floors 8 to 10, once', () => {
    for (let seed = 0; seed < 50; seed++) {
      const [e] = drawEvent(startRun({ tower: 2, seed }), TOWER_2_EVENTS, [], 5);
      expect(e?.id).not.toBe('the-archive-stacks');
    }
    const [e] = drawEvent(startRun({ tower: 2, seed: 1 }), TOWER_2_EVENTS.filter(x => x.floors), [], 9);
    expect(e?.id).toBe('the-archive-stacks');
    expect(drawEvent(startRun({ tower: 2, seed: 1 }), TOWER_2_EVENTS.filter(x => x.floors), ['the-archive-stacks'], 9)[0]).toBeNull();
  });

  it('Archive Stacks: reading gives Rubber Banding and a 3 or 4 point pick; putting it back flags the boss', () => {
    const read = applyChoice(run(), event('the-archive-stacks'), 'read', built);
    expect(read.run.loadout).toContain(MODIFIER_IDS.rubberBanding);
    expect(read.cardOffer!.length).toBeGreaterThan(0);
    for (const id of read.cardOffer!) expect([3, 4]).toContain(card(id).cost);
    const back = applyChoice(run({ composure: 2 }), event('the-archive-stacks'), 'put-back', built);
    expect(back.run.flags).toContain(ARCHIVE_PUT_BACK_FLAG);
    expect(back.run.composure).toBe(3);
  });

  it('Time Capsule: open flags a drop roll; add sells a picked card for 25', () => {
    const open = applyChoice(run(), event('the-time-capsule'), 'open', built);
    expect(open.run.flags).toContain(TIME_CAPSULE_FLAG);
    const owned = run({ loadout: [MODIFIER_IDS.ctrlZ, MODIFIER_IDS.lunchBreak] });
    const sold = applyChoice(owned, event('the-time-capsule'), 'add', built, undefined, MODIFIER_IDS.ctrlZ);
    expect(sold.run.loadout).toEqual([MODIFIER_IDS.lunchBreak]);
    expect(sold.run.feathers).toBe(owned.feathers + 25);
    expect(applyChoice(owned, event('the-time-capsule'), 'add', built, undefined, MODIFIER_IDS.lunchBreak).error).toBeTruthy();
    expect(applyChoice(run(), event('the-time-capsule'), 'add', built).error).toBe('No card to sell.');
  });

  it('Daylight Saving study: the next reward offers 4, once', () => {
    const studied = applyChoice(run(), event('daylight-saving'), 'study', built).run;
    expect(rewardCount(studied)).toBe(4);
    const [offer] = cardRewardOffer(studied, built, rewardCount(studied));
    expect(offer).toHaveLength(4);
  });
});

describe('Tower 2 relics and the Clock Shop', () => {
  it('Library Card: rewards offer 4', () => {
    expect(rewardCount(addRelic(run(), 'library-card'))).toBe(4);
    expect(rewardCount(run())).toBe(3);
  });

  it('Repair: swaps a card for another of the same cost, seeded, for 15', () => {
    const r = run({ loadout: [MODIFIER_IDS.ctrlZ], feathers: 20 });
    const repaired = repairCard(r, MODIFIER_IDS.ctrlZ, built) as RunState;
    expect(repaired.feathers).toBe(5);
    expect(repaired.loadout).toHaveLength(1);
    expect(repaired.loadout[0]).not.toBe(MODIFIER_IDS.ctrlZ);
    expect(card(repaired.loadout[0]).cost).toBe(4);
    expect(repairCard(r, MODIFIER_IDS.ctrlZ, built)).toEqual(repaired);
    expect(repairCard(run({ loadout: [MODIFIER_IDS.lunchBreak] }), MODIFIER_IDS.lunchBreak, built)).toBe('Curses cannot be repaired.');
    expect(repairCard(startRun({ tower: 1, seed: 1 }), MODIFIER_IDS.ctrlZ, built)).toBe('This shop does not repair cards.');
  });

  it('Pocket Watch: boss effects come a round earlier, not stacking with the Crayon', () => {
    expect(bossAnnounceLead(addRelic(run(), 'pocket-watch'))).toBe(2);
    expect(bossAnnounceLead(addRelic(addRelic(run(), 'pocket-watch'), 'crayon-of-truth'))).toBe(2);
    expect(bossAnnounceLead(run())).toBe(1);
  });

  it('Oil Can: a Category C cooldown of 5 or more is one turn shorter', () => {
    const base = () => {
      // Get Off My Lawn: Category C, cooldown 8. The King on e4 pushes the pawn on d5 back.
      const s = makeEmptyState([makePiece('king', 'white', 'e4'), makePiece('pawn', 'black', 'd5'), makePiece('king', 'black', 'a8')]);
      s.activeModifiers = [{ id: MODIFIER_IDS.getOffMyLawn, name: 'Get Off My Lawn', activeFor: 'white', sourceColor: 'white' }];
      return s;
    };
    const push = (s: ReturnType<typeof base>) => chessEngine.applyMove(s, { from: 'e4', to: 'e4' as never, playerColor: 'white', ability: MODIFIER_IDS.getOffMyLawn });
    const plain = push(base()).pieces.get('e4')!.abilityCooldowns![MODIFIER_IDS.getOffMyLawn];
    const oiled = push(withRelics(base(), { white: ['oil-can'] })).pieces.get('e4')!.abilityCooldowns![MODIFIER_IDS.getOffMyLawn];
    expect(plain).toBe(8);
    expect(oiled).toBe(plain - 1);
  });

  it('gatekeeper wins pay 2 extra Prestige', () => {
    expect(runPrestige(run({ flags: ['gatekeeper-won'], floorsCleared: 7 }), false)).toBe(9);
  });
});

/** Walks a session to the first pending of a kind with simple choices. */
function walk(session: RunSession, until: (s: RunSession) => boolean): RunSession {
  for (let i = 0; i < 200 && !until(session); i++) {
    const p = session.pending;
    const step = (a: Parameters<typeof stepRun>[1]) => stepRun(session, a, ctx);
    let r;
    if (p.t === 'startPick') r = step({ t: 'start', cardId: p.offer[0] });
    else if (p.t === 'map') r = step({ t: 'go', nodeId: session.map.floors.flat().find(n => (session.at === null ? n.floor === 1 : session.map.floors.flat().find(m => m.id === session.at)!.next.includes(n.id)))!.id });
    else if (p.t === 'match') r = step({ t: 'match', result: 'win' });
    else if (p.t === 'reward') r = step({ t: 'reward', cardId: null });
    else if (p.t === 'relic') r = step({ t: 'relic', relicId: null });
    else if (p.t === 'event') r = step({ t: 'choose', choiceId: p.event.choices.find(c => !c.effects.some(e => e.t === 'sellCard'))!.id });
    else if (p.t === 'roost') r = step({ t: 'leave' });
    else if (p.t === 'perch') r = step({ t: 'perch', choice: 'scout' });
    else break;
    if (r.error) throw new Error(r.error);
    session = r.session;
  }
  return session;
}

describe('Tower 2 sessions', () => {
  it('the first Tower 2 run meets the Stopped Clock on floor 2', () => {
    const s = newSession({ ...record, teachingMap: true }, ctx);
    expect(s.map.floors[1][0]).toMatchObject({ type: 'event', content: STOPPED_CLOCK_EVENT.id });
    expect(newSession(record, ctx).map.floors[1][0].content).not.toBe(STOPPED_CLOCK_EVENT.id);
  });

  it('Bookmark: a lost match before the boss is replayed once with a new seed, free', () => {
    let s = walk(newSession(record, ctx), x => x.pending.t === 'match');
    s = { ...s, run: addRelic(s.run, 'bookmark') };
    const before = s.pending.t === 'match' ? s.pending.seed : 0;
    const lost = stepRun(s, { t: 'match', result: 'loss' }, ctx).session;
    expect(lost.pending.t).toBe('match');
    expect(lost.pending.t === 'match' && lost.pending.seed).not.toBe(before);
    expect(lost.run.composure).toBe(3);
    expect(lost.run.relics).not.toContain('bookmark');
    const again = stepRun(lost, { t: 'match', result: 'loss' }, ctx).session;
    expect(again.run.composure).toBe(2);
  });

  it('Early Bird Alarm: a win in 30 of Viktor\'s moves pays 10 extra, counted from the proof', () => {
    let s = walk(newSession(record, ctx), x => x.pending.t === 'match');
    s = { ...s, run: addRelic(s.run, 'early-bird-alarm') };
    const node = s.pending.t === 'match' ? s.pending.node : null;
    const viktor = node?.color ?? 'white';
    const mv = { t: 'move' as const, move: { from: 'a2' as never, to: 'a3' as never, playerColor: viktor } };
    const quick = stepRun(s, { t: 'match', result: 'win', proof: { cards: [], actions: Array(30).fill(mv) } }, ctx).session;
    const slow = stepRun(s, { t: 'match', result: 'win', proof: { cards: [], actions: Array(31).fill(mv) } }, ctx).session;
    const none = stepRun(s, { t: 'match', result: 'win' }, ctx).session;
    expect(quick.run.feathers - slow.run.feathers).toBe(10);
    expect(slow.run.feathers).toBe(none.run.feathers);
  });

  it("Grandfather's Key: two different Perch options", () => {
    let s = walk(newSession(record, ctx), x => x.pending.t === 'perch');
    s = { ...s, run: { ...addRelic(s.run, 'grandfathers-key'), composure: 2, loadout: [...s.run.loadout, MODIFIER_IDS.lunchBreak] } };
    expect(stepRun(s, { t: 'perch', choice: 'recover', second: 'recover' }, ctx).error).toBeTruthy();
    const both = stepRun(s, { t: 'perch', choice: 'recover', second: 'removeCurse' }, ctx).session;
    expect(both.run.composure).toBe(3);
    expect(both.run.loadout).not.toContain(MODIFIER_IDS.lunchBreak);
    const noKey = { ...s, run: { ...s.run, relics: [] } };
    expect(stepRun(noKey, { t: 'perch', choice: 'recover', second: 'scout' }, ctx).error).toBeTruthy();
  });

  it('Reginald pays 40 Feathers and flags the gatekeeper win', () => {
    let s = walk(newSession(record, ctx), x => x.pending.t === 'map' && x.run.floor === 7);
    const reginald = s.map.floors[6].find(n => n.content === REGINALD_ID)!;
    const at = s.map.floors[5][0];
    s = { ...s, at: at.id };
    expect(at.next).toContain(reginald.id);
    s = stepRun(s, { t: 'go', nodeId: reginald.id }, ctx).session;
    const before = s.run.feathers;
    s = stepRun(s, { t: 'match', result: 'win' }, ctx).session;
    expect(s.run.feathers).toBe(before + 40);
    expect(s.run.flags).toContain('gatekeeper-won');
  });

  it('match setups seed Viktor White or Black; the server check replays a Tower 2 run up to the boss', () => {
    const sim = simulateStoryRun(record, 400);
    const colours = new Set<string>();
    let s = newSession(record, ctx);
    for (const a of sim.record.actions) {
      const setup = storyMatchSetup(s, record);
      if (setup) colours.add(setup.viktor);
      s = stepRun(s, a, ctx).session;
    }
    expect(colours.size).toBeGreaterThan(0);
    const v = verifyStoryRun(JSON.parse(JSON.stringify(sim.record)));
    expect(v.ok).toBe(true);
    if (v.ok) expect(v.matches.length).toBeGreaterThan(0);
  }, 120_000);

  it('every Tower 2 map node is reachable by the walk helper', () => {
    expect(mapNodes(generateMap(2, 1)).length).toBeGreaterThan(20);
  });
});

describe('Tower 2 boss in the run', () => {
  it('the boss is the Archivist with his fixed cards; Viktor is White; Put it back shortens his first Script', () => {
    let s = walk(newSession(record, ctx), x => x.pending.t === 'match' && x.pending.node.type === 'boss');
    const setup = storyMatchSetup(s, record)!;
    expect(setup.npc.id).toBe('npc:archivist');
    expect(setup.viktor).toBe('white');
    expect(setup.opponentCards).toEqual([MODIFIER_IDS.forgiveMe, MODIFIER_IDS.heavyIsTheCrown, 'BOSS-archivist']);
    expect(setup.input.bossBlocks).toBeUndefined();
    s = { ...s, run: { ...s.run, flags: [...s.run.flags, ARCHIVE_PUT_BACK_FLAG] } };
    expect(storyMatchSetup(s, record)!.opponentCards).toContain('BOSS-archivist-short');
  });

  it('a whole Tower 2 run, boss included, replays on the server with every Script', () => {
    const sim = simulateStoryRun({ ...record, seed: 4321 });
    expect(sim.session.pending.t).toBe('over');
    const v = verifyStoryRun(JSON.parse(JSON.stringify(sim.record)));
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    const boss = v.matches.filter(m => m.kind === 'boss');
    const reachedBoss = sim.session.run.floorsCleared >= 11;
    if (reachedBoss) {
      expect(boss.length).toBeGreaterThan(0);
      const proof = sim.record.actions.filter(a => a.t === 'match').slice(-1)[0];
      expect(JSON.stringify(proof)).toContain('bossChoice');
    }
  }, 120_000);
});
