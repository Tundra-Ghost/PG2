import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { ALL_MODIFIERS } from '../modifiers/data';
import { modifierRegistry } from '../modifiers/registry';
import { MODIFIER_IDS } from '../modifiers/ids';
import { pickBlocker } from '../draft/rules';
import { generateMap, validateMap } from './map';
import { HEDGE_PIGEON_ID, TOWER_3_NPCS, tower3Npc, tower3Opponent } from './tower3Npcs';
import { ALL_TOWER_3_EVENTS, COMPOST_DAY_EVENT, FAIRY_RING_FLAG, NOTEBOOK_READ_FLAG, SHORTCUT_FLAG, TOWER_3_EVENTS, TOWER_3_TEXT } from './tower3Events';
import { TOWER_3_POOL, TOWER_3_PRICES } from './pools';
import { applyPerch, bossAnnounceLead, RELICS } from './relics';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import { withRelics } from '../engine/relics';
import { chessEngine } from '../engine/ChessEngine';
import { applyChoice, choiceStatus, drawEvent } from './events';
import { buyPacket, rollRoostStock, sellCard } from './roost';
import { addRelic, replaceRelic, startRun, type RunState } from './run';
import { canGo, newSession, stepRun, type RunRecord, type RunSession } from './session';
import { STORY_MATCH_LINES } from './matchLines';
import { simulateStoryRun } from './simulate';
import { storyMatchSetup, storyRunRewards, verifyStoryRun, FAIRY_RING_DROP } from './verify';
import { overgrownCard } from './overgrown';

const built = new Set(modifierRegistry.getAll().map(def => def.id));
const ctx = { implemented: built };
const card = (id: string) => ALL_MODIFIERS.find(c => c.id === id)!;
const run = (over: Partial<RunState> = {}): RunState => ({ ...startRun({ tower: 3, seed: 5 }), ...over });
const event = (id: string) => ALL_TOWER_3_EVENTS.find(e => e.id === id)!;
const record: RunRecord = { version: 2, id: 't3', tower: 3, seed: 777, teachingMap: false, bonuses: {}, implemented: [...built], actions: [] };

describe('Tower 3 data', () => {
  it('the pool is built cards only, and Distracted Piece comes from events only', () => {
    for (const id of TOWER_3_POOL.cards) expect(built.has(id), id).toBe(true);
    expect(TOWER_3_POOL.eventsOnly).toEqual([MODIFIER_IDS.gerald]);
    expect(TOWER_3_PRICES.seedPacket).toBe(22);
  });

  it('every relic named exists', () => {
    for (const id of [...TOWER_3_POOL.roostRelics, ...TOWER_3_POOL.toughRelics]) expect(RELICS[id as keyof typeof RELICS], id).toBeDefined();
    expect(TOWER_3_POOL.roostRelics).not.toContain('almanac');
    expect(TOWER_3_POOL.roostRelics).not.toContain('garden-gnome');
  });

  it('the Potting Shed stocks a Seed Packet that is never a card on show, never owned', () => {
    for (let seed = 0; seed < 100; seed++) {
      const r = startRun({ tower: 3, seed });
      const [stock] = rollRoostStock(r, built);
      expect(stock.packet).toBeTruthy();
      expect(stock.cards.map(c => c.id)).not.toContain(stock.packet!.id);
      expect(TOWER_3_POOL.eventsOnly).not.toContain(stock.packet!.id);
    }
    const [stock] = rollRoostStock(run({ feathers: 30 }), built);
    const bought = buyPacket(run({ feathers: 30 }), stock);
    expect(bought.error).toBeNull();
    expect(bought.run.feathers).toBe(8);
    expect(bought.run.loadout).toEqual([stock.packet!.id]);
    expect(bought.stock.packet).toBeNull();
    expect(buyPacket(run({ feathers: 10 }), stock).error).toBe('Not enough Feathers.');
    // Towers 1 and 2 have no packet, so their stock rolls never change.
    expect(rollRoostStock(startRun({ tower: 2, seed: 3 }), built)[0].packet).toBeUndefined();
  });
});

