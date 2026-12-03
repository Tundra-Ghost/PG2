import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { chessEngine } from '../engine/ChessEngine';
import { getEggBotMove, getPigeonBotMove } from '../engine/bot';
import type { GameState } from '../engine/types';
import type { ReplayAction } from '../replay/record';
import { canMoveTo } from './map';
import { lockedPicks } from './loadout';
import { newSession, recordContext, replayRun, stepRun, type RunAction, type RunRecord, type RunSession } from './session';
import {
  MONOCLE_ID,
  monocleEarned,
  replayStoryMatch,
  storyMatchResult,
  storyMatchSetup,
  storyRunRewards,
  verifyStoryRun,
  type StoryMatchProof,
  type VerifiedMatch,
} from './verify';
import { storyClearRewards } from '../collection/catalog';

const implemented = modifierRegistry.getAll().map(def => def.id);
const base: RunRecord = { version: 2, id: 'v1', tower: 1, seed: 4242, teachingMap: true, bonuses: {}, implemented, actions: [] };

/** Plays a Story match: Viktor is a Pigeon, the opponent an Egg. Stuck or too long: Viktor resigns. */
function playMatch(session: RunSession, record: RunRecord): { proof: StoryMatchProof; state: GameState } {
  const setup = storyMatchSetup(session, record)!;
  const cards = lockedPicks(session.run.loadout);
  const proof: StoryMatchProof = { cards, actions: [] };
  let state = replayStoryMatch(setup, proof)!;
  const actions: ReplayAction[] = [];
  while (state.status === 'active' && actions.length < 240) {
    const move = state.turn === 'white' ? getPigeonBotMove(state, 'white', { depth: 1, timeBudgetMs: Infinity }) : getEggBotMove(state, 'black');
    const action: ReplayAction | null = move ? { t: 'move', move } : chessEngine.canShooGerald(state) ? { t: 'shoo' } : null;
    if (!action) break;
    actions.push(action);
    state = replayStoryMatch(setup, { cards, actions })!;
  }
  if (state.status === 'active') {
    actions.push({ t: 'resign', color: 'white' });
    state = replayStoryMatch(setup, { cards, actions })!;
  }
  return { proof: { cards, actions }, state };
}

/** A whole honest run: real matches, the simplest choice everywhere else. */
function honestRun(record: RunRecord): { record: RunRecord; session: RunSession } {
  const ctx = recordContext(record);
  let session = newSession(record, ctx);
  const actions: RunAction[] = [];
  const doStep = (action: RunAction) => {
    const step = stepRun(session, action, ctx);
    if (step.error) return false;
    session = step.session;
    actions.push(action);
    return true;
  };
  for (let guard = 0; guard < 80 && session.pending.t !== 'over'; guard++) {
    const p = session.pending;
    switch (p.t) {
      case 'startPick':
        doStep({ t: 'start', cardId: p.offer[0] });
        break;
      case 'map': {
        const next = session.map.floors.flat().find(n => canMoveTo(session.map, session.at, n.id))!;
        doStep({ t: 'go', nodeId: next.id });
        break;
      }
      case 'match': {
        const { proof, state } = playMatch(session, { ...record, actions });
        doStep({ t: 'match', result: storyMatchResult(state)!, proof });
        break;
      }
      case 'reward':
        doStep({ t: 'reward', cardId: null });
        break;
      case 'relic':
        doStep({ t: 'relic', relicId: null });
        break;
      case 'event':
        if (!p.event.choices.some(c => doStep({ t: 'choose', choiceId: c.id }))) throw new Error('no event choice applies');
        break;
      case 'roost':
        doStep({ t: 'leave' });
        break;
      case 'perch':
        if (!doStep({ t: 'perch', choice: 'recover' })) doStep({ t: 'perch', choice: 'scout' });
        break;
    }
  }
  return { record: { ...record, actions }, session };
}

const honest = honestRun(base);
const matchIndexes = honest.record.actions.flatMap((a, i) => (a.t === 'match' ? [i] : []));

function edit(record: RunRecord, at: number, change: (a: Extract<RunAction, { t: 'match' }>) => RunAction): RunRecord {
  const actions = record.actions.map((a, i) => (i === at && a.t === 'match' ? change(a) : a));
  return JSON.parse(JSON.stringify({ ...record, actions }));
}

