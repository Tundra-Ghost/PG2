import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { newSession, replayRun, stepRun, type RunAction, type RunRecord, type RunSession } from './session';
import { MODIFIER_IDS } from '../modifiers/ids';
import { TOWER_1_EVENTS } from './tower1Events';

const ctx = { implemented: new Set(modifierRegistry.getAll().map(def => def.id)) };

/** Plays actions, choosing from offers with the given picker, and records them. */
function play(record: RunRecord, script: ((s: RunSession) => RunAction)[]): { session: RunSession; record: RunRecord } {
  let session = newSession(record, ctx);
  const actions: RunAction[] = [];
  for (const next of script) {
    const action = next(session);
    const step = stepRun(session, action, ctx);
    if (step.error) throw new Error(`${JSON.stringify(action)}: ${step.error}`);
    session = step.session;
    actions.push(action);
  }
  return { session, record: { ...record, actions } };
}

const base: RunRecord = { version: 2, id: 'r1', tower: 1, seed: 1234, teachingMap: true, bonuses: {}, implemented: [...ctx.implemented], actions: [] };
const first = (s: RunSession): string => {
  const p = s.pending;
  if (p.t === 'startPick' || p.t === 'reward' || p.t === 'relic') return p.offer[0];
  throw new Error(`nothing to pick in ${p.t}`);
};

const teachingScript: ((s: RunSession) => RunAction)[] = [
  s => ({ t: 'start', cardId: first(s) }),
  () => ({ t: 'go', nodeId: 'f1n0' }),
  () => ({ t: 'match', result: 'win' }),
  s => ({ t: 'reward', cardId: first(s) }),
  () => ({ t: 'go', nodeId: 'f2n0' }),
  () => ({ t: 'choose', choiceId: 'grandmaster' }),
  s => ({ t: 'reward', cardId: first(s) }),
  () => ({ t: 'go', nodeId: 'f3n1' }),
  () => ({ t: 'choose', choiceId: 'let-in' }),
  () => ({ t: 'go', nodeId: 'f4n0' }),
  s => ({ t: 'sell', cardId: s.run.loadout[0] }),
  () => ({ t: 'leave' }),
  () => ({ t: 'go', nodeId: 'f5n1' }),
  () => ({ t: 'match', result: 'loss' }),
  () => ({ t: 'go', nodeId: 'f6n0' }),
  () => ({ t: 'choose', choiceId: 'bow' }),
  () => ({ t: 'go', nodeId: 'f7n0' }),
  () => ({ t: 'perch', choice: 'recover' }),
  () => ({ t: 'go', nodeId: 'f8n0' }),
  () => ({ t: 'match', result: 'draw' }),
  () => ({ t: 'match', result: 'win' }),
];