describe('Tower 3 map: Overgrown Paths', () => {
  it('only match nodes on floors 5, 6, 9 and 11, about 1 in 5; maps stay valid', () => {
    let overgrown = 0;
    let eligible = 0;
    for (let seed = 0; seed < 400; seed++) {
      const map = generateMap(3, seed);
      expect(validateMap(map), String(seed)).toEqual([]);
      for (const node of map.floors.flat()) {
        if (node.overgrown) {
          overgrown++;
          expect([5, 6, 9, 11]).toContain(node.floor);
          expect(['match', 'tough']).toContain(node.type);
        }
        if ([5, 6, 9, 11].includes(node.floor) && (node.type === 'match' || node.type === 'tough')) eligible++;
      }
    }
    expect(overgrown / eligible).toBeGreaterThan(0.15);
    expect(overgrown / eligible).toBeLessThan(0.25);
  });

  it('Overgrown does not change the map or colours of other Towers', () => {
    for (const node of generateMap(2, 9).floors.flat()) expect(node.overgrown).toBeUndefined();
  });

  it('an Overgrown card always passes the conflict list with both sides, and is seeded', () => {
    let checked = 0;
    for (let seed = 0; seed < 300; seed++) {
      const map = generateMap(3, seed);
      const loadout = [TOWER_3_POOL.cards[seed % TOWER_3_POOL.cards.length], TOWER_3_POOL.cards[(seed * 7) % TOWER_3_POOL.cards.length]];
      for (const floor of map.floors) for (const node of floor) {
        if (!node.overgrown) continue;
        const npc = tower3Opponent(node, seed, floor)!;
        const r = { seed, tower: 3 as const, loadout };
        const id = overgrownCard(node, r, npc.cards, built);
        expect(id, node.id).toBeTruthy();
        expect(card(id!).category).toBe('A');
        expect(npc.cards).not.toContain(id);
        expect(loadout).not.toContain(id);
        expect(pickBlocker(card(id!), npc.cards, loadout, built, 'x', { unlimited: true })).toBeNull();
        for (const own of loadout) expect(pickBlocker(card(own), [], [id!], built, 'x', { unlimited: true }), `${own} vs ${id}`).toBeNull();
        expect(overgrownCard(node, r, npc.cards, built)).toBe(id);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(50);
  });
});

describe('Tower 3 NPCs', () => {
  it('every fixed loadout is built and passes the draft conflict checks', () => {
    for (const npc of TOWER_3_NPCS) {
      const cards = npc.cards.filter(id => !id.startsWith('BOSS-'));
      cards.forEach((id, i) => {
        expect(built.has(id), `${npc.id} ${id}`).toBe(true);
        expect(pickBlocker(card(id), cards.slice(0, i), [], built, 'x', { unlimited: true }), `${npc.id} ${id}`).toBeNull();
      });
    }
  });

  it('matches the spec points and bots', () => {
    const points = (id: string) => tower3Npc(id)!.cards.reduce((sum, c) => sum + card(c).cost, 0);
    const spec = {
      'npc:rowan-thistle': 2, 'npc:allotment-committee': 2, 'npc:petunia-pottage': 2, 'npc:ferdinand-fungus': 4, 'npc:barry-the-beekeeper': 4,
      'npc:dr-lichen': 6, 'npc:mortimer-mole': 6, 'npc:mycelia-spore': 7, [HEDGE_PIGEON_ID]: 8,
    };
    for (const [id, pts] of Object.entries(spec)) expect(points(id), id).toBe(pts);
    for (const npc of TOWER_3_NPCS) expect(npc.bot).toBe('pigeon');
    expect(tower3Npc(HEDGE_PIGEON_ID)!.slip).toBe(0.08);
  });

  it('every NPC has in-match lines and unique line ids', () => {
    for (const npc of TOWER_3_NPCS) expect(STORY_MATCH_LINES[npc.id], npc.id).toBeDefined();
    const ids = TOWER_3_NPCS.flatMap(n => [...n.intro, ...(n.onLose ?? []), ...(n.onWin ?? [])].map(l => l.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every match node gets an opponent; floor limits hold; the gatekeeper is Pigeon', () => {
    for (let seed = 0; seed < 100; seed++) {
      const map = generateMap(3, seed);
      for (const floor of map.floors) for (const node of floor) {
        if (node.type !== 'match' && node.type !== 'tough') continue;
        const npc = tower3Opponent(node, seed, floor)!;
        expect(npc, node.id).toBeTruthy();
        if (npc.id === 'npc:barry-the-beekeeper') expect(node.floor).toBeGreaterThanOrEqual(3);
        if (npc.id === 'npc:dr-lichen') expect(node.floor).toBeGreaterThanOrEqual(5);
        if (node.floor === 8 && node.type === 'tough') expect(npc.id).toBe(HEDGE_PIGEON_ID);
        if (node.floor === 1) expect(['npc:rowan-thistle', 'npc:allotment-committee']).toContain(npc.id);
      }
    }
  });
});

describe('Tower 3 events', () => {
  it('have text, give pool cards or known relics', () => {
    for (const e of ALL_TOWER_3_EVENTS) {
      expect(TOWER_3_TEXT[e.scene], e.scene).toBeTruthy();
      for (const c of e.choices) {
        expect(TOWER_3_TEXT[c.text], c.text).toBeTruthy();
        if (c.reply) expect(TOWER_3_TEXT[c.reply], c.reply).toBeTruthy();
        for (const fx of c.effects) {
          if (fx.t === 'gainCard') expect(TOWER_3_POOL.cards).toContain(fx.id);
          if (fx.t === 'gainRelic') expect(RELICS[fx.id as keyof typeof RELICS]).toBeDefined();
        }
      }
    }
  });

  it('the Notebook only shows on floors 9 to 11, once; the Shortcut from floor 7', () => {
    for (let seed = 0; seed < 50; seed++) {
      const [e] = drawEvent(startRun({ tower: 3, seed }), TOWER_3_EVENTS, [], 5);
      expect(['groundskeepers-notebook', 'hedge-maze-shortcut']).not.toContain(e?.id);
    }
    const limited = TOWER_3_EVENTS.filter(x => x.floors);
    expect(drawEvent(startRun({ tower: 3, seed: 1 }), limited, ['hedge-maze-shortcut'], 9)[0]?.id).toBe('groundskeepers-notebook');
    expect(drawEvent(startRun({ tower: 3, seed: 1 }), limited, ['hedge-maze-shortcut', 'groundskeepers-notebook'], 11)[0]).toBeNull();
  });

  it('Compost Day composts any card, a curse included, for 20', () => {
    const r = run({ loadout: [MODIFIER_IDS.blessYou, MODIFIER_IDS.yeet] });
    const done = applyChoice(r, COMPOST_DAY_EVENT, 'compost', built, undefined, MODIFIER_IDS.blessYou);
    expect(done.run.loadout).toEqual([MODIFIER_IDS.yeet]);
    expect(done.run.feathers).toBe(r.feathers + 20);
    expect(applyChoice(run(), COMPOST_DAY_EVENT, 'compost', built).error).toBe('No card to sell.');
  });

  it('Seed Swap: lose a card, gain one a point dearer (or the same cost), seeded', () => {
    const r = run({ loadout: [MODIFIER_IDS.holdMyBread] });
    const a = applyChoice(r, event('seed-swap'), 'swap', built, undefined, MODIFIER_IDS.holdMyBread);
    expect(a.error).toBeNull();
    expect(a.run.loadout).toHaveLength(1);
    expect(a.run.loadout[0]).not.toBe(MODIFIER_IDS.holdMyBread);
    expect(card(a.run.loadout[0]).cost).toBe(3);
    expect(applyChoice(r, event('seed-swap'), 'swap', built, undefined, MODIFIER_IDS.holdMyBread)).toEqual(a);
    // A 4-point card has no 5-point card in this pool: it swaps for another 4.
    const four = applyChoice(run({ loadout: [MODIFIER_IDS.hatchery] }), event('seed-swap'), 'swap', built);
    expect(card(four.run.loadout[0]).cost).toBe(4);
    expect(four.run.loadout[0]).not.toBe(MODIFIER_IDS.hatchery);
    expect(choiceStatus(run({ loadout: [MODIFIER_IDS.blessYou] }), event('seed-swap').choices[0], built).blocker).toBe('No card to swap.');
  });

  it('The Fairy Ring flags a drop roll; the Notebook flags the boss; the Shortcut needs 2 Composure', () => {
    expect(applyChoice(run(), event('the-fairy-ring'), 'inside', built).run.flags).toContain(FAIRY_RING_FLAG);
    expect(applyChoice(run(), event('groundskeepers-notebook'), 'read', built).run.flags).toContain(NOTEBOOK_READ_FLAG);
    const took = applyChoice(run(), event('groundskeepers-notebook'), 'take', built).run;
    expect(took.relics).toContain('almanac');
    expect(took.loadout).toContain(MODIFIER_IDS.peerPressure);
    const squeeze = event('hedge-maze-shortcut').choices[0];
    expect(choiceStatus(run({ composure: 1 }), squeeze, built).blocker).toBe('Not enough Composure.');
    const sq = applyChoice(run(), event('hedge-maze-shortcut'), 'squeeze', built).run;
    expect(sq.composure).toBe(2);
    expect(sq.flags).toContain(SHORTCUT_FLAG);
  });
});

describe('Tower 3 relics', () => {
  it('Almanac: boss effects a round earlier, not stacking', () => {
    expect(bossAnnounceLead(addRelic(run(), 'almanac'))).toBe(2);
    expect(bossAnnounceLead(addRelic(addRelic(run(), 'almanac'), 'pocket-watch'))).toBe(2);
  });

  it('Watering Can: recovering at the Perch also pays 15', () => {
    const r = addRelic(run({ composure: 2 }), 'watering-can');
    const after = applyPerch(r, 'recover');
    expect(after.composure).toBe(3);
    expect(after.feathers).toBe(r.feathers + 15);
  });

  it('Compost Bin: selling pays 20', () => {
    const r = addRelic(run({ loadout: [MODIFIER_IDS.yeet] }), 'compost-bin');
    expect((sellCard(r, MODIFIER_IDS.yeet) as RunState).feathers).toBe(r.feathers + 20);
    expect((sellCard(run({ loadout: [MODIFIER_IDS.yeet] }), MODIFIER_IDS.yeet) as RunState).feathers).toBe(run().feathers + 10);
  });

  it('Garden Gnome: +1 Composure and +1 max while held', () => {
    const g = addRelic(run(), 'garden-gnome');
    expect(g.maxComposure).toBe(4);
    expect(g.composure).toBe(4);
    const thick = addRelic(startRun({ tower: 3, seed: 1, bonuses: { composure: 4 } }), 'garden-gnome');
    expect(thick.maxComposure).toBe(5);
    const swapped = replaceRelic(g, 'garden-gnome', 'trowel');
    expect(swapped.maxComposure).toBe(3);
    expect(swapped.composure).toBe(3);
  });

  it('Wellington Boots: a piece walks out of the Swamp once, then the Swamp holds', () => {
    const base = () => {
      const s = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'd4'), makePiece('rook', 'white', 'e4'), makePiece('king', 'black', 'h8')]);
      return chessEngine.activateModifiers(s, [MODIFIER_IDS.thisIsMySwamp]);
    };
    const long = { from: 'd4' as never, to: 'd1' as never, playerColor: 'white' as const };
    expect(chessEngine.validateMove(base(), long).valid).toBe(false);
    const booted = withRelics(base(), { white: ['wellington-boots'] });
    expect(chessEngine.validateMove(booted, long).valid).toBe(true);
    const after = chessEngine.applyMove(booted, long);
    expect(after.relicsUsed).toContain('white:wellington-boots');
    const again = { ...after, turn: 'white' as const };
    // An ability move out of the Swamp uses the Boots up too.
    const yeet = withRelics(chessEngine.activateModifiers(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('bishop', 'white', 'd4'), makePiece('pawn', 'black', 'e5'), makePiece('king', 'black', 'h8')]), [MODIFIER_IDS.thisIsMySwamp, MODIFIER_IDS.leapOfFaith]), { white: ['wellington-boots'] });
    const leap = { from: 'd4' as never, to: 'f6' as never, playerColor: 'white' as const, ability: MODIFIER_IDS.leapOfFaith };
    expect(chessEngine.validateMove(yeet, leap).valid).toBe(true);
    expect(chessEngine.applyMove(yeet, leap).relicsUsed).toContain('white:wellington-boots');
    expect(chessEngine.validateMove(again, { from: 'e4' as never, to: 'e1' as never, playerColor: 'white' }).valid).toBe(false);
  });
});

