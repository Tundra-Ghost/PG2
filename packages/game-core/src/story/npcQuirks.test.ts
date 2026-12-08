import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { newSession, NPC_QUIRK_RULES, recordContext, type RunRecord, type RunSession } from './session';
import { storyMatchSetup, verifyStoryRun } from './verify';
import { simulateStoryMatch, simulateStoryRun } from './simulate';
import { tower3Npc } from './tower3Npcs';
import { tower4Npc } from './tower4Npcs';
import { tower5Npc } from './tower5Npcs';
import { getQuirk, quirkCard, quirkNeedsChoice, quirkReady } from '../collection/quirks';
import type { TowerId } from './towers';

const implemented = modifierRegistry.getAll().map(d => d.id);
const record = (tower: TowerId, npcQuirks: boolean): RunRecord => ({
  version: 2, id: 'q', tower, seed: 31, teachingMap: false, bonuses: {}, implemented, actions: [],
  ...(npcQuirks ? { npcQuirks: NPC_QUIRK_RULES } : {}),
});

/** A session waiting on a match against `npcId` (the node names its opponent). */
function facing(rec: RunRecord, npcId: string, type: 'match' | 'tough'): RunSession {
  const s = newSession(rec, recordContext(rec));
  return { ...s, pending: { t: 'match', node: { id: 'f5n0', floor: 5, type, next: [], content: npcId, color: 'white' }, seed: 99 } };
}

// Sid only for now: the other three moved Viktor's rate by more than 5 points (balance-report.md).
const CASES: [TowerId, string, 'match' | 'tough', string][] = [
  [5, 'npc:sid', 'tough', 'quirk:yeet_long_throw'],
];

describe('fixed Quirks for named Story opponents (modifier-upgrades.md section 4)', () => {
  it('only Sid carries a Quirk; the flagged three play base cards', () => {
    expect(tower3Npc('npc:mortimer-mole')!.quirk).toBeUndefined();
    expect(tower4Npc('npc:nobody')!.quirk).toBeUndefined();
    expect(tower5Npc('npc:geraldine')!.quirk).toBeUndefined();
  });

  it('each Quirk belongs to one of that opponent\'s own cards and needs no in-match choice', () => {
    const npcs = { 3: tower3Npc, 4: tower4Npc, 5: tower5Npc } as const;
    for (const [tower, id, , quirk] of CASES) {
      const npc = npcs[tower as 3 | 4 | 5](id)!;
      expect(npc.quirk).toBe(quirk);
      expect(getQuirk(quirk)).toBeDefined();
      expect(quirkReady(quirk)).toBe(true);
      expect(npc.cards).toContain(quirkCard(quirk));
      expect(quirkNeedsChoice(quirk)).toBe(false);
    }
  });

  it('only runs started with npcQuirks give the opponent its Quirk; older runs replay as played', () => {
    for (const [tower, id, type, quirk] of CASES) {
      const on = record(tower, true);
      const off = record(tower, false);
      expect(storyMatchSetup(facing(on, id, type), on)?.opponentRelics).toEqual([quirk]);
      expect(storyMatchSetup(facing(off, id, type), off)?.opponentRelics).toBeUndefined();
    }
  });

  it('an Elite Tough Match brings its House Rule and no Quirk (one extra at a time)', () => {
    const rec = record(5, true);
    const s = facing(rec, 'npc:sid', 'tough');
    const elite = { ...s, pending: { ...s.pending, node: { ...(s.pending as { node: object }).node, elite: 'house:updraft' } } } as RunSession;
    expect(storyMatchSetup(elite, rec)?.opponentRelics).toBeUndefined();
  });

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
    expect(verifyStoryRun({ ...run.record, npcQuirks: 2 as unknown as 1 }).ok).toBe(false);
  }, 120_000);
});
