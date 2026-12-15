import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { getEggBotMove } from '../engine/bot';
import { MODIFIER_IDS } from '../modifiers/ids';
import {
  RULE_CHANGES,
  completeRules,
  currentRules,
  gameRules,
  isRulesVersions,
  latestRulesVersion,
  olderRuleChanges,
  olderRules,
  rulesAt,
  rulesKnown,
  rulesVersion,
  oldestRules,
  ruleCandidates,
  rulesOlderThanAt,
} from '../engine/rulesVersions';
import { chessEngine } from '../engine/ChessEngine';
import { REPLAY_VERSION, isMatchRecord, type MatchRecord, type ReplayAction } from './record';
import { applyReplayAction, recordRuleCandidates, replayFrames, replayRecord, startReplayState } from './replay';
import { move } from '../modifiers/testHelpers';
import { readProof, replayStoryMatch } from '../story/verify';
import { getHiddenPieceIds } from '../engine/visibility';
import { needsSpoilerMark } from '../modifiers/definitions/spoiler-alert';
import { SMOKE_EVERY_PLIES, getSmokeSquares, smokeCloudDef } from '../modifiers/definitions/smoke-cloud';
import { BLIND_SPOT_SHIFT_PLIES, getBlindSpot, knownUnknownsDef } from '../modifiers/definitions/known-unknowns';
import type { GameState } from '../engine/types';

const YOU_DIED = MODIFIER_IDS.youDied;
const BEFORE = '2026-12-01T10:00:00.000Z';
const AFTER = '2026-12-05T10:00:00.000Z';

/** A game played with YOU DIED on White under the given rules: 30 plies of bot moves, kept as actions. */
function playedUnder(rules: Record<string, number> | undefined, seed = 77): ReplayAction[] {
  let state = startReplayState('g', seed, [YOU_DIED], [], {}, undefined, rules);
  const actions: ReplayAction[] = [];
  while (state.status === 'active' && state.moveHistory.length < 30) {
    const move = getEggBotMove(state, state.turn)!;
    const action: ReplayAction = { t: 'move', move };
    const next = applyReplayAction(state, action)!;
    actions.push(action);
    state = next;
  }
  return actions;
}

function record(actions: ReplayAction[], finishedAt: string, rules?: Record<string, number>): MatchRecord {
  return {
    v: REPLAY_VERSION, id: 'g', kind: 'bot', startedAt: finishedAt, finishedAt, players: { white: 'A', black: 'B' }, seat: 'white',
    prngSeed: 77, modifiers: { white: [YOU_DIED], black: [] }, actions, status: 'resigned', winner: 'black', timeControl: 'untimed',
    ...(rules ? { rules } : {}),
  };
}

