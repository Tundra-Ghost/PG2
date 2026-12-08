import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { newSession, recordContext, rematchedMatches, stepRun, storyDropIndex, STALEMATE_REMATCH_RULES, STALEMATE_REMATCHES, type RunAction, type RunRecord, type RunSession } from './session';
import { simulateStoryRun } from './simulate';
import { replayStoryMatch, storyMatchSetup, verifyStoryRun } from './verify';
import { canMoveTo } from './map';
import { move } from '../modifiers/testHelpers';
import type { ReplayAction } from '../replay/record';

/** Sam Loyd's ten-move stalemate: White stalemates Black. */
const LOYD = 'e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6 c8e6'.split(' ');
const loydActions = (): ReplayAction[] => LOYD.map((m, i) => ({ t: 'move', move: move(m.slice(0, 2) as never, m.slice(2) as never, i % 2 ? 'black' : 'white') }));

/**
 * A Tower 1 run up to its first Match, with Loyd's stalemate played there (Viktor is White
 * in Tower 1 and brings no cards). Tries a few run seeds until a Match opponent's cards
 * leave the line playable.
 */
function stalemateRun(): { record: RunRecord; proof: { cards: string[]; actions: ReplayAction[] }; repetition: { cards: string[]; actions: ReplayAction[] } } {
  for (const tower of [1, 2, 3, 4, 5] as const) {
    for (let seed = 1; seed < 40; seed++) {
      const rec: RunRecord = { ...record(true), tower, seed };
      const ctx = recordContext(rec);
      const start = newSession(rec, ctx);
      const head: RunAction[] = [];
      let s0 = start;
      if (s0.pending.t === 'startPick') {
        const a: RunAction = { t: 'start', cardId: s0.pending.offer[0] };
        s0 = stepRun(s0, a, ctx).session;
        head.push(a);
      }
      for (const node of s0.map.floors.flat().filter(n => n.type === 'match' && canMoveTo(s0.map, s0.at, n.id))) {
        const go: RunAction = { t: 'go', nodeId: node.id };
        const r = stepRun(s0, go, ctx);
        if (r.error || r.session.pending.t !== 'match') continue;
        const actions = [...head, go];
        const setup = storyMatchSetup(r.session, rec)!;
        if (setup.viktor !== 'white') continue;
        const proof = { cards: [] as string[], actions: loydActions() };
        const end = replayStoryMatch(setup, proof);
        // Knights out and back twice: a draw by repetition, for the false claim.
        const shuffle = 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8'.split(' ').map((m, j): ReplayAction => ({ t: 'move', move: move(m.slice(0, 2) as never, m.slice(2) as never, j % 2 ? 'black' : 'white') }));
        const repetition = { cards: [] as string[], actions: shuffle };
        const rep = replayStoryMatch(setup, repetition);
        if (end?.status === 'draw' && end.drawReason === 'stalemate' && rep?.status === 'draw' && rep.drawReason === 'threefold') return { record: { ...rec, actions }, proof, repetition };
      }
    }
  }
  throw new Error('No run let Loyd\'s stalemate play.');
}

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

  it('the run check accepts a real stalemate, gives it no rewards, and refuses a false claim', () => {
    const { record: rec, proof } = stalemateRun();
    const claimed = { ...rec, actions: [...rec.actions, { t: 'match' as const, result: 'draw' as const, proof, stalemate: true as const }] };
    const ok = verifyStoryRun(claimed);
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.matches[0].rematched).toBe(true);
    expect(ok.session.pending.t === 'match' && ok.session.pending.rematch?.count).toBe(1);
    // The same game without the claim is a plain draw, with its rewards.
    const plain = verifyStoryRun({ ...rec, actions: [...rec.actions, { t: 'match', result: 'draw', proof }] });
    expect(plain.ok && plain.matches[0].rematched).toBeFalsy();
    // A claim on a draw that was not a stalemate (repetition) fails with its own reason.
    const { repetition } = stalemateRun();
    const falseClaim = verifyStoryRun({ ...rec, actions: [...rec.actions, { t: 'match', result: 'draw', proof: repetition, stalemate: true }] });
    expect(falseClaim.ok).toBe(false);
    if (!falseClaim.ok) expect(falseClaim.reason).toBe('A match claims a stalemate it did not have.');
    // The rematch must bring the same cards, here checked by the run check.
    const swapped = verifyStoryRun({ ...claimed, actions: [...claimed.actions, { t: 'match', result: 'draw', proof: { cards: ['MOD-C013'], actions: repetition.actions } }] });
    expect(swapped.ok).toBe(false);
  }, 60_000);

  it('rematched stalemates are skipped for the Trinket drop roll; other runs keep the match place', () => {
    const win: RunAction = { t: 'match', result: 'win' };
    const stale: RunAction = { t: 'match', result: 'draw', stalemate: true };
    const actions = [win, stale, stale, stale, win];
    // The third stalemate in a row is past the cap: a draw, not a rematch.
    expect(rematchedMatches(actions)).toEqual([false, true, true, false, false]);
    expect(storyDropIndex(actions, 4)).toBe(2);
    const plain: RunAction[] = [win, { t: 'match', result: 'draw' }, win];
    expect(storyDropIndex(plain, 2)).toBe(2);
  });

  it('a rematch keeps the Quirks but not their start choices, so Tailor\'s Choice is made again', () => {
    const rec = record(true);
    const ctx = recordContext(rec);
    const first: RunAction = { t: 'match', result: 'draw', stalemate: true, proof: { cards: ['MOD-D009'], quirks: ['quirk:cloak_tailors_choice', 'choice:quirk:cloak_tailors_choice=c1'], actions: [] } };
    const s = stepRun(atMatch(rec), first, ctx).session;
    expect(s.pending.t === 'match' && s.pending.rematch?.quirks).toEqual(['quirk:cloak_tailors_choice']);
    const again: RunAction = { t: 'match', result: 'win', proof: { cards: ['MOD-D009'], quirks: ['quirk:cloak_tailors_choice', 'choice:quirk:cloak_tailors_choice=f1'], actions: [] } };
    expect(stepRun(s, again, ctx).error).toBeNull();
  });

  it('a whole run with the rule checks out; an unknown rule value fails', () => {
    const run = simulateStoryRun(record(true));
    expect(verifyStoryRun(run.record).ok).toBe(true);
    expect(verifyStoryRun({ ...run.record, stalemateRematch: 2 as unknown as 1 }).ok).toBe(false);
  }, 120_000);
});