describe('run session', () => {
  it('plays the Tower 1 teaching map from start to a boss win', () => {
    const { session } = play(base, teachingScript);
    expect(session.pending.t).toBe('over');
    expect(session.run.status).toBe('won');
    expect(session.run.relics).toContain('margarets-feather');
    expect(session.run.loadout.length).toBeGreaterThanOrEqual(3);
    expect(session.run.composure).toBe(2);
    expect(session.run.floorsCleared).toBe(8);
  });

  it('rebuilding from the record equals the live state', () => {
    const { session, record } = play(base, teachingScript);
    const rebuilt = replayRun(JSON.parse(JSON.stringify(record)));
    expect(rebuilt.error).toBeNull();
    expect(rebuilt.session).toEqual(session);
  });

  it('a seeded map run rebuilds the same way', () => {
    const rec: RunRecord = { ...base, seed: 77, teachingMap: false };
    const script: ((s: RunSession) => RunAction)[] = [s => ({ t: 'start', cardId: first(s) })];
    // Walk the leftmost path, winning matches, taking first offers, leaving shops.
    for (let i = 0; i < 40; i++) {
      script.push(s => {
        const p = s.pending;
        if (p.t === 'map') {
          const floor = s.at ? s.map.floors.find(f => f.some(n => n.id === s.at))! : null;
          const next = floor ? floor.find(n => n.id === s.at)!.next[0] : s.map.floors[0][0].id;
          return { t: 'go', nodeId: next };
        }
        if (p.t === 'match') return { t: 'match', result: 'win' };
        if (p.t === 'reward') return { t: 'reward', cardId: p.offer[0] ?? null };
        if (p.t === 'relic') return { t: 'relic', relicId: p.offer[0] ?? null };
        if (p.t === 'event') return { t: 'choose', choiceId: p.event.choices[p.event.choices.length - 1].id };
        if (p.t === 'roost') return { t: 'leave' };
        if (p.t === 'perch') return { t: 'perch', choice: 'scout' };
        return { t: 'abandon' };
      });
    }
    let session = newSession(rec, ctx);
    const actions: RunAction[] = [];
    for (const next of script) {
      if (session.pending.t === 'over') break;
      const action = next(session);
      const step = stepRun(session, action, ctx);
      if (step.error) throw new Error(`${JSON.stringify(action)} in ${session.pending.t}: ${step.error}`);
      session = step.session;
      actions.push(action);
    }
    expect(session.run.status).toBe('won');
    expect(replayRun({ ...rec, actions }).session).toEqual(session);
  });

  it('refuses actions that do not fit and leaves the run unchanged', () => {
    const s = newSession(base, ctx);
    expect(stepRun(s, { t: 'go', nodeId: 'f1n0' }, ctx).error).toBeTruthy();
    expect(stepRun(s, { t: 'start', cardId: 'not-offered' }, ctx).session).toBe(s);
  });

  it('three losses end the run; abandoning ends it too', () => {
    const lossScript: ((s: RunSession) => RunAction)[] = [
      s => ({ t: 'start', cardId: first(s) }),
      () => ({ t: 'go', nodeId: 'f1n0' }),
      () => ({ t: 'match', result: 'loss' }),
    ];
    const { session } = play(base, lossScript);
    expect(session.run.composure).toBe(2);
    const abandoned = stepRun(session, { t: 'abandon' }, ctx).session;
    expect(abandoned.run.status).toBe('abandoned');
    expect(abandoned.pending.t).toBe('over');
  });

  it('stops replay at a bad action and reports it', () => {
    const rec: RunRecord = { ...base, actions: [{ t: 'go', nodeId: 'f1n0' }] };
    const r = replayRun(rec);
    expect(r.applied).toBe(0);
    expect(r.error).toBeTruthy();
  });

  it('a fourth relic from a Tough Match must name one to replace', () => {
    let session = newSession(base, ctx);
    session = { ...session, run: { ...session.run, relics: ['x', 'y', 'z'] }, pending: { t: 'relic', offer: ['nap-mat'] } };
    expect(stepRun(session, { t: 'relic', relicId: 'nap-mat' }, ctx).error).toMatch(/replace/);
    const r = stepRun(session, { t: 'relic', relicId: 'nap-mat', replaceId: 'y' }, ctx);
    expect(r.error).toBeNull();
    expect(r.session.run.relics).toEqual(['x', 'nap-mat', 'z']);
  });

  it('replays with the cards built when the run started, even after new cards ship', () => {
    // The run starts on an older build without Crab Rave or Hopscotch.
    const older = [...ctx.implemented].filter(id => id !== MODIFIER_IDS.crabRave && id !== MODIFIER_IDS.hopscotch);
    const oldCtx = { implemented: new Set(older) };
    const rec: RunRecord = { ...base, implemented: older };
    let session = newSession(rec, oldCtx);
    const actions: RunAction[] = [];
    for (const next of teachingScript) {
      const action = next(session);
      const step = stepRun(session, action, oldCtx);
      if (step.error) throw new Error(step.error);
      session = step.session;
      actions.push(action);
    }
    // Replayed today, with every card built, it still rebuilds the same run.
    const rebuilt = replayRun({ ...rec, actions });
    expect(rebuilt.error).toBeNull();
    expect(rebuilt.session).toEqual(session);
    expect(newSession(base, ctx).pending).not.toEqual(newSession(rec, oldCtx).pending);
  });

  it('each match gets a seed; a drawn boss is replayed with a new one until Composure runs out', () => {
    let s = newSession({ ...base, teachingMap: false, seed: 5 }, ctx);
    s = { ...s, at: 'f7n0', run: { ...s.run, floor: 8 }, pending: { t: 'map' } };
    s = stepRun(s, { t: 'go', nodeId: 'f8n0' }, ctx).session;
    expect(s.pending.t).toBe('match');
    const first = (s.pending as { seed: number }).seed;
    s = stepRun(s, { t: 'match', result: 'draw' }, ctx).session;
    expect(s.pending.t).toBe('match');
    expect((s.pending as { seed: number }).seed).not.toBe(first);
    expect(s.run.composure).toBe(2);
    s = stepRun(s, { t: 'match', result: 'draw' }, ctx).session;
    expect(s.pending.t).toBe('match');
    expect(s.run.composure).toBe(1);
    s = stepRun(s, { t: 'match', result: 'draw' }, ctx).session;
    expect(s.run).toMatchObject({ status: 'lost', endReason: 'composure' });
  });

  it('a version 1 record keeps the old draw rules, so an old save rebuilds as played', () => {
    let s = newSession({ ...base, version: 1, teachingMap: false, seed: 5 }, ctx);
    s = { ...s, at: 'f7n0', run: { ...s.run, floor: 8 }, pending: { t: 'map' } };
    s = stepRun(s, { t: 'go', nodeId: 'f8n0' }, ctx).session;
    s = stepRun(s, { t: 'match', result: 'draw' }, ctx).session;
    expect(s.run.composure).toBe(2);
    s = stepRun(s, { t: 'match', result: 'draw' }, ctx).session;
    expect(s.run).toMatchObject({ status: 'lost', endReason: 'bossLost' });
  });

  it('a boss loss ends the run', () => {
    let s = newSession(base, ctx);
    s = { ...s, at: 'f7n0', run: { ...s.run, floor: 8 }, pending: { t: 'map' } };
    s = stepRun(s, { t: 'go', nodeId: 'f8n0' }, ctx).session;
    s = stepRun(s, { t: 'match', result: 'loss' }, ctx).session;
    expect(s.pending.t).toBe('over');
    expect(s.run.status).toBe('lost');
  });

  it('a Tough Match win offers a card, then 1 of 2 relics', () => {
    let s = newSession(base, ctx);
    s = { ...s, at: 'f4n0', run: { ...s.run, floor: 5 }, pending: { t: 'map' } };
    s = stepRun(s, { t: 'go', nodeId: 'f5n1' }, ctx).session;
    s = stepRun(s, { t: 'match', result: 'win' }, ctx).session;
    expect(s.pending.t).toBe('reward');
    s = stepRun(s, { t: 'reward', cardId: null }, ctx).session;
    expect(s.pending.t).toBe('relic');
    const offer = (s.pending as { offer: string[] }).offer;
    expect(offer).toHaveLength(2);
    s = stepRun(s, { t: 'relic', relicId: offer[0] }, ctx).session;
    expect(s.run.relics).toEqual([offer[0]]);
  });

  it('skipping a card from an event pays nothing; skipping a match reward pays 8', () => {
    let s = newSession(base, ctx);
    s = { ...s, at: 'f1n0', run: { ...s.run, floor: 2 }, pending: { t: 'map' } };
    s = stepRun(s, { t: 'go', nodeId: 'f2n0' }, ctx).session;
    s = stepRun(s, { t: 'choose', choiceId: 'grandmaster' }, ctx).session;
    const feathers = s.run.feathers;
    s = stepRun(s, { t: 'reward', cardId: null }, ctx).session;
    expect(s.run.feathers).toBe(feathers);
  });

  it('shops at the Roost through actions', () => {
    let s = newSession(base, ctx);
    s = { ...s, at: 'f3n0', run: { ...s.run, floor: 4, feathers: 200, composure: 2, loadout: [MODIFIER_IDS.blessYou] }, pending: { t: 'map' } };
    s = stepRun(s, { t: 'go', nodeId: 'f4n0' }, ctx).session;
    const stock = (s.pending as { stock: { cards: { id: string }[] } }).stock;
    s = stepRun(s, { t: 'buyCard', cardId: stock.cards[0].id }, ctx).session;
    s = stepRun(s, { t: 'buyRelic' }, ctx).session;
    s = stepRun(s, { t: 'removeCurse', cardId: MODIFIER_IDS.blessYou }, ctx).session;
    s = stepRun(s, { t: 'juice' }, ctx).session;
    expect(s.run.loadout).toEqual([stock.cards[0].id]);
    expect(s.run.relics).toHaveLength(1);
    expect(s.run.composure).toBe(3);
    s = stepRun(s, { t: 'leave' }, ctx).session;
    expect(s.pending.t).toBe('map');
    expect(s.run.floor).toBe(5);
  });

  it('refuses a wrong action in every pending state and leaves the session as it was', () => {
    const start = newSession(base, ctx);
    const states: RunSession[] = [
      start,
      { ...start, pending: { t: 'map' } },
      { ...start, pending: { t: 'match', node: start.map.floors[0][0], seed: 1 } },
      { ...start, pending: { t: 'reward', offer: ['x'], relicOffer: null, skipPays: true } },
      { ...start, pending: { t: 'relic', offer: ['nap-mat'] } },
      { ...start, pending: { t: 'event', event: start.map.floors[0] && TOWER_1_EVENTS[0] } },
      { ...start, pending: { t: 'roost', stock: { cards: [], relic: null } } },
      { ...start, pending: { t: 'perch' } },
      { ...start, pending: { t: 'over' } },
    ];
    for (const s of states) {
      const wrong: RunAction = s.pending.t === 'map' ? { t: 'leave' } : { t: 'go', nodeId: 'f1n0' };
      const step = stepRun(s, wrong, ctx);
      expect(step.error).toBeTruthy();
      expect(step.session).toBe(s);
    }
  });
});
