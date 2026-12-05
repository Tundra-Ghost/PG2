import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { simulateStoryRun } from './simulate';
import { recordContext, replayRun, stepRun, type RunAction, type RunRecord, type RunSession } from './session';
import { matchBoons, replayStoryMatch, storyMatchSetup, verifyStoryRun } from './verify';
import { BOON_IDS } from './shopIds';
import { BUILT_BOONS } from './boons';
import { MATCH_BOONS } from '../engine/boons';

const implemented = modifierRegistry.getAll().map(def => def.id);
const base: RunRecord = { version: 2, id: 'bw', tower: 1, seed: 4242, teachingMap: true, bonuses: {}, implemented, actions: [] };
const honest = simulateStoryRun(base);
const firstMatch = honest.record.actions.findIndex(a => a.t === 'match');

/** The session waiting for the run's first match, with `boons` added to the run. */
function atFirstMatch(boons: { id: string; target?: string }[]): RunSession {
  const session = replayRun({ ...honest.record, actions: honest.record.actions.slice(0, firstMatch) }).session;
  return { ...session, run: { ...session.run, boons } };
}

describe('Boons in Story matches', () => {
  it('only Board and Piece Boons reach a match, and none in a boss fight', () => {
    const run = { boons: [{ id: BOON_IDS.sparePawn }, { id: BOON_IDS.luckyCrumb }, { id: BOON_IDS.knightSchool, target: 'b1' }] };
    expect(matchBoons(run, false)).toEqual([{ id: BOON_IDS.sparePawn }, { id: BOON_IDS.knightSchool, target: 'b1' }]);
    expect(matchBoons(run, true)).toEqual([]);
    expect(matchBoons({}, false)).toEqual([]);
  });

  it('the match setup carries them, and the replay builds them', () => {
    const session = atFirstMatch([{ id: BOON_IDS.sparePawn }]);
    expect(session.pending.t).toBe('match');
    const setup = storyMatchSetup(session, honest.record)!;
    expect(setup.boons).toEqual([{ id: BOON_IDS.sparePawn }]);
    const state = replayStoryMatch(setup, { cards: [], actions: [] })!;
    const pawns = [...state.pieces.values()].filter(p => p.color === setup.viktor && p.type === 'pawn');
    expect(pawns).toHaveLength(9);
  });

  it('pays Breadcrumb Trail Feathers with the match result, and refuses crumbs it cannot have', () => {
    const ctx = recordContext(honest.record);
    const match = honest.record.actions[firstMatch] as Extract<RunAction, { t: 'match' }>;
    const without = atFirstMatch([]);
    expect(stepRun(without, { ...match, crumbs: 3 }, ctx).error).toBeTruthy();
    const withTrail = atFirstMatch([{ id: BOON_IDS.breadcrumbTrail }]);
    const plain = stepRun(withTrail, match, ctx).session!;
    const paid = stepRun(withTrail, { ...match, crumbs: 6 }, ctx).session!;
    expect(paid.run.feathers - plain.run.feathers).toBe(6);
    for (const bad of [4, 12, -3]) expect(stepRun(withTrail, { ...match, crumbs: bad }, ctx).error).toBeTruthy();
  });

  it('a server-checked run refuses crumbs the match did not pick up', () => {
    const actions = honest.record.actions.map((a, i) => (i === firstMatch && a.t === 'match' ? { ...a, crumbs: 3 } : a));
    const result = verifyStoryRun(JSON.parse(JSON.stringify({ ...honest.record, actions })));
    expect(result.ok).toBe(false);
  }, 60_000);

  it('every built match Boon has an engine rule', () => {
    const engine = new Set<string>(Object.values(MATCH_BOONS));
    for (const id of [BOON_IDS.trainingWheels, BOON_IDS.pawnHelmet, BOON_IDS.knightSchool, BOON_IDS.bishopsUmbrella, BOON_IDS.movingDay, BOON_IDS.stickyFeet, BOON_IDS.sparePawn, BOON_IDS.picnicBlanket, BOON_IDS.breadcrumbTrail, BOON_IDS.wetPaint]) {
      expect(BUILT_BOONS.has(id)).toBe(true);
      expect(engine.has(id)).toBe(true);
    }
    // Waiting for the owner: the wide boards often cannot apply yet.
    expect(BUILT_BOONS.has(BOON_IDS.foldingLeaf)).toBe(false);
    expect(BUILT_BOONS.has(BOON_IDS.longTable)).toBe(false);
  });
});

describe('Boons never leave Story', () => {
  it('2v1 and plain game starts have no Boons', async () => {
    const { createTwoVsOneState } = await import('../modes/twoVsOneSetup');
    const { startReplayState } = await import('../replay/replay');
    expect(createTwoVsOneState(5).boons).toBeUndefined();
    expect(startReplayState('plain', 5, [], []).boons).toBeUndefined();
  });

  it('online and server code never passes Boons into a game', async () => {
    // Story is the only mode that reads run.boons; the online room code has no Boon path.
    const { readFileSync, readdirSync } = await import('node:fs');
    const { join } = await import('node:path');
    const dir = join(__dirname, '../../../../apps/server/src');
    const files = readdirSync(dir).filter(f => f.endsWith('.ts') && !f.endsWith('.test.ts'));
    for (const f of files) expect(readFileSync(join(dir, f), 'utf8')).not.toMatch(/withBoons|playerBoons|boons:/);
  });
});
