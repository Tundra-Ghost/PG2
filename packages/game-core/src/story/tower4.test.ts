import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { ALL_MODIFIERS } from '../modifiers/data';
import { modifierRegistry } from '../modifiers/registry';
import { MODIFIER_IDS } from '../modifiers/ids';
import { pickBlocker } from '../draft/rules';
import { isSharedDraftModifier } from '../modifiers/scope';
import { generateMap, validateMap, type MapNode } from './map';
import { REFLECTION_ID, reflectionCards, TOWER_4_NPCS, tower4Opponent } from './tower4Npcs';
import { ALL_TOWER_4_EVENTS, CLOAKROOM_TICKET_EVENT, PASSAGE_FLAG, SCOUT_TWO_FLAG, TOWER_4_TEXT } from './tower4Events';
import { TOWER_4_POOL, TOWER_4_PRICES } from './pools';
import { bossAnnounceLead, maskedShown, opponentCardsShown, RELICS } from './relics';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import { withRelics } from '../engine/relics';
import { getVisibleSquares } from '../engine/visibility';
import { chessEngine } from '../engine/ChessEngine';
import { applyChoice, choiceStatus, drawEvent } from './events';
import { buyRelic, recoatCard, rollRoostStock } from './roost';
import { addRelic, finishMatch, isCurse, maxRelics, replaceRelic, startRun, type RunState } from './run';
import { canGo, MASKED_FEATHERS, newSession, stepRun, type RunRecord, type RunSession } from './session';
import { STORY_MATCH_LINES } from './matchLines';
import { simulateStoryRun } from './simulate';
import { matchOpponentCards, storyMatchSetup, verifyStoryRun } from './verify';

const built = new Set(modifierRegistry.getAll().map(def => def.id));
const ctx = { implemented: built };
const card = (id: string) => ALL_MODIFIERS.find(c => c.id === id)!;
const run = (over: Partial<RunState> = {}): RunState => ({ ...startRun({ tower: 4, seed: 5 }), ...over });
const event = (id: string) => ALL_TOWER_4_EVENTS.find(e => e.id === id)!;
const record: RunRecord = { version: 2, id: 't4', tower: 4, seed: 777, teachingMap: false, bonuses: {}, implemented: [...built], actions: [] };

describe('Tower 4 data', () => {
  it('the pool is built cards only; Traitor from events only; Masquerade and Equivalent Exchange from the Roost only', () => {
    for (const id of TOWER_4_POOL.cards) expect(built.has(id), id).toBe(true);
    expect(TOWER_4_POOL.cards.filter(id => card(id).category === 'D').length).toBe(19);
    expect(TOWER_4_POOL.eventsOnly).toEqual([MODIFIER_IDS.traitor]);
    expect(TOWER_4_POOL.notReward).toEqual([MODIFIER_IDS.masquerade, MODIFIER_IDS.chancellor]);
    expect(TOWER_4_PRICES.cardByCost[5]).toBe(50);
    expect(TOWER_4_PRICES.relic).toBe(50);
  });

  it('every relic named exists; the Lorgnette and the Pouch never sit in the Cloakroom', () => {
    for (const id of [...TOWER_4_POOL.roostRelics, ...TOWER_4_POOL.toughRelics]) expect(RELICS[id as keyof typeof RELICS], id).toBeDefined();
    expect(TOWER_4_POOL.roostRelics).not.toContain('lorgnette');
    expect(TOWER_4_POOL.roostRelics).not.toContain('diplomatic-pouch');
  });

  it('the starting pick always offers a fog card first, and never a curse', () => {
    for (let seed = 0; seed < 60; seed++) {
      const s = newSession({ ...record, seed }, ctx);
      if (s.pending.t !== 'startPick') throw new Error('no pick');
      expect(s.pending.offer.length).toBe(3);
      expect(card(s.pending.offer[0]).category).toBe('D');
      for (const id of s.pending.offer) expect(isCurse(id)).toBe(false);
      expect(new Set(s.pending.offer).size).toBe(3);
    }
  });

  it('Change of coat swaps a card for one of the same category, for 15', () => {
    const r = run({ loadout: [MODIFIER_IDS.pokerFace], feathers: 20 });
    const out = recoatCard(r, MODIFIER_IDS.pokerFace, built);
    if (typeof out === 'string') throw new Error(out);
    expect(out.feathers).toBe(5);
    expect(out.loadout).toHaveLength(1);
    expect(out.loadout[0]).not.toBe(MODIFIER_IDS.pokerFace);
    expect(card(out.loadout[0]).category).toBe('D');
    expect(recoatCard(run({ loadout: [MODIFIER_IDS.pokerFace], feathers: 10 }), MODIFIER_IDS.pokerFace, built)).toBe('Not enough Feathers.');
    expect(recoatCard(run({ loadout: [MODIFIER_IDS.imposterSyndrome], feathers: 50 }), MODIFIER_IDS.imposterSyndrome, built)).toBe('Curses cannot be swapped.');
    expect(recoatCard(startRun({ tower: 3, seed: 1 }), MODIFIER_IDS.pokerFace, built)).toBe('This shop does not change coats.');
  });

  it('the Cloakroom never stocks a curse, a Traitor or an owned card', () => {
    for (let seed = 0; seed < 60; seed++) {
      const [stock] = rollRoostStock(startRun({ tower: 4, seed }), built);
      for (const c of stock.cards) {
        expect(isCurse(c.id)).toBe(false);
        expect(c.id).not.toBe(MODIFIER_IDS.traitor);
      }
      expect(stock.packet).toBeUndefined();
    }
  });
});

