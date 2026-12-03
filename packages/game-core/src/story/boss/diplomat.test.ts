import { describe, expect, it } from 'vitest';
import '../../modifiers/index';
import type { GameState, Move } from '../../engine/types';
import { chessEngine } from '../../engine/ChessEngine';
import { getPigeonBotMove } from '../../engine/bot';
import { seededRandom } from '../../engine/prng';
import { cloneState } from '../../engine/gameLoop';
import { pendingBossChoice, resolvePlayerChoice } from '../../engine/bossChoice';
import { getHiddenPieceIds, getVisibleSquares } from '../../engine/visibility';
import { isInCheck } from '../../engine/moveGenerator';
import { applyReplayAction, startReplayState } from '../../replay/replay';
import type { ReplayAction } from '../../replay/record';
import { storyBotMove } from '../botMove';
import { MODIFIER_IDS } from '../../modifiers/ids';
import { makeEmptyState, makePiece } from '../../modifiers/testHelpers';
import {
  DIPLOMAT_DOSSIER_ID,
  DIPLOMAT_ID,
  diplomatCards,
  diplomatProxyAnswer,
  getDiplomatState,
  getDiplomatView,
  outcomeRounds,
  type DiplomatState,
  type Treaty,
} from './diplomat';
import { DIPLOMAT_TUNING, TREATIES } from './diplomatData';

const cards = (opts: { gossip?: boolean; dossier?: boolean } = {}) => diplomatCards(opts).map(p => p.id);
const start = (seed = 3, opts: { gossip?: boolean; dossier?: boolean; relics?: string[]; white?: string[] } = {}) =>
  startReplayState(`dip-${seed}`, seed, opts.white ?? [], cards(opts), { white: opts.relics ?? [] });

/** Plays a boss game: Viktor a Pigeon d1 answering by the proxy, the Diplomat a Pigeon d1. */
function play(seed: number, plies: number, opts: Parameters<typeof start>[1] = {}, check?: (before: GameState, after: GameState) => void, answer?: (s: GameState) => 'accept' | 'refuse'): { state: GameState; actions: ReplayAction[] } {
  let state = start(seed, opts);
  const random = seededRandom(seed * 31 + 7);
  const actions: ReplayAction[] = [];
  for (let i = 0; i < plies && state.status === 'active'; i++) {
    const waiting = pendingBossChoice(state);
    let action: ReplayAction;
    if (waiting) {
      action = { t: 'bossChoice', choice: answer ? { id: DIPLOMAT_ID, data: { answer: answer(state) } } : resolvePlayerChoice(state)! };
    } else {
      const move = state.turn === 'white'
        ? getPigeonBotMove(state, 'white', { depth: 1, timeBudgetMs: Infinity, random })
        : storyBotMove(state, 'black', { bot: 'pigeon', depth: 1 });
      if (!move) break;
      action = { t: 'move', move };
    }
    const next = applyReplayAction(state, action);
    if (!next) throw new Error(`action refused at ply ${state.moveHistory.length}`);
    check?.(state, next);
    actions.push(action);
    state = next;
  }
  return { state, actions };
}

/** Lays a Treaty by hand, due now. */
function withTreaty(state: GameState, treaty: Partial<Treaty> & Pick<Treaty, 'id'>, extra: Partial<DiplomatState> = {}): GameState {
  const next = cloneState(state);
  const s = getDiplomatState(next)!;
  const round = next.flags.fullMoveNumber;
  next.modifierState = { ...next.modifierState, [DIPLOMAT_ID]: { ...s, treaty: { laidRound: round, answerRound: round, marks: {}, extend: 0, ...treaty }, nextAt: 99, ...extra } };
  return next;
}

const answer = (state: GameState, a: 'accept' | 'refuse') => applyReplayAction(state, { t: 'bossChoice', choice: { id: DIPLOMAT_ID, data: { answer: a } } })!;
/** Plays one round of `moves` (White then Black), starting the next round's turn. */
const round = (state: GameState, white: Move, black: Move) => chessEngine.applyMove(chessEngine.applyMove(state, white), black);
const m = (from: string, to: string, color: 'white' | 'black'): Move => ({ from: from as never, to: to as never, playerColor: color });

/** A small board with the Diplomat's Terms only. */
function small(pieces: ReturnType<typeof makePiece>[]): GameState {
  return chessEngine.activateModifiers(makeEmptyState(pieces), [DIPLOMAT_ID]);
}

