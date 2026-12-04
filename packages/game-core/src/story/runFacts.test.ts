import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { simulateStoryRun } from './simulate';
import { replayRun, type RunAction, type RunRecord } from './session';
import { storyRunFacts } from './runFacts';
import { verifyStoryRun } from './verify';
import { madness } from './run';

const implemented = modifierRegistry.getAll().map(def => def.id);
const base: RunRecord = { version: 2, id: 'rf1', tower: 1, seed: 4242, teachingMap: true, bonuses: {}, implemented, actions: [] };
const honest = simulateStoryRun(base);
const matchAt = honest.record.actions.flatMap((a, i) => (a.t === 'match' ? [i] : []));

describe('Story run facts (achievements)', () => {
  it('the browser and the server work out the same facts for every match', () => {
    const verified = verifyStoryRun(JSON.parse(JSON.stringify(honest.record)));
    expect(verified.ok).toBe(true);
    if (!verified.ok) return;
    expect(verified.matches.length).toBe(matchAt.length);
    verified.matches.forEach((match, i) => {
      const before = { ...honest.record, actions: honest.record.actions.slice(0, matchAt[i]) };
      const proof = (honest.record.actions[matchAt[i]] as Extract<RunAction, { t: 'match' }>).proof;
      expect(storyRunFacts(before, match.result, proof)).toEqual(match.run);
    });
  }, 60_000);

  it('counts Roost visits, Madness, Feathers, the run end and the boss clear', () => {
    const verified = verifyStoryRun(honest.record);
    if (!verified.ok) throw new Error(verified.reason);
    const last = verified.matches[verified.matches.length - 1].run;
    const map = replayRun(honest.record).session.map.floors.flat();
    const roosts = honest.record.actions.filter(a => a.t === 'go' && map.find(n => n.id === a.nodeId)?.type === 'roost').length;
    expect(last.roosts).toBe(roosts);
    expect(last.runOver).toBe(true);
    expect(last.tower).toBe(1);
    expect(last.cleared).toBe(verified.session.run.endReason === 'bossWon');
    expect(last.maxFeathers).toBeGreaterThanOrEqual(verified.session.run.feathers);
    expect(last.maxMadness).toBeGreaterThanOrEqual(madness(verified.session.run.loadout));
    // Only the match that ends the run says so.
    expect(verified.matches.slice(0, -1).some(m => m.run.runOver || m.run.cleared)).toBe(false);
    expect(verified.matches[0].run.kind).toBe('match');
  }, 60_000);

  it('counts the matches Viktor brought Trinkets to, this one included', () => {
    const i = matchAt[0];
    const before = { ...base, actions: honest.record.actions.slice(0, i) };
    const result = (honest.record.actions[i] as Extract<RunAction, { t: 'match' }>).result;
    expect(storyRunFacts(before, result)?.trinketMatches).toBe(0);
    expect(storyRunFacts(before, result, { cards: [], trinkets: ['trinket:warm_up'], actions: [] })?.trinketMatches).toBe(1);
  });

  it('is null when no match is waiting', () => {
    expect(storyRunFacts(base, 'win')).toBeNull();
    expect(storyRunFacts(honest.record, 'win')).toBeNull();
  });
});
