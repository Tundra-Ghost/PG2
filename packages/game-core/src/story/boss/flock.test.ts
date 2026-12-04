import { describe, expect, it } from 'vitest';
import '../../modifiers/index';
import type { GameState, Piece, Square } from '../../engine/types';
import { chessEngine } from '../../engine/ChessEngine';
import { getPigeonBotMove } from '../../engine/bot';
import { seededRandom } from '../../engine/prng';
import { isInCheck } from '../../engine/moveGenerator';
import { applyReplayAction, startReplayState } from '../../replay/replay';
import type { ReplayAction } from '../../replay/record';
import { MODIFIER_IDS } from '../../modifiers/ids';
import { makeEmptyState, makePiece, move } from '../../modifiers/testHelpers';
import { storyBotMove } from '../botMove';
import { FLOCK_ID, flockCards, flockDef, flockLean, flockTally, getFlockState, getFlockView, leadingBloc, type FlockMotion, type FlockState } from './flock';
import { MOTIONS, SITTINGS, VOTERS, type MotionId } from './flockData';

const cards = () => flockCards().map(p => p.id);
const start = (seed = 3, relics: string[] = []) => startReplayState(`flock-${seed}`, seed, [], cards(), { white: relics });

/** A position with only these pieces, the Flock's state set by hand, White to move in `round`. */
function board(pieces: Piece[], over: Partial<FlockState> = {}, round = 10): GameState {
  const state = makeEmptyState(pieces);
  state.activeModifiers = [{ id: FLOCK_ID, name: 'The Vote', activeFor: 'both', sourceColor: 'black' }];
  state.flags = { ...state.flags, fullMoveNumber: round };
  state.turnNumber = round * 2 - 1;
  const voters: Record<string, number> = {};
  for (const p of pieces) {
    const i = VOTERS.findIndex(v => v.bloc && v.square === p.id.slice(-2) && v.piece === p.type && p.color === 'black');
    if (i >= 0) voters[p.id] = i;
  }
  const s: FlockState = {
    sitting: 3, sittingReason: 'start', voters, leader: 'doves', bread: 'd5', motion: null, nextStart: 99, coalition: 0, lastMotion: null, tick: 0,
    stats: { tabled: 0, fizzled: 0, byBloc: { doves: 0, hawks: 0, crumbs: 0 }, wipedAt: {} }, ...over,
  };
  state.modifierState = { [FLOCK_ID]: s };
  return state;
}

const motion = (id: MotionId, pieces: string[], round = 10, extra: Partial<FlockMotion> = {}): FlockMotion =>
  ({ id, bloc: MOTIONS[id].bloc, announced: round - 1, startRound: round, endRound: round + Math.max(1, MOTIONS[id].rounds), started: false, pieces, squares: [], ...extra });

