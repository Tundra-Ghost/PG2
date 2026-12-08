import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { ALL_MODIFIERS } from '../modifiers/data';
import { MODIFIER_IDS } from '../modifiers/ids';
import { modifierRegistry } from '../modifiers/registry';
import { HUMAN_ONLY } from '../draft/rules';
import { newSession, NPC_LOADOUT_RULES, recordContext, type RunRecord, type RunSession } from './session';
import { replayStoryMatch, storyMatchResult, storyMatchSetup, storyOpponent, verifyStoryRun } from './verify';
import { simulateStoryMatch, simulateStoryRun } from './simulate';
import { isBossCard, TOWER_1_NPCS, type StoryNpc } from './tower1Npcs';
import { TOWER_2_NPCS } from './tower2Npcs';
import { HEDGE_PIGEON_ID, TOWER_3_NPCS } from './tower3Npcs';
import { TOWER_4_NPCS } from './tower4Npcs';
import { MAGNUS_ID, TOWER_5_NPCS, WAS_THERE_ID } from './tower5Npcs';
import type { TowerId } from './towers';

/**
 * The 8 Dec 2026 Story opponent loadouts: balance raised Slay Queen, Shell Game
 * and Hopscotch, so three fixed loadouts went over 8 points. Runs started with
 * RunRecord.npcLoadouts meet the new ones; older runs keep the old ones for the
 * whole run, so they replay and verify as played.
 */

const implemented = modifierRegistry.getAll().map(d => d.id);
const cost = (id: string) => ALL_MODIFIERS.find(c => c.id === id)?.cost;
const record = (tower: TowerId, npcLoadouts: boolean, seed = 31): RunRecord => ({
  version: 2, id: `loadouts-${tower}-${npcLoadouts}`, tower, seed, teachingMap: false, bonuses: {}, implemented, actions: [],
  ...(npcLoadouts ? { npcLoadouts: NPC_LOADOUT_RULES } : {}),
});

/** A session waiting on a match against `npcId` (the node names its opponent). */
function facing(rec: RunRecord, npcId: string, floor: number): RunSession {
  const s = newSession(rec, recordContext(rec));
  return { ...s, pending: { t: 'match', node: { id: `f${floor}n0`, floor, type: 'tough', next: [], content: npcId, color: 'white' }, seed: 99 } };
}

const CHANGED: { tower: TowerId; id: string; floor: number; old: string[]; now: string[] }[] = [
  { tower: 3, id: HEDGE_PIGEON_ID, floor: 8, old: [MODIFIER_IDS.theBirds, MODIFIER_IDS.hopscotch, MODIFIER_IDS.lawrenceOfArabia, MODIFIER_IDS.yeet], now: [MODIFIER_IDS.theBirds, MODIFIER_IDS.hopscotch, MODIFIER_IDS.yeet] },
  { tower: 4, id: 'npc:madame-vex', floor: 5, old: [MODIFIER_IDS.shellGame, MODIFIER_IDS.pokerFace, MODIFIER_IDS.ghosts], now: [MODIFIER_IDS.sus, MODIFIER_IDS.pokerFace, MODIFIER_IDS.ghosts] },
  { tower: 5, id: WAS_THERE_ID, floor: 10, old: [MODIFIER_IDS.slayQueen, MODIFIER_IDS.moneyball, MODIFIER_IDS.youDied], now: [MODIFIER_IDS.slayQueen, MODIFIER_IDS.everyoneHasAPrice, MODIFIER_IDS.youDied] },
];

/** Every fixed loadout, with its first-run version (bosses: their draftable cards only). */
function loadouts(): [string, string[]][] {
  const all: StoryNpc[] = [...TOWER_1_NPCS, ...TOWER_2_NPCS, ...TOWER_3_NPCS, ...TOWER_4_NPCS, ...TOWER_5_NPCS];
  return all.flatMap(npc => [
    [npc.id, npc.cards.filter(id => !isBossCard(id))] as [string, string[]],
    ...(npc.firstRun ? [[`${npc.id} (first run)`, npc.firstRun.cards.filter(id => !isBossCard(id))] as [string, string[]]] : []),
  ]);
}