describe('server-checked Story runs', () => {
  it('an honest run replays, choices and matches', () => {
    expect(honest.session.pending.t).toBe('over');
    expect(matchIndexes.length).toBeGreaterThan(0);
    const result = verifyStoryRun(JSON.parse(JSON.stringify(honest.record)));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.session).toEqual(replayRun(honest.record).session);
    expect(result.matches.map(m => m.index)).toEqual(matchIndexes.map((_, i) => i));
    expect(result.matches.some(m => m.result === 'win')).toBe(true);
  }, 60_000);

  it('replays the same way every time', () => {
    const a = verifyStoryRun(honest.record);
    const b = verifyStoryRun(JSON.parse(JSON.stringify(honest.record)));
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    // Promoted pieces get fresh ids; everything that plays is the same.
    const board = (m: VerifiedMatch) => ({
      status: m.state.status,
      turn: m.state.turn,
      moves: m.state.moveHistory.length,
      pieces: [...m.state.pieces.values()].map(p => `${p.color}${p.type}${p.square}`).sort(),
      result: m.result,
    });
    expect(b.matches.map(board)).toEqual(a.matches.map(board));
    expect(storyRunRewards(honest.record, b, [])).toEqual(storyRunRewards(honest.record, a, []));
  }, 60_000);

  it('rejects a changed result', () => {
    const at = matchIndexes[0];
    const flipped = edit(honest.record, at, a => ({ ...a, result: a.result === 'win' ? 'loss' : 'win' }));
    const result = verifyStoryRun(flipped);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.at).toBe(at);
  });

  it('rejects changed or missing moves', () => {
    const at = matchIndexes[0];
    const original = honest.record.actions[at] as Extract<RunAction, { t: 'match' }>;
    const moves = original.proof!.actions;
    // One move dropped: the rest no longer applies, or the result changes.
    expect(verifyStoryRun(edit(honest.record, at, a => ({ ...a, proof: { ...a.proof!, actions: moves.slice(1) } }))).ok).toBe(false);
    // An illegal move.
    const bad: ReplayAction = { t: 'move', move: { from: 'e1', to: 'e8', playerColor: 'white' } as never };
    expect(verifyStoryRun(edit(honest.record, at, a => ({ ...a, proof: { ...a.proof!, actions: [bad, ...moves] } }))).ok).toBe(false);
    // No moves at all.
    expect(verifyStoryRun(edit(honest.record, at, ({ proof: _proof, ...a }) => a)).ok).toBe(false);
  });

  it('rejects endings a bot never makes', () => {
    const at = matchIndexes[0];
    const original = honest.record.actions[at] as Extract<RunAction, { t: 'match' }>;
    const first: ReplayAction[] = original.proof!.actions.slice(0, 1);
    for (const end of [{ t: 'resign', color: 'black' }, { t: 'abandon' }, { t: 'draw' }, { t: 'flag', color: 'black' }] as ReplayAction[]) {
      const record = edit(honest.record, at, a => ({ ...a, result: 'win', proof: { ...a.proof!, actions: [...first, end] } }));
      expect(verifyStoryRun(record).ok).toBe(false);
    }
  });

  it('a seeded (not teaching) map verifies too', () => {
    const run = honestRun({ ...base, id: 'v2', seed: 99, teachingMap: false });
    expect(run.session.pending.t).toBe('over');
    expect(verifyStoryRun(run.record).ok).toBe(true);
  }, 60_000);

  it('rejects a changed seed', () => {
    expect(verifyStoryRun({ ...honest.record, seed: honest.record.seed + 1, teachingMap: false }).ok).toBe(false);
  });

  it('rejects cards outside the loadout and Trinkets nobody allowed', () => {
    const at = matchIndexes[0];
    const outside = implemented.find(id => !honest.record.actions.some(a => a.t === 'start' && a.cardId === id))!;
    expect(verifyStoryRun(edit(honest.record, at, a => ({ ...a, proof: { ...a.proof!, cards: [...a.proof!.cards, outside] } }))).ok).toBe(false);
    const withTrinket = edit(honest.record, at, a => ({ ...a, proof: { ...a.proof!, trinkets: ['trinket:warm_up'] } }));
    expect(verifyStoryRun(withTrinket).ok).toBe(false);
    expect(verifyStoryRun(withTrinket, { trinketsAllowed: () => false }).ok).toBe(false);
  });

  it('a run in progress verifies up to where it is, with no end rewards yet', () => {
    const cut = matchIndexes[0] + 1;
    const partial = { ...honest.record, actions: honest.record.actions.slice(0, cut) };
    const result = verifyStoryRun(partial);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(storyRunRewards(partial, result, []).end).toBeNull();
  });

  it('pays the clear set only on a first clear', () => {
    const result = verifyStoryRun(honest.record);
    expect(result.ok && result.session.run.endReason).toBe('bossWon');
    if (!result.ok) return;
    expect(storyRunRewards(honest.record, result, []).end!.items).toEqual(expect.arrayContaining(storyClearRewards(1)));
    expect(storyRunRewards(honest.record, result, [1]).end!.items).not.toEqual(expect.arrayContaining(storyClearRewards(1)));
  });

  it("Viktor's Monocle needs a boss win with every boss match at Madness 100", () => {
    const won = { endReason: 'bossWon' } as RunSession['run'];
    const m = (kind: VerifiedMatch['kind'], madness: number) => ({ kind, madness }) as VerifiedMatch;
    expect(monocleEarned(won, [m('match', 0), m('boss', 100)])).toBe(true);
    expect(monocleEarned(won, [m('boss', 90), m('boss', 100)])).toBe(false);
    expect(monocleEarned({ endReason: 'bossLost' } as RunSession['run'], [m('boss', 100)])).toBe(false);
    expect(monocleEarned(won, [])).toBe(false);
    expect(MONOCLE_ID).toBe('avatar:viktors_monocle');
  });
});