describe('the Diplomat', () => {
  it('starts in Opening Pleasantries; fixed cards are Poker Face, Sus and Terms', () => {
    const s = getDiplomatState(start())!;
    expect(s.session).toBe(1);
    expect(s.treaty).toBeNull();
    expect(cards()).toEqual([MODIFIER_IDS.pokerFace, MODIFIER_IDS.sus, DIPLOMAT_ID]);
  });

  it('lays the first Treaty at the end of round 4; Viktor must answer before he moves; it starts a round later', () => {
    let state = start(5);
    let seen = false;
    const result = play(5, 30, {}, (before, after) => {
      const s = getDiplomatState(after)!;
      if (s.treaty && !seen) {
        seen = true;
        // Round 5, unless a Session began that round (nothing else is laid then).
        expect(after.flags.fullMoveNumber).toBe(s.session === 1 ? DIPLOMAT_TUNING.firstAnswerRound : s.treaty.laidRound);
        expect(s.treaty.laidRound).toBeGreaterThanOrEqual(DIPLOMAT_TUNING.firstAnswerRound);
        expect(pendingBossChoice(after)).toEqual({ id: DIPLOMAT_ID, kind: 'treaty', by: 'player' });
        // No move while a Treaty waits.
        const move = getPigeonBotMove(after, 'white', { depth: 1, timeBudgetMs: Infinity });
        expect(applyReplayAction(after, { t: 'move', move: move! })).toBeNull();
      }
    });
    expect(seen).toBe(true);
    state = result.state;
    expect(getDiplomatState(state)!.stats.laid).toBeGreaterThan(0);
  });

  it('with the Gossip or the Lorgnette the first Treaty shows a round early', () => {
    for (const opts of [{ gossip: true }, { relics: ['lorgnette'] }]) {
      let laid = 0;
      play(5, 12, opts, (_, after) => {
        const s = getDiplomatState(after)!;
        if (s.treaty && !laid) laid = s.treaty.laidRound;
      });
      expect(laid).toBe(DIPLOMAT_TUNING.firstAnswerRound - 1);
    }
  });

  it('Ceasefire accepted: no captures for one round, except out of check; refused: fog on both sides', () => {
    const base = small([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'd1'), makePiece('pawn', 'black', 'd5'), makePiece('king', 'black', 'h8')]);
    const laid = withTreaty(base, { id: 'ceasefire' });
    let s = answer(laid, 'accept');
    expect(chessEngine.validateMove(s, m('d1', 'd5', 'white')).valid).toBe(true); // not started yet
    s = round(s, m('d1', 'd2', 'white'), m('h8', 'g8', 'black'));
    expect(chessEngine.validateMove(s, m('d2', 'd5', 'white')).valid).toBe(false);
    s = round(s, m('a1', 'b1', 'white'), m('g8', 'h8', 'black'));
    expect(chessEngine.validateMove(s, m('d2', 'd5', 'white')).valid).toBe(true);

    let f = answer(withTreaty(base, { id: 'ceasefire' }), 'refuse');
    expect(getVisibleSquares(f, 'white')).toBeNull();
    f = round(f, m('d1', 'd2', 'white'), m('h8', 'g8', 'black'));
    expect(getVisibleSquares(f, 'white')!.has('h8')).toBe(false);
    expect(getVisibleSquares(f, 'black')!.has('a1')).toBe(false);
    // The Diplomat's bot sees only what a player sees.
    expect(getVisibleSquares(f, 'black')!.has('g8')).toBe(true);
  });

  it('Diplomatic Immunity: accepted, both marks are safe; refused, only theirs, for one round', () => {
    const base = small([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'd1'), makePiece('rook', 'black', 'd8'), makePiece('king', 'black', 'h8')]);
    const ids = { white: base.pieces.get('d1')!.id, black: base.pieces.get('d8')!.id };
    const marks = { pieces: ids };
    let s = round(answer(withTreaty(base, { id: 'immunity', marks }), 'accept'), m('a1', 'b1', 'white'), m('h8', 'g8', 'black'));
    expect(chessEngine.validateMove(s, m('d1', 'd8', 'white')).valid).toBe(false);
    let r = round(answer(withTreaty(base, { id: 'immunity', marks }), 'refuse'), m('a1', 'b1', 'white'), m('h8', 'h7', 'black'));
    expect(chessEngine.validateMove(r, m('d1', 'd8', 'white')).valid).toBe(false);
    r = round(r, m('b1', 'a1', 'white'), m('d8', 'd7', 'black'));
    expect(chessEngine.validateMove(r, m('d1', 'd7', 'white')).valid).toBe(true);
    expect(outcomeRounds({ id: 'immunity', extend: 0 }, 'refuse')).toBe(1);
  });

  it('Trade Embargo refused: only Viktor\'s Queen is held', () => {
    const base = small([makePiece('king', 'white', 'a1'), makePiece('queen', 'white', 'd1'), makePiece('queen', 'black', 'd8'), makePiece('pawn', 'black', 'h5'), makePiece('pawn', 'white', 'h4'), makePiece('king', 'black', 'h8')]);
    const s = round(answer(withTreaty(base, { id: 'embargo' }), 'refuse'), m('a1', 'b1', 'white'), m('h8', 'g8', 'black'));
    expect(chessEngine.validateMove(s, m('d1', 'd8', 'white')).valid).toBe(false);
    const theirs = { ...chessEngine.applyMove(s, m('b1', 'a1', 'white')) };
    expect(chessEngine.validateMove(theirs, m('d8', 'd1', 'black')).valid).toBe(true);
  });

  it('Border Agreement: nothing lands on or crosses the file; in check any move is allowed', () => {
    const base = small([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'b4'), makePiece('king', 'black', 'h8')]);
    const s = round(answer(withTreaty(base, { id: 'border', marks: { file: 'd' } }), 'refuse'), m('a1', 'a2', 'white'), m('h8', 'g8', 'black'));
    expect(chessEngine.validateMove(s, m('b4', 'd4', 'white')).valid).toBe(false);
    expect(chessEngine.validateMove(s, m('b4', 'f4', 'white')).valid).toBe(false);
    expect(chessEngine.validateMove(s, m('b4', 'c4', 'white')).valid).toBe(true);
    // Queenside castling with the b-file closed: the rook would cross it.
    const castle = small([makePiece('king', 'white', 'e1'), makePiece('rook', 'white', 'a1'), makePiece('king', 'black', 'h8')]);
    const c = round(answer(withTreaty(castle, { id: 'border', marks: { file: 'b' } }), 'refuse'), m('a1', 'a2', 'white'), m('h8', 'g8', 'black'));
    const back = round(c, m('a2', 'a1', 'white'), m('g8', 'h8', 'black'));
    expect(chessEngine.validateMove(back, m('e1', 'c1', 'white')).valid).toBe(false);
  });

  it('Lights Out: every piece but the Kings is hidden from the other side', () => {
    const base = small([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'b4'), makePiece('knight', 'black', 'f6'), makePiece('king', 'black', 'h8')]);
    const s = round(answer(withTreaty(base, { id: 'lightsOut' }), 'accept'), m('a1', 'a2', 'white'), m('h8', 'g8', 'black'));
    const hidden = getHiddenPieceIds(s, 'white');
    expect(hidden.has(s.pieces.get('f6')!.id)).toBe(true);
    expect(hidden.has(s.pieces.get('g8')!.id)).toBe(false);
    expect(getHiddenPieceIds(s, 'black').has(s.pieces.get('b4')!.id)).toBe(true);
  });

  it('The Concession: the piece comes back on its square and castling is gone; a square that would give check gives nothing', () => {
    const base = small([makePiece('king', 'white', 'e1'), makePiece('rook', 'white', 'h1'), makePiece('king', 'black', 'e8')]);
    const ok = round(answer(withTreaty(base, { id: 'concession', marks: { squares: { white: 'a1' }, returns: { white: 'rook' } } }), 'accept'), m('h1', 'h2', 'white'), m('e8', 'd8', 'black'));
    expect(ok.pieces.get('a1')).toMatchObject({ type: 'rook', color: 'white' });
    expect(ok.flags.castlingRights.white).toEqual({ kingSide: false, queenSide: false });
    const bad = round(answer(withTreaty(base, { id: 'concession', marks: { squares: { white: 'd1' }, returns: { white: 'rook' } } }), 'accept'), m('h1', 'h2', 'white'), m('e8', 'd8', 'black'));
    expect(bad.pieces.get('d1')).toBeUndefined();
    expect(isInCheck(bad, 'black')).toBe(false);
    expect(getDiplomatState(bad)!.stats.fizzled).toBe(1);
  });

  it('Noted: from Hard Bargaining a Noted refusal makes the next Refuse outcome a round longer; the Dossier spends the first', () => {
    const base = small([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'b4'), makePiece('king', 'black', 'h8')]);
    const noted = answer(withTreaty(base, { id: 'prisoners' }, { session: 2 }), 'refuse');
    expect(getDiplomatState(noted)!.extend).toBe(1);
    expect(getDiplomatState(noted)!.effect).toBeNull();
    const early = answer(withTreaty(base, { id: 'prisoners' }, { session: 1 }), 'refuse');
    expect(getDiplomatState(early)!.extend).toBe(0);
    const dossier = answer(withTreaty(base, { id: 'prisoners' }, { session: 2, dossier: true }), 'refuse');
    expect(getDiplomatState(dossier)!.extend).toBe(0);
    expect(getDiplomatState(dossier)!.dossier).toBe(false);
    // The extra round lands on the next Refuse outcome, then is spent.
    const next = answer(withTreaty(noted, { id: 'embargo', extend: 1 }), 'refuse');
    const e = getDiplomatState(next)!.effect!;
    expect(e.endRound - e.startRound).toBe(2);
    expect(getDiplomatState(next)!.extend).toBe(0);
    expect(DIPLOMAT_DOSSIER_ID).toBe('BOSS-diplomat-dossier');
  });

  it('three refusals move to Hard Bargaining; the Final Offer comes in Session 3; accepted it is a draw, refused there are no more Treaties', () => {
    const { state } = play(11, 160, {}, undefined, () => 'refuse');
    const s = getDiplomatState(state)!;
    expect(s.session).toBeGreaterThanOrEqual(2);
    // Three refusals in Session 1 move to Session 2, not straight to the Final Offer.
    const early = cloneState(start(4));
    early.modifierState = { ...early.modifierState, [DIPLOMAT_ID]: { ...getDiplomatState(early)!, refusedInSession: 3, tick: -1 } };
    const moved = chessEngine.beginTurn(early);
    expect(getDiplomatState(moved)!.session).toBe(2);
    const base = small([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8')]);
    const draw = answer(withTreaty(base, { id: 'finalOffer' }, { session: 3 }), 'accept');
    expect(draw.status).toBe('draw');
    const refused = answer(withTreaty(base, { id: 'finalOffer' }, { session: 3 }), 'refuse');
    expect(getDiplomatState(refused)!.closed).toBe(true);
    expect(getDiplomatState(refused)!.masks).toBe(2);
  });

  it('never marks a King, never checks Viktor by starting, and fog Treaties never come with a fog card in play', () => {
    for (let seed = 1; seed <= 6; seed++) {
      play(seed, 140, seed % 2 ? { white: [MODIFIER_IDS.darkAndScared] } : {}, (before, after) => {
        const s = getDiplomatState(after)!;
        for (const id of Object.values(s.treaty?.marks.pieces ?? {})) {
          const piece = [...after.pieces.values()].find(p => p.id === id);
          expect(piece?.type).not.toBe('king');
        }
        if (seed % 2 && s.treaty) expect(['ceasefire', 'lightsOut']).not.toContain(s.treaty.id);
        // An outcome starting at Viktor's turn never puts him in check by itself.
        const started = s.effect?.started && !getDiplomatState(before)!.effect?.started;
        if (started && before.turn === 'black' && !isInCheck(chessEngine.applyMove(cloneState(before), after.moveHistory[after.moveHistory.length - 1].move), 'white')) {
          expect(isInCheck(after, 'white')).toBe(false);
        }
      });
    }
  });

  it('replays rebuild the whole fight from the recorded answers', () => {
    const { state, actions } = play(21, 120);
    let again = start(21);
    for (const a of actions) again = applyReplayAction(again, a)!;
    expect(again.moveHistory.length).toBe(state.moveHistory.length);
    // Piece ids are random per game, so compare everything but the marked ids.
    const plain = (x: GameState) => JSON.stringify(getDiplomatState(x), (k, v) => (k === 'pieces' || k === 'revealed' ? undefined : v));
    expect(plain(again)).toBe(plain(state));
    expect(again.moveHistory.map(r => r.notation)).toEqual(state.moveHistory.map(r => r.notation));
    expect(getDiplomatState(state)!.stats.laid).toBeGreaterThan(1);
  });

  it('the view shows both outcomes in plain words; the proxy always answers', () => {
    const base = small([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'b4'), makePiece('king', 'black', 'h8')]);
    const laid = withTreaty(base, { id: 'border', marks: { file: 'c' }, extend: 1 });
    const view = getDiplomatView(laid)!;
    expect(view.treaty!.name).toBe(TREATIES.border.name);
    expect(view.treaty!.refuse).toContain('2 rounds');
    expect(view.treaty!.acceptSquares).toContain('c4');
    expect(view.treaty!.due).toBe(true);
    expect(['accept', 'refuse']).toContain(diplomatProxyAnswer(laid));
  });
});