describe('Story opponent loadouts of 8 Dec 2026', () => {
  it('every fixed Story opponent loadout is 8 points or less at today\'s costs, except Magnus', () => {
    // Magnus, the Tower 5 gatekeeper, is a deliberate exception (11 points, manager's call).
    const EXCEPTIONS = new Set([MAGNUS_ID]);
    for (const [id, cards] of loadouts()) {
      const points = cards.reduce((sum, c) => sum + cost(c)!, 0);
      if (EXCEPTIONS.has(id as typeof MAGNUS_ID)) expect(points, id).toBeGreaterThan(8);
      else expect(points, `${id}: ${points} points`).toBeLessThanOrEqual(8);
    }
  });

  it('the three changed opponents bring the new cards, which a bot can use', () => {
    const npcs = new Map([...TOWER_3_NPCS, ...TOWER_4_NPCS, ...TOWER_5_NPCS].map(n => [n.id, n]));
    for (const c of CHANGED) {
      const npc = npcs.get(c.id as StoryNpc['id'])!;
      expect(npc.cards, c.id).toEqual(c.now);
      expect(npc.before?.cards, c.id).toEqual(c.old);
      for (const id of c.now) expect(HUMAN_ONLY, id).not.toContain(id);
    }
  });

  it('a run started before keeps the old loadout; a new run meets the new one', () => {
    for (const c of CHANGED) {
      const old = record(c.tower, false);
      const now = record(c.tower, true);
      const oldSetup = storyMatchSetup(facing(old, c.id, c.floor), old)!;
      const newSetup = storyMatchSetup(facing(now, c.id, c.floor), now)!;
      expect(oldSetup.npc.id).toBe(c.id);
      expect(oldSetup.opponentCards.slice(0, c.old.length), c.id).toEqual(c.old);
      expect(newSetup.opponentCards.slice(0, c.now.length), c.id).toEqual(c.now);
      // The map and Draft screens read the same opponent.
      expect(storyOpponent(facing(old, c.id, c.floor), oldSetup.node, false)!.cards).toEqual(c.old);
      expect(storyOpponent(facing(now, c.id, c.floor), newSetup.node, false)!.cards).toEqual(c.now);
    }
  });

  it('a proof played against an old loadout still replays to its result', () => {
    for (const c of CHANGED) {
      const old = record(c.tower, false);
      const s = facing(old, c.id, c.floor);
      const { proof, state } = simulateStoryMatch(s, old);
      const setup = storyMatchSetup(s, old)!;
      const again = replayStoryMatch(setup, proof)!;
      expect(again, c.id).not.toBeNull();
      expect(storyMatchResult(again, setup.viktor), c.id).toBe(storyMatchResult(state, setup.viktor));
      const ids = again.activeModifiers.map(m => m.id);
      for (const id of c.old) expect(ids, `${c.id} ${id}`).toContain(id);
    }
  }, 60_000);

  it('whole Tower 3 runs check out: an old run against the old gatekeeper, a new run against the new one', () => {
    for (const npcLoadouts of [false, true]) {
      const run = simulateStoryRun(record(3, npcLoadouts));
      const result = verifyStoryRun(run.record);
      expect(result.ok, `npcLoadouts ${npcLoadouts}`).toBe(true);
      if (!result.ok) continue;
      const gate = result.matches.find(m => m.npcId === HEDGE_PIGEON_ID);
      expect(gate, 'the run reaches the gatekeeper').toBeDefined();
      const ids = gate!.state.activeModifiers.map(m => m.id);
      expect(ids.includes(MODIFIER_IDS.lawrenceOfArabia)).toBe(!npcLoadouts);
    }
  }, 240_000);

  it('an unknown loadout value fails the check', () => {
    expect(verifyStoryRun({ ...record(3, true), npcLoadouts: 2 as unknown as 1 }).ok).toBe(false);
  });
});