/** Walks a session to the first pending of a kind with simple choices. */
function walk(session: RunSession, until: (s: RunSession) => boolean): RunSession {
  for (let i = 0; i < 200 && !until(session); i++) {
    const p = session.pending;
    const step = (a: Parameters<typeof stepRun>[1]) => stepRun(session, a, ctx);
    let r;
    if (p.t === 'startPick') r = step({ t: 'start', cardId: p.offer[0] });
    else if (p.t === 'map') r = step({ t: 'go', nodeId: session.map.floors.flat().find(n => canGo(session, n.id))!.id });
    else if (p.t === 'match') r = step({ t: 'match', result: 'win' });
    else if (p.t === 'reward') r = step({ t: 'reward', cardId: null });
    else if (p.t === 'relic') r = step({ t: 'relic', relicId: null });
    else if (p.t === 'event') {
      const open = p.event.choices.filter(c => { const st = choiceStatus(session.run, c, built); return st.visible && !st.blocker; });
      r = step({ t: 'choose', choiceId: (open.find(c => !c.effects.some(e => e.t === 'sellCard' || e.t === 'swapCard' || (e.t === 'composure' && e.n < 0))) ?? open[0]).id });
    }
    else if (p.t === 'roost') r = step({ t: 'leave' });
    else if (p.t === 'perch') r = step({ t: 'perch', choice: 'scout' });
    else break;
    if (r.error) throw new Error(r.error);
    session = r.session;
  }
  return session;
}

