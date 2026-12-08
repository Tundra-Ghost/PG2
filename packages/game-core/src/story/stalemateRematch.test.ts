import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { newSession, recordContext, stepRun, STALEMATE_REMATCH_RULES, STALEMATE_REMATCHES, type RunAction, type RunRecord, type RunSession } from './session';
import { simulateStoryRun } from './simulate';
import { verifyStoryRun } from './verify';

const implemented = modifierRegistry.getAll().map(d => d.id);
const record = (rematch: boolean): RunRecord => ({
  version: 2, id: 's', tower: 1, seed: 31, teachingMap: false, bonuses: {}, implemented, actions: [],
  ...(rematch ? { stalemateRematch: STALEMATE_REMATCH_RULES } : {}),
});

/** A session waiting on a Match node. */
function atMatch(rec: RunRecord): RunSession {
  const s = newSession(rec, recordContext(rec));
  return { ...s, pending: { t: 'match', node: { id: 'f2n0', floor: 2, type: 'match', next: [] }, seed: 99 } };
}

const draw = (cards: string[], stalemate = true): RunAction => ({ t: 'match', result: 'draw', proof: { cards, actions: [] }, ...(stalemate ? { stalemate: true as const } : {}) });

describe('Story stalemate rematch (RunRecord.stalemateRematch)', () => {
  it(`a stalemate is played again ${STALEMATE_REMATCHES} times with the same cards and no Composure lost, then counts as a draw`, () => {
    const rec = record(true);
    const ctx = recordContext(rec);
    let s = atMatch(rec);
    const composure = s.run.composure;
    const seeds = new Set<number>();
    for (let i = 1; i <= STALEMATE_REMATCHES; i++) {
      const step = stepRun(s, draw(['MOD-C013']), ctx);
      expect(step.error, `rematch ${i}`).toBeNull();
      s = step.session;
      expect(s.pending.t).toBe('match');
      if (s.pending.t !== 'match') return;
      expect(s.pending.rematch?.count).toBe(i);
      expect(s.pending.rematch?.cards).toEqual(['MOD-C013']);
      expect(s.pending.node.id).toBe('f2n0');
      seeds.add(s.pending.seed);
      expect(s.run.composure).toBe(composure);
    }
    expect(seeds.size).toBe(STALEMATE_REMATCHES);
    // The next stalemate is a draw, as on a run without rematches.
    const last = stepRun(s, draw(['MOD-C013']), ctx);
    expect(last.error).toBeNull();
    const plain = stepRun(atMatch(record(false)), draw(['MOD-C013'], false), recordContext(record(false)));
    expect(last.session.run.composure).toBe(plain.session.run.composure);
    expect(last.session.pending.t).toBe(plain.session.pending.t);
  });

  it('a rematch must bring the same cards', () => {
    const rec = record(true);
    const ctx = recordContext(rec);
    const s = stepRun(atMatch(rec), draw(['MOD-C013']), ctx).session;
    expect(stepRun(s, { t: 'match', result: 'win', proof: { cards: ['MOD-C009'], actions: [] } }, ctx).error).toBe('A rematch brings the same cards.');
    expect(stepRun(s, { t: 'match', result: 'win', proof: { cards: ['MOD-C013'], actions: [] } }, ctx).error).toBeNull();
  });

  it('only runs with the rule can claim a stalemate, and a stalemate is a draw', () => {
    expect(stepRun(atMatch(record(false)), draw(['MOD-C013']), recordContext(record(false))).error).toBe('This run has no stalemate rematches.');
    const rec = record(true);
    expect(stepRun(atMatch(rec), { t: 'match', result: 'loss', stalemate: true }, recordContext(rec)).error).toBe('A stalemate is a draw.');
  });

  it('a whole run with the rule checks out; an unknown rule value fails', () => {
    const run = simulateStoryRun(record(true));
    expect(verifyStoryRun(run.record).ok).toBe(true);
    expect(verifyStoryRun({ ...run.record, stalemateRematch: 2 as unknown as 1 }).ok).toBe(false);
  }, 120_000);
});