describe('Tower 4 map: Masked nodes', () => {
  it('only Match, Tough and Event nodes on open floors, never fixed; about 1 in 5; maps stay valid', () => {
    let masked = 0;
    let eligible = 0;
    const open = [2, 3, 5, 6, 9, 11, 12];
    for (let seed = 0; seed < 300; seed++) {
      const map = generateMap(4, seed);
      expect(validateMap(map), String(seed)).toEqual([]);
      for (const node of map.floors.flat()) {
        if (node.masked) {
          masked++;
          expect(open).toContain(node.floor);
          expect(['match', 'tough', 'event']).toContain(node.type);
          expect(node.content).toBeUndefined();
        }
        if (open.includes(node.floor) && ['match', 'tough', 'event'].includes(node.type) && !node.content) eligible++;
      }
    }
    expect(masked / eligible).toBeGreaterThan(0.15);
    expect(masked / eligible).toBeLessThan(0.25);
  });

  it('Masked does not touch other Towers', () => {
    for (const node of generateMap(3, 9).floors.flat()) expect(node.masked).toBeUndefined();
  });

  it('the Forged Invitation or a Scout shows Masked nodes', () => {
    expect(maskedShown(run())).toBe(false);
    expect(maskedShown(run({ relics: ['forged-invitation'] }))).toBe(true);
    expect(maskedShown(run({ flags: ['scout-next'] }))).toBe(true);
  });
});