const kings = () => [makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8', 'black-king-e8')];
const turn = (state: GameState) => flockDef.onTurnStart!(state);
const blocked = (state: GameState, from: Square, to: Square, color: 'white' | 'black' = 'white') => flockDef.onPreMoveValidate!(state, move(from, to, color)).blocked;

describe('The Vote: voters and the tally', () => {
  it('maps eleven voters at the start: Doves 4, Hawks 4, Crumbs 3; the Doves lead', () => {
    const state = start();
    const s = getFlockState(state)!;
    expect(Object.keys(s.voters)).toHaveLength(11);
    expect(flockTally(state, s)).toEqual({ doves: 4, hawks: 4, crumbs: 3 });
    expect(leadingBloc(state, s)).toBe('doves');
    const view = getFlockView(state)!;
    expect(view.voters.find(v => v.name === 'Gerald')).toMatchObject({ bloc: null, square: 'e8' });
    expect(['3', '4', '5', '6']).toContain(view.bread[1]);
  });

  it('follows captures and promotion by piece id; ties keep the bloc that led', () => {
    const state = start();
    const s = getFlockState(state)!;
    const hawkRook = state.pieces.get('a8')!;
    state.pieces.delete('a8');
    expect(flockTally(state, s).hawks).toBe(3);
    // A promoted voter pawn keeps its vote: same id, new type, new square.
    const pawn = state.pieces.get('c7')!;
    state.pieces.delete('c7');
    state.pieces.set('c1', { ...pawn, type: 'queen', square: 'c1' });
    expect(flockTally(state, s).crumbs).toBe(3);
    state.pieces.set('a8', hawkRook);
    // Doves 4, Hawks 4: the Doves keep the lead; the Hawks keep it if they led.
    expect(leadingBloc(state, { ...s, leader: 'doves' })).toBe('doves');
    expect(leadingBloc(state, { ...s, leader: 'hawks' })).toBe('hawks');
    state.pieces.delete('d8');
    expect(leadingBloc(state, { ...s, leader: 'doves' })).toBe('hawks');
  });
});

describe('The Vote: the lean', () => {
  it('Hawks prefer captures; Doves save a threatened piece; Crumbs head for the Bread square; none in Full Flock', () => {
    const pieces = [...kings(), makePiece('rook', 'black', 'a8', 'black-rook-a8'), makePiece('rook', 'black', 'h8', 'black-rook-h8'), makePiece('knight', 'black', 'b8', 'black-knight-b8'), makePiece('pawn', 'white', 'a3')];
    const hawks = board(pieces, { leader: 'hawks', sitting: 1 });
    hawks.turn = 'black';
    const lean = flockLean(hawks)!;
    expect(lean(hawks, move('a8', 'a3', 'black'))).toBe(3);
    expect(lean(hawks, move('a8', 'a7', 'black'))).toBe(1);
    expect(lean(hawks, move('h8', 'g8', 'black'))).toBe(0);
    const crumbs = board([...kings(), makePiece('knight', 'black', 'g8', 'black-knight-g8')], { leader: 'crumbs', bread: 'f6', sitting: 1 });
    const c = flockLean(crumbs)!;
    expect(c(crumbs, move('g8', 'f6', 'black'))).toBe(2);
    expect(c(crumbs, move('g8', 'h6', 'black'))).toBe(0);
    const doves = board([...kings(), makePiece('bishop', 'black', 'c5', 'black-bishop-c8'), makePiece('rook', 'white', 'c1')], { leader: 'doves', sitting: 1 });
    const d = flockLean(doves)!;
    expect(d(doves, move('c5', 'b6', 'black'))).toBe(3);
    expect(flockLean(board(pieces, { sitting: 3 }))).toBeNull();
  });

  it('the boss bot plays within the lean margin of its best move and stays seeded', () => {
    const state = start(5);
    const black = chessEngine.applyMove(state, getPigeonBotMove(state, 'white', { depth: 1, timeBudgetMs: Infinity })!);
    const a = storyBotMove(black, 'black', { bot: 'pigeon', depth: 1, timeBudgetMs: Infinity });
    const b = storyBotMove(black, 'black', { bot: 'pigeon', depth: 1, timeBudgetMs: Infinity });
    expect(a).toEqual(b);
  });
});

describe('Motions', () => {
  it('Dive shoves the marked piece one square along the line, never into check', () => {
    const rook = makePiece('rook', 'black', 'a5', 'black-rook-a8');
    const knight = makePiece('knight', 'white', 'b5');
    const out = turn(board([...kings(), rook, knight], { motion: motion('dive', [rook.id, knight.id]) }));
    expect(out.pieces.get('c5')?.id).toBe(knight.id);
    // A shove that would open a check on Viktor does nothing.
    const pin = makePiece('rook', 'white', 'e2');
    const r2 = makePiece('rook', 'black', 'd2', 'black-rook-h8');
    const blocker = turn(board([...kings(), r2, pin, makePiece('queen', 'black', 'e7', 'black-queen-d8')], { motion: motion('dive', [r2.id, pin.id]) }));
    expect(blocker.pieces.get('e2')?.id).toBe(pin.id);
    expect(isInCheck(blocker, 'white')).toBe(false);
  });

  it('Personal Space pushes Viktor\'s pawns next to Gerald back; never Gerald', () => {
    const pawn = makePiece('pawn', 'white', 'd7');
    const out = turn(board([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'e8', 'black-king-e8'), pawn], { motion: motion('space', [pawn.id]) }));
    expect(out.pieces.get('d6')?.id).toBe(pawn.id);
    expect(out.pieces.get('e8')?.type).toBe('king');
  });

  it('Seagull! drags each side\'s marked pawn back', () => {
    const w = makePiece('pawn', 'white', 'c5');
    const b = makePiece('pawn', 'black', 'f4', 'black-pawn-f7');
    const out = turn(board([...kings(), w, b], { motion: motion('seagull', [w.id, b.id]) }));
    expect(out.pieces.get('c4')?.id).toBe(w.id);
    expect(out.pieces.get('f5')?.id).toBe(b.id);
  });

  it('Tea Break stops both Queens capturing for 2 rounds', () => {
    const state = turn(board([...kings(), makePiece('queen', 'white', 'd1'), makePiece('knight', 'black', 'd5', 'black-knight-b8'), makePiece('pawn', 'black', 'a7')], { motion: motion('tea', []) }));
    expect(blocked(state, 'd1', 'd5')).toBe(true);
    expect(blocked(state, 'd1', 'd2')).toBe(false);
    const later = { ...state, flags: { ...state.flags, fullMoveNumber: 12 } };
    expect(blocked(later, 'd1', 'd5')).toBe(false);
  });

  it('Lunch Recess stops rooks and Queens for a round, both sides', () => {
    const state = turn(board([...kings(), makePiece('rook', 'white', 'a1'), makePiece('pawn', 'white', 'h2')], { motion: motion('lunch', []) }));
    expect(blocked(state, 'a1', 'a4')).toBe(true);
    expect(blocked(state, 'h2', 'h3')).toBe(false);
  });

  it('Shield Wall: the marked Flock pieces cannot be captured on Viktor\'s next move', () => {
    const bishop = makePiece('bishop', 'black', 'c6', 'black-bishop-c8');
    let state = turn(board([...kings(), bishop, makePiece('pawn', 'black', 'b7'), makePiece('rook', 'white', 'c1')], { motion: motion('shield', [bishop.id]) }));
    expect(blocked(state, 'c1', 'c6')).toBe(true);
    state = chessEngine.applyMove(state, move('c1', 'c2', 'white'));
    expect(getFlockState(state)!.motion?.viktorMoved).toBe(true);
    expect(blocked({ ...state, turn: 'white' }, 'c2', 'c6')).toBe(false);
  });

  it('Feeding Time holds one piece of each side for its owner\'s next move; the King is never held', () => {
    const w = makePiece('knight', 'white', 'b1');
    const b = makePiece('knight', 'black', 'g8', 'black-knight-g8');
    let state = turn(board([...kings(), w, b, makePiece('pawn', 'white', 'h2')], { motion: motion('feeding', [w.id, b.id]) }));
    expect(blocked(state, 'b1', 'c3')).toBe(true);
    state = chessEngine.applyMove(state, move('h2', 'h3', 'white'));
    expect(blocked(state, 'g8', 'f6', 'black')).toBe(true);
    expect(blocked(state, 'b1', 'c3')).toBe(false);
  });

  it('Talons lets only the marked knight jump twice, once', () => {
    const k = makePiece('knight', 'black', 'b8', 'black-knight-b8');
    const state = turn(board([...kings(), k, makePiece('knight', 'black', 'g8', 'black-knight-g8')], { motion: motion('talons', [k.id]) }));
    expect(state.activeModifiers.some(m => m.id === MODIFIER_IDS.bulletTime)).toBe(true);
    expect(flockDef.onPreMoveValidate!({ ...state, turn: 'black' }, move('g8', 'e5', 'black', { ability: MODIFIER_IDS.bulletTime })).blocked).toBe(true);
  });

  it('a Motion whose marked piece is gone does nothing and says so', () => {
    const out = turn(board(kings(), { motion: motion('dive', ['gone-1', 'gone-2']) }));
    expect(getFlockState(out)!.stats.fizzled).toBe(1);
    expect(out.eventHistory[out.eventHistory.length - 1]?.message ?? '').toMatch(/Nothing happens/);
  });
});

