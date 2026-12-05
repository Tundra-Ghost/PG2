import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { newSession, recordContext, stepRun, type RunAction, type RunRecord, type RunSession } from './session';
import { simulateStoryMatch } from './simulate';
import { storyMatchResult, storyMatchSetup, verifyStoryRun, type StoryMatchProof } from './verify';
import { NAPKIN_IDS as N } from './shopIds';
import { NAPKIN_TABLE } from './napkins';

const implemented = modifierRegistry.getAll().map(def => def.id);
const record: RunRecord = {
  version: 3, id: 'match-napkins', tower: 1, seed: 8642, teachingMap: false, bonuses: {}, implemented,
  boonPool: [], napkinPool: NAPKIN_TABLE.filter(n => n.rarity !== 'rare').map(n => n.id), housePool: [], actions: [],
};
const ctx = recordContext(record);

/** Up to the first match, with this hand. */
function toFirstMatch(): { s: RunSession; actions: RunAction[] } {
  let s = newSession(record, ctx);
  const actions: RunAction[] = [];
  const go = (a: RunAction) => {
    const r = stepRun(s, a, ctx);
    if (r.error) throw new Error(r.error);
    s = r.session;
    actions.push(a);
  };
  if (s.pending.t === 'startPick') go({ t: 'start', cardId: s.pending.offer[0] });
  const first = s.map.floors[0][0];
  go({ t: 'go', nodeId: first.id });
  return { s, actions };
}

function withNapkin(proof: StoryMatchProof, id: string, targets: string[]): StoryMatchProof {
  return { ...proof, actions: [{ t: 'napkin', id, targets: targets as never }, ...proof.actions] };
}

describe('Match Napkins in a run', () => {
  it('the match setup turns Napkins on for version 3 runs only', () => {
    const { s } = toFirstMatch();
    expect(storyMatchSetup(s, record)?.napkins).toBe(true);
  });

  it('a played Napkin comes from the hand, leaves it, and the run verifies', () => {
    const { s, actions } = toFirstMatch();
    const hand = s.run.napkins!;
    // The starting pack is seeded: make sure it holds Umbrella for this test.
    const handed: RunSession = { ...s, run: { ...s.run, napkins: [...hand, N.umbrella] } };
    const { proof } = simulateStoryMatch(handed, record);
    const played = withNapkin(proof, N.umbrella, ['e2']);
    const setup = storyMatchSetup(handed, record)!;
    expect(setup.viktor).toBe('white');
    const after = stepRun(handed, { t: 'match', result: 'loss', proof: played }, ctx);
    expect(after.error).toBeNull();
    expect(after.session.run.napkins).toEqual(hand);
    // Not in hand: refused.
    const empty = { ...s, run: { ...s.run, napkins: hand.filter(id => id !== N.umbrella) } };
    expect(stepRun(empty, { t: 'match', result: 'loss', proof: played }, ctx).error).not.toBeNull();
    // Two in one match: refused.
    const two = withNapkin(played, N.fogLifter, []);
    expect(stepRun(handed, { t: 'match', result: 'loss', proof: two }, ctx).error).not.toBeNull();
    expect(actions.length).toBeGreaterThan(0);
  }, 60_000);

  it('verifyStoryRun replays the Napkin and checks the hand', () => {
    // A pool whose three Commons always include Umbrella.
    const sure: RunRecord = { ...record, id: 'sure', napkinPool: [N.umbrella, N.pepTalk, N.rationCard, N.spaVoucher] };
    const sureCtx = recordContext(sure);
    let s = newSession(sure, sureCtx);
    const actions: RunAction[] = [];
    for (const a of [{ t: 'start', cardId: s.pending.t === 'startPick' ? s.pending.offer[0] : '' }, { t: 'go', nodeId: s.map.floors[0][0].id }] as RunAction[]) {
      s = stepRun(s, a, sureCtx).session;
      actions.push(a);
    }
    expect(s.run.napkins).toContain(N.umbrella);
    const { proof, state } = simulateStoryMatch(s, sure);
    // Umbrella on e2 before White's first move: nothing can take e2 on Black's first move, so the match plays the same.
    const played = withNapkin(proof, N.umbrella, ['e2']);
    const result = storyMatchResult(state, storyMatchSetup(s, sure)!.viktor)!;
    const full: RunRecord = { ...sure, actions: [...actions, { t: 'match', result, proof: played }] };
    const checked = verifyStoryRun(JSON.parse(JSON.stringify(full)));
    expect(checked.ok).toBe(true);
    if (checked.ok) expect(checked.session.run.napkins).not.toContain(N.umbrella);
    // A Napkin not in hand fails the check.
    const fake = { ...full, actions: [...actions, { t: 'match', result, proof: withNapkin(proof, N.fogLifter, []) } as RunAction] };
    expect(verifyStoryRun(JSON.parse(JSON.stringify(fake))).ok).toBe(false);
  }, 60_000);
});
