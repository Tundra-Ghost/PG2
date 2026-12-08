import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { newSession, NPC_QUIRK_RULES, recordContext, type NpcQuirkRules, type RunRecord, type RunSession } from './session';
import { replayStoryMatch, storyMatchSetup, verifyStoryRun } from './verify';
import { simulateStoryMatch, simulateStoryRun } from './simulate';
import { tower3Npc } from './tower3Npcs';
import { tower4Npc } from './tower4Npcs';
import { tower5Npc } from './tower5Npcs';
import { getQuirk, quirkCard, quirkNeedsChoice, quirkReady } from '../collection/quirks';
import type { TowerId } from './towers';

const implemented = modifierRegistry.getAll().map(d => d.id);
const record = (tower: TowerId, npcQuirks: boolean | NpcQuirkRules): RunRecord => ({
  version: 2, id: 'q', tower, seed: 31, teachingMap: false, bonuses: {}, implemented, actions: [],
  ...(npcQuirks === true ? { npcQuirks: NPC_QUIRK_RULES } : npcQuirks ? { npcQuirks } : {}),
});

/** A session waiting on a match against `npcId` (the node names its opponent). */
function facing(rec: RunRecord, npcId: string, type: 'match' | 'tough'): RunSession {
  const s = newSession(rec, recordContext(rec));
  return { ...s, pending: { t: 'match', node: { id: 'f5n0', floor: 5, type, next: [], content: npcId, color: 'white' }, seed: 99 } };
}

// Each opponent's Quirk and the npcQuirks version that brought it. Their first Quirks moved
// Viktor's rate by more than 5 points; these milder ones stay within 5 (balance-report.md).
const CASES: [TowerId, string, 'match' | 'tough', string, NpcQuirkRules][] = [
  [5, 'npc:sid', 'tough', 'quirk:yeet_long_throw', 1],
  [3, 'npc:mortimer-mole', 'tough', 'quirk:mines_big_board', 2],
  [5, 'npc:geraldine', 'match', 'quirk:hatoful_lone_bird', 2],
];

describe('fixed Quirks for named Story opponents (modifier-upgrades.md section 4)', () => {
  it('"Nobody" plays base cards: Two Cloaks was too strong and Tailor\'s Choice needs a start pick', () => {
    expect(tower4Npc('npc:nobody')!.quirk).toBeUndefined();
    expect(NPC_QUIRK_RULES).toBe(2);
  });

  it('each Quirk belongs to one of that opponent\'s own cards and needs no in-match choice', () => {
    const npcs = { 3: tower3Npc, 4: tower4Npc, 5: tower5Npc } as const;
    for (const [tower, id, , quirk, since] of CASES) {
      const npc = npcs[tower as 3 | 4 | 5](id)!;
      expect(npc.quirk).toBe(quirk);
      expect(npc.quirkRules ?? 1).toBe(since);
      expect(getQuirk(quirk)).toBeDefined();
      expect(quirkReady(quirk)).toBe(true);
      expect(npc.cards).toContain(quirkCard(quirk));
      expect(quirkNeedsChoice(quirk)).toBe(false);
    }
  });

  it('only runs started with npcQuirks give the opponent its Quirk; older runs replay as played', () => {
    for (const [tower, id, type, quirk, since] of CASES) {
      const on = record(tower, true);
      const off = record(tower, false);
      expect(storyMatchSetup(facing(on, id, type), on)?.opponentRelics).toEqual([quirk]);
      expect(storyMatchSetup(facing(off, id, type), off)?.opponentRelics).toBeUndefined();
      // A run at version 1 (an older client) has Sid's Quirk only.
      const one = record(tower, 1);
      expect(storyMatchSetup(facing(one, id, type), one)?.opponentRelics, id).toEqual(since <= 1 ? [quirk] : undefined);
    }
  });

  it('an Elite Tough Match brings its House Rule and no Quirk (one extra at a time)', () => {
    const rec = record(5, true);
    const s = facing(rec, 'npc:sid', 'tough');
    const elite = { ...s, pending: { ...s.pending, node: { ...(s.pending as { node: object }).node, elite: 'house:updraft' } } } as RunSession;
    expect(storyMatchSetup(elite, rec)?.opponentRelics).toBeUndefined();
  });

  it('a match played with the Quirk replays from its proof as the server rebuilds it', () => {
    for (const [tower, id, type, quirk] of CASES) {
      const rec = record(tower, true);
      const at = facing(rec, id, type);
      const { proof, state } = simulateStoryMatch(at, rec);
      const setup = storyMatchSetup(at, rec)!;
      expect(setup.opponentRelics, id).toEqual([quirk]);
      const replayed = replayStoryMatch(setup, proof, 'r');
      expect(replayed?.status, id).toBe(state.status);
      expect(replayed?.moveHistory.length, id).toBe(state.moveHistory.length);
    }
  }, 120_000);

  it('a match against each opponent with its Quirk plays to the end', () => {
    for (const [tower, id, type] of CASES) {
      const rec = record(tower, true);
      const { state } = simulateStoryMatch(facing(rec, id, type), rec);
      expect(state.status).not.toBe('active');
    }
  }, 60_000);

  it('a whole run with npcQuirks checks out, and an unknown value fails', () => {
    const run = simulateStoryRun(record(5, true));
    expect(verifyStoryRun(run.record).ok).toBe(true);
    expect(verifyStoryRun({ ...run.record, npcQuirks: 3 as unknown as 2 }).ok).toBe(false);
  }, 120_000);
});