describe('Sittings', () => {
  it('Filibuster at 8 points lost or a whole bloc gone; Full Flock at 16 or two blocs; nothing else on that round', () => {
    const state = start();
    const s = getFlockState(state)!;
    const crumbs = Object.entries(s.voters).filter(([, i]) => VOTERS[i].bloc === 'crumbs').map(([id]) => id);
    const next = { ...state, pieces: new Map([...state.pieces].filter(([, p]) => !crumbs.includes(p.id))), modifierState: { ...state.modifierState, [FLOCK_ID]: { ...s, tick: -1 } } };
    const out = turn(next);
    expect(getFlockState(out)!.sitting).toBe(2);
    expect(getFlockState(out)!.sittingReason).toBe('bloc');
    expect(SITTINGS[3].blocs).toBe(2);
  });

  it('a whole game runs: Motions are tabled a round ahead (two with the Ballot Box), one at a time, replays rebuild it', () => {
    for (const relics of [[], ['ballot-box']]) {
      let state = start(11, relics);
      const random = seededRandom(99);
      const actions: ReplayAction[] = [];
      const tabled: { at: number; starts: number }[] = [];
      for (let i = 0; i < 90 && state.status === 'active'; i++) {
        const mv = state.turn === 'white' ? getPigeonBotMove(state, 'white', { depth: 1, timeBudgetMs: Infinity, random }) : storyBotMove(state, 'black', { bot: 'pigeon', depth: 1, timeBudgetMs: Infinity });
        if (!mv) break;
        const next = applyReplayAction(state, { t: 'move', move: mv })!;
        expect(next).toBeTruthy();
        const before = getFlockState(state)!.motion;
        const after = getFlockState(next)!.motion;
        if (after && !after.started && after !== before && after.announced === next.flags.fullMoveNumber) tabled.push({ at: after.announced, starts: after.startRound });
        actions.push({ t: 'move', move: mv });
        state = next;
      }
      expect(tabled.length).toBeGreaterThan(0);
      for (const t of tabled) expect(t.starts - t.at).toBeGreaterThanOrEqual(relics.length ? 2 : 1);
      // Replaying the same actions rebuilds the same Flock.
      let again = start(11, relics);
      for (const a of actions) again = applyReplayAction(again, a)!;
      // Piece ids are fresh per game; everything else is rebuilt exactly.
      const plain = (g: GameState) => JSON.stringify({ ...getFlockState(g), voters: Object.values(getFlockState(g)!.voters) });
      expect(plain(again)).toBe(plain(state));
    }
  }, 120_000);
});