describe('Tower 3 sessions', () => {
  it('the first Tower 3 run meets Compost Day on floor 2', () => {
    const s = newSession({ ...record, teachingMap: true }, ctx);
    expect(s.map.floors[1][0]).toMatchObject({ type: 'event', content: COMPOST_DAY_EVENT.id });
    expect(newSession(record, ctx).map.floors[1][0].content).not.toBe(COMPOST_DAY_EVENT.id);
  });

  it('Pigeon pays 40 Feathers and flags the gatekeeper win', () => {
    let s = walk(newSession(record, ctx), x => x.pending.t === 'map' && x.run.floor === 8);
    const pigeon = s.map.floors[7].find(n => n.content === HEDGE_PIGEON_ID)!;
    s = { ...s, at: s.map.floors[6][0].id };
    s = stepRun(s, { t: 'go', nodeId: pigeon.id }, ctx).session;
    const before = s.run.feathers;
    s = stepRun(s, { t: 'match', result: 'win' }, ctx).session;
    expect(s.run.feathers).toBe(before + 40);
    expect(s.run.flags).toContain('gatekeeper-won');
  });

  it('an Overgrown win pays 10 extra (20 with the Trowel); its card joins the opponent', () => {
    let seed = 0;
    let s: RunSession | null = null;
    for (; seed < 200 && !s; seed++) {
      const found = walk(newSession({ ...record, seed }, ctx), x => (x.pending.t === 'match' && !!x.pending.node.overgrown) || x.run.floor > 11);
      if (found.pending.t === 'match' && found.pending.node.overgrown) s = found;
    }
    expect(s).toBeTruthy();
    const setup = storyMatchSetup(s!, record)!;
    expect(setup.overgrown).toBeTruthy();
    expect(setup.opponentCards[setup.opponentCards.length - 1]).toBe(setup.overgrown);
    const plain = { ...s!, pending: { ...s!.pending, node: { ...(s!.pending as { node: RunSession['map']['floors'][0][0] }).node, overgrown: false } } } as RunSession;
    const won = stepRun(s!, { t: 'match', result: 'win' }, ctx).session.run.feathers;
    const base = stepRun(plain, { t: 'match', result: 'win' }, ctx).session.run.feathers;
    expect(won - base).toBe(10);
    const trowel = { ...s!, run: addRelic(s!.run, 'trowel') };
    expect(stepRun(trowel, { t: 'match', result: 'win' }, ctx).session.run.feathers - base).toBe(20);
  });

  it('the Hedge Maze Shortcut lets the next move skip a floor, once', () => {
    let s = walk(newSession(record, ctx), x => x.pending.t === 'map' && x.run.floor === 9);
    const from = s.map.floors[7].find(n => n.next.length)!;
    s = { ...s, at: from.id, run: { ...s.run, flags: [...s.run.flags, SHORTCUT_FLAG] } };
    const twoUp = s.map.floors[9].find(n => from.next.some(id => s.map.floors[8].find(m => m.id === id)!.next.includes(n.id)))!;
    expect(canGo(s, twoUp.id)).toBe(true);
    const after = stepRun(s, { t: 'go', nodeId: twoUp.id }, ctx);
    expect(after.error).toBeNull();
    expect(after.session.run.floor).toBe(10);
    expect(after.session.run.flags).not.toContain(SHORTCUT_FLAG);
    expect(canGo({ ...s, run: { ...s.run, flags: [] } }, twoUp.id)).toBe(false);
  });

  it('the server check replays a Tower 3 run up to the boss; the Fairy Ring rolls at run end', () => {
    const sim = simulateStoryRun(record, 400);
    const v = verifyStoryRun(JSON.parse(JSON.stringify(sim.record)));
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.matches.length).toBeGreaterThan(0);
    const over = { ...v, session: { ...v.session, pending: { t: 'over' as const }, run: { ...v.session.run, status: 'lost' as const, flags: [FAIRY_RING_FLAG] } } };
    const drops = Array.from({ length: 40 }, (_, seed) => storyRunRewards({ seed }, over, []).drops.some(d => d.match === FAIRY_RING_DROP));
    expect(drops.some(Boolean)).toBe(true);
  }, 120_000);
});

