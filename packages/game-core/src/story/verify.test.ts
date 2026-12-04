import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { chessEngine } from '../engine/ChessEngine';
import { getEggBotMove, getPigeonBotMove } from '../engine/bot';
import type { GameState } from '../engine/types';
import type { ReplayAction } from '../replay/record';
import { quirkChoiceOptions } from '../engine/quirkChoices';
import { quirkChoiceRelic } from '../collection/quirks';
import { getCloakedPiece } from '../modifiers/definitions/invisibility-cloak';
import { simulateStoryRun } from './simulate';
import { newSession, recordContext, replayRun, stepRun, type RunAction, type RunRecord, type RunSession } from './session';
import {
  MONOCLE_ID,
  clearMadness,
  monocleEarned,
  readProof,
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

const honestRun = (record: RunRecord) => simulateStoryRun(record);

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

  it('the record must be the run the server started', () => {
    const { actions: _a, ...issued } = honest.record;
    expect(verifyStoryRun(honest.record, { issued }).ok).toBe(true);
    for (const change of [{ seed: 1 }, { bonuses: { feathers: 999 } }, { teachingMap: false }, { version: 1 }, { implemented: implemented.slice(0, 20) }, { id: 'other' }]) {
      expect(verifyStoryRun({ ...honest.record, ...change } as RunRecord, { issued }).ok).toBe(false);
    }
  }, 60_000);

  it('never throws on a malformed record, and only checks Tower 1', () => {
    for (const bad of [null, {}, { ...honest.record, implemented: 5 }, { ...honest.record, actions: [null] }, { ...honest.record, tower: 2 }]) {
      expect(verifyStoryRun(bad as unknown as RunRecord).ok).toBe(false);
    }
    expect(verifyStoryRun({ ...honest.record, actions: Array(400).fill({ t: 'leave' }) }).ok).toBe(false);
  });

  it('special-move flags come from the board, not the record', () => {
    const at = matchIndexes[0];
    const match = honest.record.actions[at] as Extract<RunAction, { t: 'match' }>;
    // A knight move sent as castling: replayed as the plain move it is.
    const forged = match.proof!.actions.map(a =>
      a.t === 'move' && a.move.playerColor === 'white' ? { ...a, move: { ...a.move, isCastle: 'queenside', isEnPassant: true } } : a,
    ) as ReplayAction[];
    const result = verifyStoryRun(edit(honest.record, at, a => ({ ...a, proof: { ...a.proof!, actions: forged } })));
    const plain = verifyStoryRun(honest.record);
    expect(result.ok && plain.ok).toBe(true);
    if (!result.ok || !plain.ok) return;
    const squares = (m: VerifiedMatch) => [...m.state.pieces.values()].map(p => `${p.color}${p.type}${p.square}`).sort();
    expect(squares(result.matches[0])).toEqual(squares(plain.matches[0]));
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

  it('rejects Quirks nobody allowed, and records the Quirks a match brought', () => {
    const at = matchIndexes[0];
    // A YEET Quirk does nothing on a board without YEET, so the match still replays to the same result.
    const withQuirk = edit(honest.record, at, a => ({ ...a, proof: { ...a.proof!, quirks: ['quirk:yeet_side_arm'] } }));
    expect(verifyStoryRun(withQuirk).ok).toBe(false);
    expect(verifyStoryRun(withQuirk, { quirksAllowed: () => false }).ok).toBe(false);
    const allowed = verifyStoryRun(withQuirk, { quirksAllowed: () => true });
    expect(allowed.ok).toBe(true);
    if (!allowed.ok) return;
    expect(allowed.matches[0].quirks).toEqual(['quirk:yeet_side_arm']);
    expect(allowed.matches[0].state.relics?.white).toContain('quirk:yeet_side_arm');
  }, 60_000);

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

  it('a clear counts at the lowest Madness of its boss floor', () => {
    const won = { endReason: 'bossWon' } as RunSession['run'];
    const m = (kind: VerifiedMatch['kind'], madness: number) => ({ kind, madness }) as VerifiedMatch;
    expect(clearMadness(won, [m('match', 100), m('boss', 60), m('boss', 80)])).toBe(60);
    expect(clearMadness({ endReason: 'bossLost' } as RunSession['run'], [m('boss', 100)])).toBeNull();
    expect(clearMadness(won, [])).toBeNull();
  });
});

describe('Viktor as Black (seeded colour per node)', () => {
  const setup = { seed: 99, opponentCards: [] as string[], relics: [] as string[], viktor: 'black' as const };
  it('puts Viktor on Black, so White moves first', () => {
    const start = replayStoryMatch(setup, { cards: [], actions: [] })!;
    expect(start.turn).toBe('white');
    const move = getEggBotMove(start, 'white')!;
    expect(replayStoryMatch(setup, { cards: [], actions: [{ t: 'move', move }] })).not.toBeNull();
  });

  it('a resign by Black is Viktor resigning: a loss for him', () => {
    const state = replayStoryMatch(setup, { cards: [], actions: [{ t: 'resign', color: 'black' }] })!;
    expect(storyMatchResult(state, 'black')).toBe('loss');
    expect(storyMatchResult(state, 'white')).toBe('win');
  });
});

describe('Tailor\'s Choice in a Story proof', () => {
  it('the start choice rides with the Quirks, so the server rebuilds the piece Viktor chose', () => {
    const TAILOR = 'quirk:cloak_tailors_choice';
    const setup = { seed: 4242, opponentCards: [] as string[], relics: [] as string[] };
    const open = replayStoryMatch(setup, { cards: ['MOD-D009'], quirks: [TAILOR], actions: [] })!;
    const pick = quirkChoiceOptions(open, 'white', TAILOR).slice(-1)[0];
    const proof = { cards: ['MOD-D009'], quirks: [TAILOR, quirkChoiceRelic(TAILOR, pick.value)], actions: [] };
    expect(readProof(proof)).toEqual(proof);
    const state = replayStoryMatch(setup, proof)!;
    const cloaked = [...state.pieces.values()].find(p => p.id === getCloakedPiece(state, 'white'));
    expect(cloaked?.square).toBe(pick.value);
  });
});