describe('card rules versions (docs/replays.md)', () => {
  it('no change is dated in the future: since is the merge time or earlier', () => {
    // A since still ahead puts a game with no recorded versions on the old rule first,
    // and the server's Story check then rejects honest runs (Hopscotch, BOY. on 8 Dec 2026).
    for (const change of RULE_CHANGES) {
      const at = Date.parse(change.since);
      expect(Number.isFinite(at), `${change.card}: since must be an ISO time`).toBe(true);
      expect(at <= Date.now(), `${change.card} v${change.version}: since ${change.since} is in the future; use the merge time`).toBe(true);
    }
  });

  it('lists YOU DIED\'s change and works out versions per card and per time', () => {
    expect(RULE_CHANGES.some(c => c.card === YOU_DIED && c.version === 2)).toBe(true);
    expect(latestRulesVersion(YOU_DIED)).toBe(2);
    expect(latestRulesVersion('MOD-D009')).toBe(1);
    expect(currentRules([YOU_DIED, 'MOD-D009'])).toEqual({ [YOU_DIED]: 2 });
    expect(currentRules(['MOD-D009'])).toBeUndefined();
    expect(rulesAt([YOU_DIED], BEFORE)).toEqual({ [YOU_DIED]: 1 });
    expect(rulesAt([YOU_DIED], AFTER)).toEqual({ [YOU_DIED]: 2 });
    expect(rulesAt([YOU_DIED], 'junk')).toEqual({ [YOU_DIED]: 2 });
    expect(olderRules({ [YOU_DIED]: 2 })).toBeUndefined();
    expect(olderRules({ [YOU_DIED]: 1 })).toEqual({ [YOU_DIED]: 1 });
    expect(rulesVersion({}, YOU_DIED)).toBe(2);
    expect(rulesVersion({ rules: { [YOU_DIED]: 1 } }, YOU_DIED)).toBe(1);
    expect(gameRules({ rules: { [YOU_DIED]: 1 } }, [YOU_DIED])).toEqual({ [YOU_DIED]: 1 });
    expect(olderRuleChanges({ [YOU_DIED]: 1 }).map(c => c.card)).toEqual([YOU_DIED]);
  });

  it('checks a versions map: a newer version is well formed, but only a known one passes the strict check', () => {
    expect(isRulesVersions({ [YOU_DIED]: 1 })).toBe(true);
    expect(isRulesVersions({ [YOU_DIED]: 9 })).toBe(true);
    expect(isRulesVersions({ [YOU_DIED]: 9 }, true)).toBe(false);
    expect(isRulesVersions({ [YOU_DIED]: 0 })).toBe(false);
    expect(isRulesVersions({ [YOU_DIED]: 1.5 })).toBe(false);
    expect(isRulesVersions([])).toBe(false);
    expect(rulesKnown({ [YOU_DIED]: 9 })).toBe(false);
  });

  it('a YOU DIED game from before the change replays under its old rules; it would not under today\'s', () => {
    const actions = playedUnder({ [YOU_DIED]: 1 });
    expect(replayFrames('g', 77, { white: [YOU_DIED], black: [] }, actions)).toBeNull();
    // An old record has no versions: the time it finished tells.
    const old = replayRecord(record(actions, BEFORE));
    expect(old?.frames).toHaveLength(actions.length + 1);
    expect(old?.older).toEqual({ [YOU_DIED]: 1 });
    // A record that names its versions plays under them, whatever the date.
    expect(replayRecord(record(actions, AFTER, { [YOU_DIED]: 1 }))?.older).toEqual({ [YOU_DIED]: 1 });
    expect(isMatchRecord(record(actions, AFTER, { [YOU_DIED]: 1 }))).toBe(true);
    // A record from a newer build is kept in the list but does not play here.
    expect(isMatchRecord(record(actions, AFTER, { [YOU_DIED]: 9 }))).toBe(true);
    expect(replayRecord(record(actions, AFTER, { [YOU_DIED]: 9 }))).toBeNull();
  });

  it('a game played on an old copy of the game after the change still replays under the old rules', () => {
    const actions = playedUnder({ [YOU_DIED]: 1 });
    expect(replayRecord(record(actions, AFTER))?.older).toEqual({ [YOU_DIED]: 1 });
  });

  it('a card missing from a recorded map was on version 1 then (Hopscotch, changed after the record)', () => {
    const HOP = MODIFIER_IDS.hopscotch;
    expect(latestRulesVersion(HOP)).toBe(2);
    expect(completeRules({ [YOU_DIED]: 2 }, [YOU_DIED, HOP])).toEqual({ [YOU_DIED]: 2, [HOP]: 1 });
    expect(completeRules({ [YOU_DIED]: 2, [HOP]: 2 }, [YOU_DIED, HOP])).toEqual({ [YOU_DIED]: 2, [HOP]: 2 });
    expect(completeRules(undefined, [HOP])).toBeUndefined();
    // A game recorded with YOU DIED's version but no Hopscotch entry replays with the hop-only Grasshopper.
    const old = startReplayState('g', 5, [HOP, YOU_DIED], [], {}, undefined, { [YOU_DIED]: 2 });
    expect(old.rules).toEqual({ [HOP]: 1 });
    const today = startReplayState('g', 5, [HOP, YOU_DIED], [], {}, undefined, currentRules([HOP, YOU_DIED]));
    expect(today.rules).toBeUndefined();
    // Clear the pawn in front of the Grasshopper: only today's rules slide up the open file.
    const hopper = [...old.pieces.values()].find(p => p.type === 'grasshopper')!;
    const front = `${hopper.square[0]}2` as typeof hopper.square;
    old.pieces.delete(front);
    today.pieces.delete(front);
    expect(chessEngine.getLegalMoves(old, hopper.square)).not.toContain(front);
    expect(chessEngine.getLegalMoves(today, hopper.square)).toContain(front);
    expect(currentRules([HOP])).toEqual({ [HOP]: 2 });
  });

  it('lists the versions to try for a game with none, best guess first, with no repeats', () => {
    expect(ruleCandidates([YOU_DIED], [AFTER, BEFORE])).toEqual([{ [YOU_DIED]: 2 }, { [YOU_DIED]: 1 }]);
    expect(ruleCandidates([YOU_DIED], [BEFORE])).toEqual([{ [YOU_DIED]: 1 }, { [YOU_DIED]: 2 }]);
    expect(ruleCandidates(['MOD-D009'])).toEqual([undefined]);
    expect(oldestRules([YOU_DIED, 'MOD-D009'])).toEqual({ [YOU_DIED]: 1 });
  });

  it('a run may not claim card rules older than the ones in force when it started', () => {
    expect(rulesOlderThanAt({ [YOU_DIED]: 1 }, Date.parse(AFTER))).toBe(true);
    expect(rulesOlderThanAt({ [YOU_DIED]: 1 }, Date.parse(BEFORE))).toBe(false);
    expect(rulesOlderThanAt({ [YOU_DIED]: 2 }, Date.parse(AFTER))).toBe(false);
    expect(rulesOlderThanAt(undefined, Date.parse(AFTER))).toBe(false);
  });

  it('a game under today\'s rules replays with no note, also when its record has no versions', () => {
    const actions = playedUnder(undefined);
    expect(replayRecord(record(actions, AFTER))?.older).toBeUndefined();
    expect(replayRecord(record(actions, AFTER, { [YOU_DIED]: 2 }))?.frames).toHaveLength(actions.length + 1);
    // A game that ran across the change: the old date fails first, then today's rules play it.
    expect(replayRecord(record(actions, BEFORE))?.older).toBeUndefined();
  });

  it('a Story proof keeps its versions, so a run that spans a change still replays on the server', () => {
    const actions = playedUnder({ [YOU_DIED]: 1 }, 4242);
    const setup = { seed: 4242, opponentCards: [] as string[], relics: [] as string[] };
    const proof = readProof({ cards: [YOU_DIED], rules: { [YOU_DIED]: 1 }, actions })!;
    expect(proof.rules).toEqual({ [YOU_DIED]: 1 });
    expect(replayStoryMatch(setup, proof)).not.toBeNull();
    expect(replayStoryMatch(setup, { cards: [YOU_DIED], actions })).toBeNull();
    // A version the server does not know is refused.
    expect(readProof({ cards: [YOU_DIED], rules: { [YOU_DIED]: 9 }, actions })).toBeNull();
  });
});