describe('Tower 3 boss in the run', () => {
  it('the boss is the Groundskeeper with her mower; Viktor is White; her cards are blocked; the Notebook shows her plans', () => {
    let s = walk(newSession(record, ctx), x => x.pending.t === 'match' && x.pending.node.type === 'boss');
    const setup = storyMatchSetup(s, record)!;
    expect(setup.npc.id).toBe('npc:groundskeeper');
    expect(setup.viktor).toBe('white');
    expect(setup.opponentCards).toEqual([MODIFIER_IDS.theRoomba, 'BOSS-groundskeeper']);
    expect(setup.overgrown).toBeUndefined();
    expect(setup.input.bossBlocks?.ids).toContain(MODIFIER_IDS.cropCircles);
    s = { ...s, run: { ...s.run, flags: [...s.run.flags, NOTEBOOK_READ_FLAG] } };
    expect(storyMatchSetup(s, record)!.opponentCards).toContain('BOSS-groundskeeper-notebook');
  });

  it('a whole Tower 3 run, boss included, replays on the server', () => {
    const sim = simulateStoryRun({ ...record, seed: 4321 });
    expect(sim.session.pending.t).toBe('over');
    const v = verifyStoryRun(JSON.parse(JSON.stringify(sim.record)));
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    if (sim.session.run.floorsCleared >= 12) expect(v.matches.some(m => m.kind === 'boss')).toBe(true);
  }, 300_000);
});