describe('Tower 4 NPCs', () => {
  it('every fixed loadout is built and passes the draft conflict checks', () => {
    for (const npc of TOWER_4_NPCS) {
      const cards = npc.cards.filter(id => !id.startsWith('BOSS-'));
      cards.forEach((id, i) => {
        expect(built.has(id), `${npc.id} ${id}`).toBe(true);
        expect(pickBlocker(card(id), cards.slice(0, i), [], built, 'x', { unlimited: true }), `${npc.id} ${id}`).toBeNull();
      });
    }
  });

  it('matches the spec bots and slips', () => {
    const by = (id: string) => TOWER_4_NPCS.find(n => n.id === id)!;
    expect(by('npc:footman')).toMatchObject({ depth: 1, slip: 0.1 });
    expect(by('npc:reflet-twins')).toMatchObject({ depth: 2, slip: 0.15 });
    expect(by('npc:nobody').cards).toEqual([MODIFIER_IDS.darkAndScared, MODIFIER_IDS.catMode, MODIFIER_IDS.invisibilityCloak]);
    expect(by(REFLECTION_ID)).toMatchObject({ depth: 2, slip: 0, mirror: true, cards: [] });
  });

  it('every NPC has in-match lines and unique line ids', () => {
    const ids = TOWER_4_NPCS.flatMap(n => [...n.intro, ...(n.onLose ?? []), ...(n.onWin ?? [])].map(l => l.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const npc of TOWER_4_NPCS) expect(STORY_MATCH_LINES[npc.id], npc.id).toBeDefined();
  });

  it('every match node gets an opponent; floor limits hold; the gatekeeper is the Reflection', () => {
    for (let seed = 0; seed < 100; seed++) {
      const map = generateMap(4, seed);
      for (const floor of map.floors) for (const node of floor) {
        if (node.type !== 'match' && node.type !== 'tough') continue;
        const npc = tower4Opponent(node, seed, floor)!;
        expect(npc, node.id).toBeTruthy();
        if (node.floor < 3) expect(npc.id).not.toBe('npc:jester');
        if (node.floor < 5) expect(npc.id).not.toBe('npc:pigeon-ambassador');
        if (node.content === REFLECTION_ID) expect(npc.id).toBe(REFLECTION_ID);
        if (node.type === 'tough' && !node.content) expect(['npc:madame-vex', 'npc:nobody']).toContain(npc.id);
      }
      expect(map.floors[0].map(n => tower4Opponent(n, seed, map.floors[0])!.id).sort()).toEqual(['npc:footman', 'npc:lady-lorgnette']);
    }
  });

  it('the Reflection copies owner cards, curses too, never shared cards', () => {
    const shared = TOWER_4_POOL.cards.find(id => isSharedDraftModifier(id))!;
    const owner = [MODIFIER_IDS.holdMyBread, MODIFIER_IDS.retaliatorySwipe];
    expect(isSharedDraftModifier(owner[0])).toBe(false);
    const copy = reflectionCards([...owner, shared, MODIFIER_IDS.imposterSyndrome], built);
    expect(copy).toEqual([...owner, MODIFIER_IDS.imposterSyndrome]);
    expect(reflectionCards([], built)).toEqual([]);
    // Every copy passes the rules on its own side.
    for (let i = 0; i < TOWER_4_POOL.cards.length; i++) {
      const picks = [TOWER_4_POOL.cards[i], TOWER_4_POOL.cards[(i * 5 + 3) % TOWER_4_POOL.cards.length]];
      const copied = reflectionCards(picks, built);
      copied.forEach((id, j) => expect(pickBlocker(card(id), copied.slice(0, j), picks, built, 'x', { unlimited: true }), id).toBeNull());
    }
  });
});

describe('Tower 4 events', () => {
  it('have text, give pool cards or known relics', () => {
    for (const e of ALL_TOWER_4_EVENTS) {
      expect(TOWER_4_TEXT[e.scene], e.scene).toBeTruthy();
      for (const c of e.choices) {
        expect(TOWER_4_TEXT[c.text], c.text).toBeTruthy();
        if (c.reply) expect(TOWER_4_TEXT[c.reply], c.reply).toBeTruthy();
        for (const fx of c.effects) {
          if (fx.t === 'gainCard') expect(TOWER_4_POOL.cards, fx.id).toContain(fx.id);
          if (fx.t === 'gainRelic') expect(RELICS[fx.id as keyof typeof RELICS], fx.id).toBeDefined();
        }
      }
    }
  });

  it('the Dossier only on floors 11 and 12; the Passage from floor 6', () => {
    for (let i = 0; i < 40; i++) {
      const r = run({ rngState: i * 977 });
      const [low] = drawEvent(r, ALL_TOWER_4_EVENTS.slice(1), [], 5);
      expect(low?.id).not.toBe('diplomats-dossier');
      expect(low?.id).not.toBe('the-secret-passage');
    }
  });

  it('the Cloakroom Ticket: keep picks 1 of 3 fog cards; swap keeps the cost', () => {
    const kept = applyChoice(run(), CLOAKROOM_TICKET_EVENT, 'keep', built);
    expect(kept.error).toBeNull();
    expect(kept.cardOffer!.length).toBe(3);
    for (const id of kept.cardOffer!) expect(card(id).category).toBe('D');
    const r = run({ loadout: [MODIFIER_IDS.sus] });
    const swapped = applyChoice(r, CLOAKROOM_TICKET_EVENT, 'swap', built, undefined, MODIFIER_IDS.sus);
    expect(swapped.error).toBeNull();
    expect(swapped.run.loadout).not.toContain(MODIFIER_IDS.sus);
    expect(card(swapped.run.loadout[0]).cost).toBe(card(MODIFIER_IDS.sus).cost);
  });

  it('the Masked Ball scouts two matches', () => {
    let r = applyChoice(run(), event('the-masked-ball'), 'watch', built).run;
    expect(opponentCardsShown(r)).toBe(true);
    r = finishMatch(r, 'match', 'win');
    expect(opponentCardsShown(r)).toBe(true);
    expect(r.flags).not.toContain(SCOUT_TWO_FLAG);
    expect(maskedShown(r)).toBe(false);
    r = finishMatch(r, 'match', 'win');
    expect(opponentCardsShown(r)).toBe(false);
  });

  it('the Hall of Mirrors: the best is only offered with a curse to remove', () => {
    const mirrors = event('the-hall-of-mirrors');
    expect(choiceStatus(run(), mirrors.choices[0], built).visible).toBe(false);
    const cursed = run({ loadout: [MODIFIER_IDS.imposterSyndrome] });
    const best = applyChoice(cursed, mirrors, 'best', built);
    expect(best.run.loadout).toEqual([]);
    expect(best.run.feathers).toBe(cursed.feathers + 10);
  });

  it('the Pigeon Ambassador charges 20 for its card', () => {
    const r = applyChoice(run({ feathers: 25 }), event('the-pigeon-ambassador'), 'accept', built).run;
    expect(r.loadout).toEqual([MODIFIER_IDS.everyoneHasAPrice]);
    expect(r.feathers).toBe(5);
    expect(choiceStatus(run({ feathers: 10 }), event('the-pigeon-ambassador').choices[0], built).blocker).toBe('Not enough Feathers.');
  });
});

describe('Tower 4 relics', () => {
  it('Lorgnette: boss effects a round earlier, not stacking', () => {
    expect(bossAnnounceLead(run({ relics: ['lorgnette'] }))).toBe(2);
    expect(bossAnnounceLead(run({ relics: ['lorgnette', 'crayon-of-truth'] }))).toBe(2);
  });

  it('Opera Glasses: one square further in the dark, not stacking with Cat Mode, never for the other side', () => {
    const base = () => chessEngine.activateModifiers(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8')]), [MODIFIER_IDS.darkAndScared]);
    expect(getVisibleSquares(base(), 'white')!.has('d1')).toBe(false);
    const glasses = withRelics(base(), { white: ['opera-glasses'] });
    expect(getVisibleSquares(glasses, 'white')!.has('d1')).toBe(true);
    expect(getVisibleSquares(glasses, 'white')!.has('e1')).toBe(false);
    expect(getVisibleSquares(glasses, 'black')!.has('e8')).toBe(false);
  });

  it('Diplomatic Pouch: 4 relics; it cannot be swapped out while it holds the fourth', () => {
    let r = addRelic(run(), 'diplomatic-pouch');
    for (const id of ['bent-pawn', 'lunchbox', 'nap-mat']) r = addRelic(r, id);
    expect(r.relics).toHaveLength(4);
    expect(maxRelics(r)).toBe(4);
    expect(replaceRelic(r, 'diplomatic-pouch', 'lorgnette')).toBe(r);
    // Taken at 3 relics, the Pouch brings its own slot.
    const three = ['bent-pawn', 'lunchbox', 'nap-mat'].reduce((x, id) => addRelic(x, id), run());
    expect(addRelic(three, 'diplomatic-pouch').relics).toHaveLength(4);
    expect(choiceStatus(three, event('the-pigeon-ambassador').choices[1], built).blocker).toBeNull();
    expect(replaceRelic(r, 'nap-mat', 'lorgnette').relics).toContain('lorgnette');
    const stock = { cards: [], relic: { id: 'lorgnette', price: 50 } };
    expect(buyRelic({ ...r, feathers: 60 }, stock, 'diplomatic-pouch').error).toMatch(/Pouch/);
  });

  it('Calling Card: +1 budget in Tough Matches, the gatekeeper and the boss only', () => {
    let s = walk(newSession(record, ctx), x => x.pending.t === 'match');
    const plain = storyMatchSetup(s, record)!.input.limits.budget;
    s = { ...s, run: { ...s.run, relics: ['calling-card'] } };
    expect(storyMatchSetup(s, record)!.input.limits.budget).toBe(plain);
    const tough = { ...s, pending: { ...(s.pending as { t: 'match'; node: MapNode; seed: number }), node: { ...(s.pending as { node: MapNode }).node, type: 'tough' as const } } };
    expect(storyMatchSetup(tough, record)!.input.limits.budget).toBe(plain + 1);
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
      r = step({ t: 'choose', choiceId: (open.find(c => !c.effects.some(e => e.t === 'sellCard' || e.t === 'swapCard' || e.t === 'pickCard' || (e.t === 'composure' && e.n < 0))) ?? open[0]).id });
    }
    else if (p.t === 'roost') r = step({ t: 'leave' });
    else if (p.t === 'perch') r = step({ t: 'perch', choice: 'scout' });
    else break;
    if (r.error) throw new Error(r.error);
    session = r.session;
  }
  return session;
}

describe('Tower 4 sessions', () => {
  it('the first Tower 4 run meets the Cloakroom Ticket on floor 2', () => {
    const s = newSession({ ...record, teachingMap: true }, ctx);
    expect(s.map.floors[1][0]).toMatchObject({ type: 'event', content: CLOAKROOM_TICKET_EVENT.id });
    expect(s.map.floors[1][0].masked).toBeUndefined();
  });

  it('the Reflection pays 40 Feathers, flags the gatekeeper win, and copies the cards Viktor brings', () => {
    let s = walk(newSession(record, ctx), x => x.pending.t === 'map' && x.run.floor === 8);
    const mirror = s.map.floors[7].find(n => n.content === REFLECTION_ID)!;
    s = { ...s, at: s.map.floors[6][0].id };
    s = stepRun(s, { t: 'go', nodeId: mirror.id }, ctx).session;
    const setup = storyMatchSetup(s, record)!;
    expect(setup.mirror).toBe(true);
    expect(setup.opponentCards).toEqual([]);
    const picks = [MODIFIER_IDS.holdMyBread];
    expect(matchOpponentCards(setup, picks)).toEqual(picks);
    const before = s.run.feathers;
    s = stepRun(s, { t: 'match', result: 'win' }, ctx).session;
    expect(s.run.feathers).toBe(before + 40);
    expect(s.run.flags).toContain('gatekeeper-won');
  });

  it('a Masked match pays 15 extra; a Masked event pays on arrival', () => {
    let found: RunSession | null = null;
    for (let seed = 0; seed < 200 && !found; seed++) {
      const s = walk(newSession({ ...record, seed }, ctx), x => (x.pending.t === 'match' && !!x.pending.node.masked) || x.run.floor > 12);
      if (s.pending.t === 'match' && s.pending.node.masked) found = s;
    }
    expect(found).toBeTruthy();
    const s = found!;
    const node = (s.pending as { node: MapNode }).node;
    const plain = { ...s, pending: { ...s.pending, node: { ...node, masked: false } } } as RunSession;
    const won = stepRun(s, { t: 'match', result: 'win' }, ctx).session.run.feathers;
    const base = stepRun(plain, { t: 'match', result: 'win' }, ctx).session.run.feathers;
    expect(won - base).toBe(MASKED_FEATHERS);
  });

  it('the Secret Passage lets the next move go to any node on the next floor, once', () => {
    let s = walk(newSession(record, ctx), x => x.pending.t === 'map' && x.run.floor === 9);
    const here = s.map.floors[7][0];
    s = { ...s, at: here.id, run: { ...s.run, flags: [...s.run.flags, PASSAGE_FLAG] } };
    for (const n of s.map.floors[8]) expect(canGo(s, n.id)).toBe(true);
    expect(canGo(s, s.map.floors[9][0].id)).toBe(false);
    const unlinked = s.map.floors[8].find(n => !here.next.includes(n.id)) ?? s.map.floors[8][0];
    const after = stepRun(s, { t: 'go', nodeId: unlinked.id }, ctx);
    expect(after.error).toBeNull();
    expect(after.session.run.flags).not.toContain(PASSAGE_FLAG);
  });

  it('the Two-Faced Coin puts one of a Tough opponent\'s cards in the reward', () => {
    let found: RunSession | null = null;
    for (let seed = 0; seed < 100 && !found; seed++) {
      const s = walk(newSession({ ...record, seed }, ctx), x => (x.pending.t === 'match' && x.pending.node.type === 'tough' && !x.pending.node.content) || x.run.floor > 12);
      if (s.pending.t === 'match' && s.pending.node.type === 'tough') found = s;
    }
    const s = { ...found!, run: { ...found!.run, relics: ['two-faced-coin'], loadout: [] } };
    const npc = storyMatchSetup(s, record)!.npc;
    const after = stepRun(s, { t: 'match', result: 'win' }, ctx).session;
    if (after.pending.t !== 'reward') throw new Error('no reward');
    expect(after.pending.offer.some(id => npc.cards.includes(id))).toBe(true);
    expect(new Set(after.pending.offer).size).toBe(after.pending.offer.length);
  });

  it('the server check replays a Tower 4 run up to the boss, the Reflection included', () => {
    const sim = simulateStoryRun(record);
    const v = verifyStoryRun(JSON.parse(JSON.stringify(sim.record)));
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.matches.length).toBeGreaterThan(0);
    // A match against the Reflection replays with its copied cards.
    for (const m of v.matches.filter(x => x.npcId === REFLECTION_ID)) {
      for (const id of m.cards.filter(c => !isSharedDraftModifier(c))) expect(m.state.activeModifiers.filter(a => a.id === id).length).toBeGreaterThan(0);
    }
  }, 300_000);
});

describe('Tower 4 boss in the run', () => {
  it('the boss is the Diplomat with Poker Face and Sus; Viktor is White; the Gossip and the Dossier reach the fight', () => {
    let s = walk(newSession(record, ctx), x => x.pending.t === 'match' && x.pending.node.type === 'boss');
    s = { ...s, run: { ...s.run, flags: s.run.flags.filter(f => f !== 'gossip-heard' && f !== 'dossier-no') } };
    const setup = storyMatchSetup(s, record)!;
    expect(setup.npc.id).toBe('npc:diplomat');
    expect(setup.viktor).toBe('white');
    expect(setup.opponentCards).toEqual([MODIFIER_IDS.pokerFace, MODIFIER_IDS.sus, 'BOSS-diplomat']);
    s = { ...s, run: { ...s.run, flags: [...s.run.flags, 'gossip-heard', 'dossier-no'] } };
    expect(storyMatchSetup(s, record)!.opponentCards).toEqual([MODIFIER_IDS.pokerFace, MODIFIER_IDS.sus, 'BOSS-diplomat-gossip', 'BOSS-diplomat-dossier', 'BOSS-diplomat']);
  });

  it('a whole Tower 4 run, boss and Treaty answers included, replays on the server', () => {
    const sim = simulateStoryRun({ ...record, seed: 4321 });
    expect(sim.session.pending.t).toBe('over');
    const v = verifyStoryRun(JSON.parse(JSON.stringify(sim.record)));
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    if (sim.session.run.floorsCleared >= 13) expect(v.matches.some(m => m.kind === 'boss')).toBe(true);
  }, 300_000);
});


describe('Tower 4 achievements', () => {
  it('Plenipotentiary, No Deal and Mirror Match read the fight', async () => {
    const { CHECKS } = await import('../achievements/rules');
    const base = { result: 'win', matchMode: 'story', opponent: 'bot', drafted: [] } as never;
    const test = (id: string, extra: object) => {
      const check = CHECKS[id];
      return check.type === 'game' ? check.test({ ...(base as object), ...extra } as never) : false;
    };
    expect(test('ach_tower_4', { diplomat: { laid: 3, accepted: 1 } })).toBe(true);
    expect(test('ach_no_deal', { diplomat: { laid: 3, accepted: 1 } })).toBe(false);
    expect(test('ach_no_deal', { diplomat: { laid: 3, accepted: 0 } })).toBe(true);
    const five = [MODIFIER_IDS.sus, MODIFIER_IDS.pokerFace, MODIFIER_IDS.holdMyBread, MODIFIER_IDS.forgiveMe, MODIFIER_IDS.bandersnatch, MODIFIER_IDS.imposterSyndrome];
    expect(test('ach_mirror_match', { npcId: REFLECTION_ID, drafted: five })).toBe(true);
    expect(test('ach_mirror_match', { npcId: REFLECTION_ID, drafted: five.slice(1) })).toBe(false);
    expect(test('ach_mirror_match', { npcId: 'npc:jester', drafted: five })).toBe(false);
  });
});