describe('Bandersnatch Protocol rules version 2 (50-move clock)', () => {
  const BANDER = MODIFIER_IDS.bandersnatch;
  const knightOut: ReplayAction = { t: 'move', move: move('b1', 'c3', 'white') };

  it('a record whose rules map predates the change replays Bandersnatch under version 1', () => {
    const old = { ...record([], BEFORE, { [YOU_DIED]: 2 }), modifiers: { white: [BANDER, YOU_DIED], black: [] } };
    expect(recordRuleCandidates(old)).toEqual([{ [BANDER]: 1, [YOU_DIED]: 2 }]);
    const state = startReplayState('g', 77, [BANDER], [], {}, undefined, { [YOU_DIED]: 2 });
    expect(rulesVersion(state, BANDER)).toBe(1);
    expect(applyReplayAction(state, knightOut)!.flags.halfMoveClock).toBe(2);
  });

  it('a Story proof that leaves Bandersnatch out of its map counts as older rules in a run started after the change', () => {
    const afterChange = Date.parse('2026-12-09T00:00:00Z');
    expect(rulesOlderThanAt(completeRules({ [YOU_DIED]: 2 }, [BANDER, YOU_DIED]), afterChange)).toBe(true);
    expect(rulesOlderThanAt(completeRules({ [YOU_DIED]: 2, [BANDER]: 2 }, [BANDER, YOU_DIED]), afterChange)).toBe(false);
  });

  it('a game recorded on today\'s rules ticks once for a move and its echo', () => {
    const state = startReplayState('g', 77, [BANDER], [], {}, undefined, currentRules([BANDER]));
    expect(rulesVersion(state, BANDER)).toBe(latestRulesVersion(BANDER));
    expect(applyReplayAction(state, knightOut)!.flags.halfMoveClock).toBe(1);
  });
});

describe('Rubber Banding and Moneyball rules version 2 (balance, 8 Dec 2026)', () => {
  const RUBBER = MODIFIER_IDS.rubberBanding;
  const MONEY = MODIFIER_IDS.moneyball;
  const OLD = '2026-12-08T07:00:00Z';
  const NEW = '2026-12-09T00:00:00Z';

  it('a game finished before the change plays both cards on version 1; one after, on version 2', () => {
    expect(latestRulesVersion(RUBBER)).toBe(2);
    // Moneyball changed again on 14 Dec (version 3); 9 Dec is still version 2.
    expect(latestRulesVersion(MONEY)).toBe(3);
    expect(rulesAt([RUBBER, MONEY], OLD)).toEqual({ [RUBBER]: 1, [MONEY]: 1 });
    expect(rulesAt([RUBBER, MONEY], NEW)).toEqual({ [RUBBER]: 2, [MONEY]: 2 });
    // A record written before the change lists YOU DIED only: the two cards were still on version 1.
    expect(completeRules({ [YOU_DIED]: 2 }, [YOU_DIED, RUBBER, MONEY])).toEqual({ [YOU_DIED]: 2, [RUBBER]: 1, [MONEY]: 1 });
  });

  it('a replayed state carries the old version, and each card reads it', () => {
    const state = startReplayState('g', 77, [RUBBER, MONEY], [], {}, undefined, { [RUBBER]: 1, [MONEY]: 1 });
    expect(rulesVersion(state, RUBBER)).toBe(1);
    expect(rulesVersion(state, MONEY)).toBe(1);
    const today = startReplayState('g', 77, [RUBBER, MONEY], [], {}, undefined, currentRules([RUBBER, MONEY]));
    expect(rulesVersion(today, RUBBER)).toBe(2);
    expect(rulesVersion(today, MONEY)).toBe(3);
  });
});