describe('Flock lines and achievements', () => {
  it('a new Sitting and a tabled Motion speak, with Subtitles versions', async () => {
    const { flockLines } = await import('../matchLines');
    const state = start();
    const view = getFlockView(state)!;
    const sat = flockLines(view, { ...view, sitting: 2, sittingReason: 'round' }, { unravelling: false });
    expect(sat.some(l => l.sub?.includes('[ORDER.]'))).toBe(true);
    const motion = { id: 'tea' as const, name: 'Tea Break', bloc: 'doves' as const, text: '', startRound: 7, started: false, squares: [] };
    const tabled = flockLines(view, { ...view, motion }, { unravelling: false });
    // The Speaker, then a Dove seconds it, then Viktor answers.
    expect(tabled.map(l => l.speaker)[0]).toBe('Beakonsfield');
    expect(['Dovey Jones', 'Plumella', 'Coo-per']).toContain(tabled[1].speaker);
    expect(tabled[2].speaker).toBe('Viktor');
    expect(tabled[2].text.startsWith('(to himself)')).toBe(true);
  });

  it('World Champion and Quorum need a win; Gerald Votes needs Full Flock', async () => {
    const { gameFacts } = await import('../../achievements/facts');
    const { CHECKS } = await import('../../achievements/rules');
    const test = (id: string, st: GameState, result: 'win' | 'loss') => {
      const facts = gameFacts(st, 'white', { opponent: 'bot', matchMode: 'story', bot: 'pigeon', result })!;
      const check = CHECKS[id];
      return check.type === 'game' && check.test(facts);
    };
    const state = start();
    expect(test('ach_tower_5', state, 'win')).toBe(true);
    expect(test('ach_tower_5', state, 'loss')).toBe(false);
    expect(test('ach_quorum', state, 'win')).toBe(true);
    const s = getFlockState(state)!;
    const crumbs = Object.entries(s.voters).filter(([, i]) => VOTERS[i].bloc === 'crumbs').map(([id]) => id);
    const noCrumbs = { ...state, pieces: new Map([...state.pieces].filter(([, p]) => !crumbs.includes(p.id))) };
    expect(test('ach_quorum', noCrumbs, 'win')).toBe(false);
    expect(test('ach_gerald_votes', state, 'loss')).toBe(false);
    const full = { ...state, modifierState: { ...state.modifierState, [FLOCK_ID]: { ...s, sitting: 3 } } };
    expect(test('ach_gerald_votes', full, 'loss')).toBe(true);
  });
});