describe('8 Dec 2026 balance changes: old games replay under their old rules (docs/replays.md step 3)', () => {
  const OLD = '2026-12-08T07:00:00.000Z';
  const NEW = '2026-12-09T12:00:00.000Z';
  const m = (from: string, to: string, playerColor: 'white' | 'black', extra: Record<string, unknown> = {}): ReplayAction =>
    ({ t: 'move', move: { ...move(from as never, to as never, playerColor), ...extra } });

  function cardRecord(card: string, actions: ReplayAction[], finishedAt: string): MatchRecord {
    return { ...record(actions, finishedAt), modifiers: { white: [card], black: [] } };
  }

  /** Old rules play it; today's rules cannot. */
  function checkOldOnly(card: string, actions: ReplayAction[]) {
    expect(replayFrames('g', 77, { white: [card], black: [] }, actions)).toBeNull();
    const old = replayRecord(cardRecord(card, actions, OLD));
    expect(old?.frames).toHaveLength(actions.length + 1);
    expect(old?.older).toEqual({ [card]: 1 });
    // A record that names version 1 plays under it whatever its date.
    expect(replayRecord({ ...cardRecord(card, actions, NEW), rules: { [card]: 1 } })?.frames).toHaveLength(actions.length + 1);
    return old!;
  }

  it('Rubber Banding: White\'s 7th move lagged under version 1, so its 8th move starts from the old square', () => {
    const card = MODIFIER_IDS.rubberBanding;
    const actions = [
      m('a2', 'a3', 'white'), m('h7', 'h6', 'black'), m('a3', 'a4', 'white'), m('h6', 'h5', 'black'),
      m('b2', 'b3', 'white'), m('g7', 'g6', 'black'), m('b3', 'b4', 'white'), m('f7', 'f6', 'black'),
      m('c2', 'c3', 'white'), m('e7', 'e6', 'black'), m('c3', 'c4', 'white'), m('d7', 'd6', 'black'),
      // 7th move: lags under version 1, the knight snaps back to g1.
      m('g1', 'f3', 'white'), m('a7', 'a6', 'black'),
      // 8th move: from g1, where the knight is only under version 1.
      m('g1', 'h3', 'white'),
    ];
    const old = checkOldOnly(card, actions);
    expect(old.frames[13].pieces.get('g1')).toMatchObject({ type: 'knight', color: 'white' });
  });

  it('Moneyball: a third drop was allowed under version 1; today it has no Token', () => {
    const card = MODIFIER_IDS.moneyball;
    const drop = (to: string) => m('e1', to, 'white', { ability: card, dropType: 'pawn' });
    const actions = [
      m('e2', 'e4', 'white'), m('d7', 'd5', 'black'), m('a2', 'a3', 'white'), m('d5', 'e4', 'black'),
      drop('e2'), m('e7', 'e6', 'black'),
      m('d2', 'd3', 'white'), m('e4', 'd3', 'black'),
      drop('d2'), m('d3', 'c2', 'black'),
      // The King's ability needs a turn's rest between drops.
      m('h2', 'h3', 'white'), m('a7', 'a6', 'black'),
      // The third drop: version 1 only.
      drop('c3'),
    ];
    const old = checkOldOnly(card, actions);
    expect(old.frames[actions.length].pieces.get('c3')).toMatchObject({ type: 'pawn', color: 'white' });
  });

  it('Did I Do That?: the rook move could capture under version 1; today it cannot', () => {
    const card = MODIFIER_IDS.didIDoThat;
    const actions = [
      m('b2', 'b4', 'white'), m('e7', 'e6', 'black'), m('a2', 'a3', 'white'), m('f8', 'b4', 'black'),
      // The knight slides b1-b4 like a rook and takes the bishop.
      m('b1', 'b4', 'white', { ability: card }),
    ];
    const old = checkOldOnly(card, actions);
    expect(old.frames[actions.length].pieces.get('b4')).toMatchObject({ type: 'knight', color: 'white' });
  });
});

describe('Camouflage rules version 2 (one hidden piece, attacks show it)', () => {
  const CAMO = MODIFIER_IDS.camouflage;

  /** A game with Camouflage on White under the given rules: bot moves, kept as actions. */
  function camoGame(rules: Record<string, number> | undefined, plies = 40): ReplayAction[] {
    let state = startReplayState('g', 77, [CAMO], [], {}, undefined, rules);
    const actions: ReplayAction[] = [];
    while (state.status === 'active' && actions.length < plies) {
      const action: ReplayAction = { t: 'move', move: getEggBotMove(state, state.turn)! };
      state = applyReplayAction(state, action)!;
      actions.push(action);
    }
    return actions;
  }

  it('lists the change at version 2', () => {
    expect(latestRulesVersion(CAMO)).toBe(2);
    expect(rulesAt([CAMO], '2026-12-08T07:00:00Z')).toEqual({ [CAMO]: 1 });
    expect(rulesAt([CAMO], '2026-12-08T19:00:00Z')).toEqual({ [CAMO]: 2 });
  });

  it('a game from before the change replays under version 1, where several still pieces hide at once', () => {
    const actions = camoGame({ [CAMO]: 1 });
    const old = { ...record(actions, BEFORE, { [CAMO]: 1 }), modifiers: { white: [CAMO], black: [] } };
    const replayed = replayRecord(old);
    expect(replayed?.frames).toHaveLength(actions.length + 1);
    expect(replayed?.older).toEqual({ [CAMO]: 1 });
    let v1 = startReplayState('g', 77, [CAMO], [], {}, undefined, { [CAMO]: 1 });
    for (const action of actions.slice(0, 12)) v1 = applyReplayAction(v1, action)!;
    expect(getHiddenPieceIds(v1, 'black').size).toBeGreaterThan(1);
    // Under today's rules the same actions do not play the same game: it fails, or hides fewer pieces along the way.
    const today = replayFrames('g', 77, { white: [CAMO], black: [] }, actions, {}, undefined, currentRules([CAMO]));
    const then = replayFrames('g', 77, { white: [CAMO], black: [] }, actions, {}, undefined, { [CAMO]: 1 })!;
    const hiddenCounts = (frames: GameState[]) => frames.map(f => getHiddenPieceIds(f, 'black').size);
    expect(today === null || JSON.stringify(hiddenCounts(today)) !== JSON.stringify(hiddenCounts(then))).toBe(true);
    if (today) expect(Math.max(...hiddenCounts(today))).toBeLessThanOrEqual(1);
  });

  it('a game on today\'s rules never hides more than one White piece', () => {
    const actions = camoGame(currentRules([CAMO]));
    let state = startReplayState('g', 77, [CAMO], [], {}, undefined, currentRules([CAMO]));
    for (const action of actions) {
      state = applyReplayAction(state, action)!;
      expect(getHiddenPieceIds(state, 'black').size).toBeLessThanOrEqual(1);
    }
  });
});

describe('Phase 2 curses (8 Dec 2026): old games replay under their old rules (docs/replays.md step 3)', () => {
  const LUNCH = MODIFIER_IDS.lunchBreak;
  const TRAITOR = MODIFIER_IDS.traitor;
  const MCS = MODIFIER_IDS.mainCharacterSyndrome;
  const OLD = '2026-12-08T08:00:00.000Z';
  const NEW = '2026-12-09T12:00:00.000Z';
  const m = (from: string, to: string, playerColor: 'white' | 'black'): ReplayAction =>
    ({ t: 'move', move: move(from as never, to as never, playerColor) });

  function cardRecord(card: string, actions: ReplayAction[], finishedAt: string, prngSeed = 77): MatchRecord {
    return { ...record(actions, finishedAt), prngSeed, modifiers: { white: [card], black: [] } };
  }

  /** A bot game with `card` on White under the given rules, kept as actions. */
  function botGame(card: string, seed: number, rules: Record<string, number> | undefined, plies: number): ReplayAction[] {
    let state = startReplayState('g', seed, [card], [], {}, undefined, rules);
    const actions: ReplayAction[] = [];
    while (state.status === 'active' && actions.length < plies) {
      const action: ReplayAction = { t: 'move', move: getEggBotMove(state, state.turn)! };
      state = applyReplayAction(state, action)!;
      actions.push(action);
    }
    return actions;
  }

  const messages = (frames: GameState[] | null, card: string) =>
    frames ? frames[frames.length - 1].eventHistory.filter(e => e.modifierId === card).map(e => e.message) : null;

  it('lists the three changes at version 2, from the time they went live', () => {
    for (const card of [LUNCH, TRAITOR, MCS]) {
      expect(latestRulesVersion(card)).toBeGreaterThanOrEqual(2);
      expect(rulesAt([card], OLD)).toEqual({ [card]: 1 });
      expect(rulesAt([card], NEW)).toEqual({ [card]: 2 });
    }
    // Peer Pressure only changed its cost: no new rules version.
    expect(latestRulesVersion(MODIFIER_IDS.peerPressure)).toBe(1);
  });

  it('Main Character Syndrome: a 3rd move without the Queen was fine under version 1; today it is refused', () => {
    const actions = [m('e2', 'e4', 'white'), m('e7', 'e5', 'black'), m('g1', 'f3', 'white'), m('b8', 'c6', 'black'), m('b1', 'c3', 'white')];
    expect(replayFrames('g', 77, { white: [MCS], black: [] }, actions)).toBeNull();
    const old = replayRecord(cardRecord(MCS, actions, OLD));
    expect(old?.frames).toHaveLength(actions.length + 1);
    expect(old?.older).toEqual({ [MCS]: 1 });
    expect(replayRecord({ ...cardRecord(MCS, actions, NEW), rules: { [MCS]: 1 } })?.frames).toHaveLength(actions.length + 1);
  });

  it('Lunch Break: an old game replays with the Queen at lunch; today the same game reads differently', () => {
    const actions = botGame(LUNCH, 77, { [LUNCH]: 1 }, 24);
    expect(actions).toHaveLength(24);
    const old = replayRecord(cardRecord(LUNCH, actions, OLD));
    expect(old?.frames).toHaveLength(actions.length + 1);
    expect(old?.older).toEqual({ [LUNCH]: 1 });
    const then = messages(old!.frames, LUNCH)!;
    expect(then.some(t => /rooks and Queen/.test(t))).toBe(true);
    const today = replayFrames('g', 77, { white: [LUNCH], black: [] }, actions, {}, undefined, currentRules([LUNCH]));
    const now = messages(today, LUNCH);
    expect(now === null || JSON.stringify(now) !== JSON.stringify(then)).toBe(true);
    if (now) expect(now.some(t => /Queen/.test(t))).toBe(false);
  });

  it('They Were The Traitor: a Queen or rook defected under version 1; today the same game does not replay the same', () => {
    // The first seed whose version 1 bot game has the Queen or a rook defect.
    let found: { seed: number; actions: ReplayAction[] } | null = null;
    for (let seed = 1; seed < 60 && !found; seed++) {
      const actions = botGame(TRAITOR, seed, { [TRAITOR]: 1 }, 70);
      const frames = replayFrames('g', seed, { white: [TRAITOR], black: [] }, actions, {}, undefined, { [TRAITOR]: 1 });
      if (messages(frames, TRAITOR)!.some(t => /White's (queen|rook) was The Traitor/.test(t))) found = { seed, actions };
    }
    expect(found).not.toBeNull();
    const { seed, actions } = found!;
    const old = replayRecord(cardRecord(TRAITOR, actions, OLD, seed));
    expect(old?.frames).toHaveLength(actions.length + 1);
    expect(old?.older).toEqual({ [TRAITOR]: 1 });
    const today = replayFrames('g', seed, { white: [TRAITOR], black: [] }, actions, {}, undefined, currentRules([TRAITOR]));
    const now = messages(today, TRAITOR);
    expect(now === null || JSON.stringify(now) !== JSON.stringify(messages(old!.frames, TRAITOR))).toBe(true);
    if (now) expect(now.some(t => /White's (queen|rook) was The Traitor/.test(t))).toBe(false);
  });
});

describe('14 Dec 2026: Death And Taxes and MINE! end en passant only for the pawn that double-stepped', () => {
  const m = (from: string, to: string, playerColor: 'white' | 'black', extra: Record<string, unknown> = {}): ReplayAction =>
    ({ t: 'move', move: { ...move(from as never, to as never, playerColor), ...extra } });
  // A recorded en passant move carries its flag, as the board builds it.
  const ep = (from: string, to: string, playerColor: 'white' | 'black') => m(from, to, playerColor, { isEnPassant: true });
  const play = (card: string, actions: ReplayAction[], rules?: Record<string, number>) =>
    replayFrames('g', 77, { white: [card], black: [] }, actions, {}, undefined, rules);

  it('Death And Taxes: White\'s 10th move double-steps while a2 is taxed; d4xe3 en passant is legal only on version 2', () => {
    const card = MODIFIER_IDS.deathAndTaxes;
    expect(latestRulesVersion(card)).toBe(2);
    const actions = [
      m('h2', 'h3', 'white'), m('d7', 'd5', 'black'), m('h3', 'h4', 'white'), m('d5', 'd4', 'black'),
      m('h4', 'h5', 'white'), m('a7', 'a6', 'black'), m('g2', 'g3', 'white'), m('a6', 'a5', 'black'),
      m('g3', 'g4', 'white'), m('b7', 'b6', 'black'), m('b1', 'c3', 'white'), m('b6', 'b5', 'black'),
      m('g1', 'f3', 'white'), m('c7', 'c6', 'black'), m('c3', 'b1', 'white'), m('c6', 'c5', 'black'),
      m('f3', 'g1', 'white'), m('h7', 'h6', 'black'),
      // 10th move: the tax takes a2 (the rearmost pawn); e4 can still be taken en passant.
      m('e2', 'e4', 'white'), ep('d4', 'e3', 'black'),
    ];
    const today = play(card, actions);
    expect(today).not.toBeNull();
    const last = today![actions.length];
    expect(last.pieces.get('a2')).toBeUndefined();
    expect(last.pieces.get('e4')).toBeUndefined();
    expect(last.pieces.get('e3')).toMatchObject({ type: 'pawn', color: 'black' });
    // Version 1 ended en passant on any tax, so the old game could not have had this capture.
    expect(play(card, actions, { [card]: 1 })).toBeNull();
  });

  it('MINE!: White\'s 8th move double-steps while the seagull carries h5; d4xe3 en passant is legal only on version 2', () => {
    const card = MODIFIER_IDS.mine;
    expect(latestRulesVersion(card)).toBe(2);
    const actions = [
      m('h2', 'h3', 'white'), m('d7', 'd5', 'black'), m('h3', 'h4', 'white'), m('d5', 'd4', 'black'),
      m('h4', 'h5', 'white'), m('a7', 'a6', 'black'), m('g2', 'g3', 'white'), m('a6', 'a5', 'black'),
      m('b1', 'c3', 'white'), m('b7', 'b6', 'black'), m('c3', 'b1', 'white'), m('b6', 'b5', 'black'),
      m('g1', 'f3', 'white'), m('c7', 'c6', 'black'),
      // 8th move: the seagull carries the lead pawn h5 back to h4; e4 can still be taken en passant.
      m('e2', 'e4', 'white'), ep('d4', 'e3', 'black'),
    ];
    const today = play(card, actions);
    expect(today).not.toBeNull();
    const last = today![actions.length];
    expect(last.pieces.get('h4')).toMatchObject({ type: 'pawn', color: 'white' });
    expect(last.pieces.get('e3')).toMatchObject({ type: 'pawn', color: 'black' });
    expect(play(card, actions, { [card]: 1 })).toBeNull();
  });
});

describe('14 Dec 2026: What\'s In The Cloud, Bro timed clouds take turns (rules version 2)', () => {
  const CLOUD = MODIFIER_IDS.smokeCloud;
  const change = RULE_CHANGES.find(c => c.card === CLOUD && c.version === 2)!;

  it('lists the change at version 2; a game from before it plays version 1', () => {
    expect(latestRulesVersion(CLOUD)).toBe(2);
    expect(rulesAt([CLOUD], new Date(Date.parse(change.since) - 60_000).toISOString())).toEqual({ [CLOUD]: 1 });
    expect(rulesAt([CLOUD], change.since)).toEqual({ [CLOUD]: 2 });
  });

  it('a replayed version 1 game gives the 2nd timed cloud to Black; today it is White\'s', () => {
    const secondCloud = (rules: Record<string, number> | undefined) => {
      const state = startReplayState('g', 77, [CLOUD], [], {}, undefined, rules);
      state.moveHistory = new Array(2 * SMOKE_EVERY_PLIES - 1).fill(undefined);
      state.turn = 'black';
      const after = smokeCloudDef.onPostMove!(state, move('a7', 'a6', 'black'));
      return [...getSmokeSquares(after).values()][0];
    };
    expect(secondCloud({ [CLOUD]: 1 })).toBe('black');
    expect(secondCloud(currentRules([CLOUD]))).toBe('white');
  });
});

describe('14 Dec 2026: Known Unknowns moves both Blind Spots at a shift (rules version 2)', () => {
  const KNOWN = MODIFIER_IDS.knownUnknowns;
  const change = RULE_CHANGES.find(c => c.card === KNOWN && c.version === 2)!;

  it('lists the change at version 2; a game from before it plays version 1', () => {
    expect(latestRulesVersion(KNOWN)).toBe(2);
    expect(rulesAt([KNOWN], new Date(Date.parse(change.since) - 60_000).toISOString())).toEqual({ [KNOWN]: 1 });
    expect(rulesAt([KNOWN], change.since)).toEqual({ [KNOWN]: 2 });
  });

  it('a replayed state reads its version: some version 1 shifts leave White\'s spot put, no version 2 shift does', () => {
    const whiteStays = (rules: Record<string, number> | undefined) => Array.from({ length: 60 }, (_, i) => {
      const state = startReplayState('g', i + 1, [KNOWN], [], {}, undefined, rules);
      const before = getBlindSpot(state, 'white')[0];
      state.moveHistory = new Array(BLIND_SPOT_SHIFT_PLIES - 1).fill(undefined);
      const after = knownUnknownsDef.onPostMove!(state, move('a2', 'a3', 'white'));
      return getBlindSpot(after, 'white')[0] === before;
    }).filter(Boolean).length;
    expect(whiteStays({ [KNOWN]: 1 })).toBeGreaterThan(0);
    expect(whiteStays(currentRules([KNOWN]))).toBe(0);
  });
});

describe('14 Dec 2026: Moneyball counts pieces other cards take (rules version 3)', () => {
  const MONEY = MODIFIER_IDS.moneyball;
  const change = RULE_CHANGES.find(c => c.card === MONEY && c.version === 3)!;

  it('lists the change at version 3; a game from before it plays version 2', () => {
    expect(latestRulesVersion(MONEY)).toBe(3);
    const before = new Date(Date.parse(change.since) - 60_000).toISOString();
    expect(rulesAt([MONEY], before)).toEqual({ [MONEY]: 2 });
    expect(rulesAt([MONEY], change.since)).toEqual({ [MONEY]: 3 });
    expect(rulesAt([MONEY], '2026-12-08T07:00:00Z')).toEqual({ [MONEY]: 1 });
  });

  it('a replayed version 2 game leaves a Berserker chain off the list; today it is on it', () => {
    const chainUnder = (rules: Record<string, number> | undefined) => {
      const state = startReplayState('g', 77, [MODIFIER_IDS.berserker], [MONEY], {}, undefined, rules);
      state.pieces.clear();
      for (const p of [
        { id: 'wk', type: 'king', color: 'white', square: 'a1' },
        { id: 'wr', type: 'rook', color: 'white', square: 'd1', isBerserker: true },
        { id: 'bk', type: 'king', color: 'black', square: 'h8' },
        { id: 'bn', type: 'knight', color: 'black', square: 'd4' },
        { id: 'bb', type: 'bishop', color: 'black', square: 'd6' },
      ] as const) state.pieces.set(p.square, { ...p, cooldowns: {} } as never);
      state.turn = 'white';
      const after = chessEngine.applyMove(state, move('d1', 'd4', 'white'));
      return (after.modifierState[MONEY] as { black?: { pool: string[] } } | undefined)?.black?.pool ?? [];
    };
    expect(chainUnder({ [MONEY]: 2 })).toEqual(['knight']);
    expect([...chainUnder(currentRules([MONEY]))].sort()).toEqual(['bishop', 'knight']);
  });
});

describe('14 Dec 2026: Spoiler Alert marks only when a Spoiler fires (rules version 2)', () => {
  const SPOILER = MODIFIER_IDS.spoilerAlert;
  const change = RULE_CHANGES.find(c => c.card === SPOILER && c.version === 2)!;

  it('lists the change at version 2; a game from before it plays version 1', () => {
    expect(latestRulesVersion(SPOILER)).toBe(2);
    expect(rulesAt([SPOILER], new Date(Date.parse(change.since) - 60_000).toISOString())).toEqual({ [SPOILER]: 1 });
    expect(rulesAt([SPOILER], change.since)).toEqual({ [SPOILER]: 2 });
  });

  it('a replayed version 1 game marks every move; today most moves mark nothing', () => {
    const marked = (rules: Record<string, number> | undefined) => {
      let state = startReplayState('g', 77, [SPOILER], [], {}, undefined, rules);
      let count = 0;
      for (let i = 0; i < 20 && state.status === 'active'; i++) {
        const m = getEggBotMove(state, state.turn)!;
        if (needsSpoilerMark(state, m)) count++;
        state = applyReplayAction(state, { t: 'move', move: m })!;
      }
      return count;
    };
    expect(marked({ [SPOILER]: 1 })).toBe(20);
    expect(marked(currentRules([SPOILER]))).toBeLessThan(20);
  });
});

describe('14 Dec 2026: Ctrl+Z keeps the move list in step with the board (rules version 2)', () => {
  const UNDO = MODIFIER_IDS.ctrlZ;
  const change = RULE_CHANGES.find(c => c.card === UNDO && c.version === 2)!;

  it('lists the change at version 2; a game from before it plays version 1', () => {
    expect(latestRulesVersion(UNDO)).toBe(2);
    expect(rulesAt([UNDO], new Date(Date.parse(change.since) - 60_000).toISOString())).toEqual({ [UNDO]: 1 });
    expect(rulesAt([UNDO], change.since)).toEqual({ [UNDO]: 2 });
  });

  it('a replayed version 1 game undoes to a short list; today the list matches the board', () => {
    const undoAfterTwoRounds = (rules: Record<string, number> | undefined) => {
      let state = startReplayState('g', 77, [UNDO], [], {}, undefined, rules);
      for (const [from, to, color] of [['e2', 'e4', 'white'], ['e7', 'e5', 'black'], ['g1', 'f3', 'white'], ['b8', 'c6', 'black']] as const) {
        state = applyReplayAction(state, { t: 'move', move: move(from, to, color) })!;
      }
      return applyReplayAction(state, { t: 'undo' });
    };
    expect(undoAfterTwoRounds({ [UNDO]: 1 })?.moveHistory).toHaveLength(1);
    expect(undoAfterTwoRounds(currentRules([UNDO]))?.moveHistory).toHaveLength(2);
  });
});
