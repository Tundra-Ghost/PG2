import { describe, expect, it } from 'vitest';
// Registers every modifier definition.
import '../index';
import { chessEngine } from '../engine/ChessEngine';
import { activateDraftModifiers } from '../engine/gameLoop';
import { seatToMove } from '../engine/seats';
import { seatHP } from '../engine/team';
import { getHiddenPieceIds } from '../engine/visibility';
import { redactForViewer } from '../net/redact';
import { MODIFIER_IDS } from '../modifiers/ids';
import { getShownNotation, getShownType, getSusPieces } from '../modifiers/definitions/sus';
import { isMasqueradeOn } from '../modifiers/definitions/masquerade';
import { getOwnCups, isCup } from '../modifiers/definitions/shell-game';
import { getCamouflageCountdown } from '../modifiers/definitions/camouflage';
import { move } from '../modifiers/testHelpers';
import type { GameState, Piece, Seat } from '../engine/types';
import { startTwoVsOneGame } from './twoVsOneSetup';

const S = MODIFIER_IDS;
const byId = (state: GameState, id: string): Piece => [...state.pieces.values()].find(p => p.id === id)!;
const start = (A: string[], B: string[], bot: string[] = []) => startTwoVsOneGame({ picks: { A, B, bot } }, 7);

/** Real HP must survive the bot's view, whatever the card shows it. */
function expectBotViewKeepsHP(state: GameState) {
  const view = redactForViewer(state, 'black');
  for (const seat of ['A', 'B'] as Seat[]) expect(seatHP(view, seat)).toBe(seatHP(state, seat));
}

describe('2v1 disguises: Sus', () => {
  it('both friends draft Sus: each disguises one of their own pieces, and neither overwrites the other', () => {
    const state = start([S.sus], [S.sus]);
    const disguises = getSusPieces(state, 'white');
    expect(disguises).toHaveLength(2);
    expect(disguises.map(d => byId(state, d.pieceId).seat).sort()).toEqual(['A', 'B']);
    for (const d of disguises) expect(d.shownAs).not.toBe(byId(state, d.pieceId).type);
  });

  it('the bot sees the disguises; both friends see the truth; the bot\'s view keeps real HP', () => {
    const state = start([S.sus], [S.sus]);
    for (const d of getSusPieces(state, 'white')) {
      const piece = byId(state, d.pieceId);
      expect(getShownType(state, piece, 'black')).toBe(d.shownAs);
      expect(getShownType(state, piece, 'white')).toBe(piece.type);
      expect(redactForViewer(state, 'black').pieces.get(piece.square)!.type).toBe(d.shownAs);
      expect(redactForViewer(state, 'white').pieces.get(piece.square)!.type).toBe(piece.type);
    }
    // The friends' one view keeps both disguises (for the board marker); the bot's keeps none.
    expect(getSusPieces(redactForViewer(state, 'white'), 'white')).toHaveLength(2);
    expect(getSusPieces(redactForViewer(state, 'black'), 'white')).toHaveLength(0);
    expectBotViewKeepsHP(state);
  });

  it('the bot\'s Sus fools both friends', () => {
    const state = start([], [], [S.sus]);
    const [d] = getSusPieces(state, 'black');
    expect(byId(state, d.pieceId).seat).toBe('bot');
    expect(redactForViewer(state, 'white').pieces.get(byId(state, d.pieceId).square)!.type).toBe(d.shownAs);
  });

  it('capturing one friend\'s disguised piece unmasks only that one', () => {
    let state = start([S.sus], [S.sus]);
    const [a, b] = ['A', 'B'].map(seat => getSusPieces(state, 'white').find(d => byId(state, d.pieceId).seat === seat)!);
    const target = byId(state, a.pieceId);
    // Put a bot rook next to A's disguised piece and let the bot take it.
    const pieces = new Map(state.pieces);
    const from = target.square === 'a2' ? 'a3' : (`${target.square[0]}3` as Piece['square']);
    pieces.delete(from);
    pieces.set(from, { id: 'black-rook-x', type: 'rook', color: 'black', square: from, seat: 'bot', cooldowns: {} });
    state = { ...state, pieces, seats: { ...state.seats!, index: 1 }, turn: 'black' };
    state = chessEngine.applyMove(state, move(from, target.square, 'black'));
    expect(getSusPieces(state, 'white').map(d => d.pieceId)).toEqual([b.pieceId]);
    // The unmask is A's card event, though the bot's move set it off and both friends drafted Sus.
    expect(state.eventHistory.filter(e => e.modifierId === S.sus).slice(-1)[0]?.seat).toBe('A');
  });

  it('a friend\'s army swap remaps only that friend\'s disguise', () => {
    const base = start([S.sus], [S.sus]);
    const withKnight = (state: GameState): GameState => ({
      ...state,
      modifierState: {
        ...state.modifierState,
        [S.sus]: Object.fromEntries(Object.entries(state.modifierState[S.sus] as object).map(([k, d]) => [k, { ...d, shownAs: 'knight' }])),
      },
    });
    const swapped = activateDraftModifiers(withKnight(base), [{ id: S.knightRider, sourceColor: 'white', sourceSeat: 'B' }]);
    const shown = Object.fromEntries(getSusPieces(swapped, 'white').map(d => [byId(swapped, d.pieceId).seat, d.shownAs]));
    expect(shown).toEqual({ A: 'knight', B: 'nightrider' });
  });

  it('the move log shows a friend\'s disguised move with the fake letter to the bot only', () => {
    let state = start([S.sus], []);
    // Put A's disguise on the b1 knight, shown as a bishop, so the move is known.
    const knight = state.pieces.get('b1')!;
    state = { ...state, modifierState: { ...state.modifierState, [S.sus]: { A: { pieceId: knight.id, shownAs: 'bishop' } } } };
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    const record = state.moveHistory[state.moveHistory.length - 1];
    expect(getShownNotation(state, record, 'white')).toBe(record.notation);
    expect(getShownNotation(state, record, 'black')).toBe('Bc3');
    expect(record.notation).not.toBe('Bc3');
  });
});

describe('2v1 disguises: Masquerade', () => {
  it('counts cycles, not full moves: masks stay on through cycle 6 and come off in cycle 7', () => {
    const state = start([S.masquerade], []);
    const at = (cycle: number): GameState => ({ ...state, seats: { ...state.seats!, cycle }, flags: { ...state.flags, fullMoveNumber: cycle * 2 } });
    expect(isMasqueradeOn(at(6))).toBe(true);
    expect(isMasqueradeOn(at(7))).toBe(false);
  });

  it('the bot sees friends\' pieces as masks but keeps their real HP; friends see each other truly', () => {
    const state = start([S.masquerade], []);
    const bQueen = [...state.pieces.values()].find(p => p.seat === 'B' && p.type === 'queen')!;
    expect(redactForViewer(state, 'black').pieces.get(bQueen.square)!.type).toBe('pawn');
    expect(redactForViewer(state, 'white').pieces.get(bQueen.square)!.type).toBe('queen');
    expectBotViewKeepsHP(state);
  });
});

describe('2v1 disguises: Shell Game', () => {
  it('both friends get their own three cups from their own army; the bot sees six cups', () => {
    const state = start([S.shellGame], [S.shellGame]);
    const cups = getOwnCups(state, 'white');
    expect(cups).toHaveLength(6);
    const seats = cups.map(sq => state.pieces.get(sq)!.seat);
    expect(seats.filter(s => s === 'A')).toHaveLength(3);
    expect(seats.filter(s => s === 'B')).toHaveLength(3);
    for (const sq of cups) expect(isCup(state, state.pieces.get(sq)!, 'black')).toBe(true);
    expectBotViewKeepsHP(state);
  });

  it('a cup lifted on B\'s move leaves A\'s cups in place', () => {
    let state = start([S.shellGame], [S.shellGame]);
    // B's Queen on i1 is always a cup. Open h2 for her, then move her out.
    expect(isCup(state, state.pieces.get('i1')!, 'black')).toBe(true);
    for (const [from, to, color] of [
      ['a2', 'a3', 'white'], ['a7', 'a6', 'black'], ['h2', 'h3', 'white'], ['a6', 'a5', 'black'],
      ['b2', 'b3', 'white'], ['b7', 'b6', 'black'],
    ] as const) state = chessEngine.applyMove(state, move(from, to, color));
    expect(seatToMove(state)).toBe('B');
    state = chessEngine.applyMove(state, move('i1', 'h2', 'white'));
    const cups = getOwnCups(state, 'white').map(sq => state.pieces.get(sq)!.seat);
    expect(cups.filter(s => s === 'A')).toHaveLength(3);
    expect(cups.filter(s => s === 'B')).toHaveLength(2);
  });
});

describe('2v1 disguises: hidden pieces', () => {
  it('Invisibility Cloak: each friend cloaks one of their own pieces for 10 cycles (40 moves)', () => {
    const state = start([S.invisibilityCloak], [S.invisibilityCloak]);
    const hidden = [...getHiddenPieceIds(state, 'black')];
    expect(hidden).toHaveLength(2);
    expect(hidden.map(id => byId(state, id).seat).sort()).toEqual(['A', 'B']);
    const cloaks = Object.values(state.modifierState[S.invisibilityCloak] as Record<string, { untilRound: number }>);
    for (const cloak of cloaks) expect(cloak.untilRound).toBe(11);
    const view = redactForViewer(state, 'black');
    for (const id of hidden) expect([...view.pieces.values()].some(p => p.square === byId(state, id).square)).toBe(false);
    expectBotViewKeepsHP(state);
  });

  it('Invisibility Cloak: lasts 10 cycles even when a friend is out (2 turns a cycle)', () => {
    let state = start([S.invisibilityCloak], []);
    const [id] = [...getHiddenPieceIds(state, 'black')];
    // B is out: the order is A, Bot, A, Bot.
    state = { ...state, seats: { ...state.seats!, out: ['B'] } };
    const at = (cycle: number) => chessEngine.passTurn({ ...state, seats: { ...state.seats!, cycle } });
    expect(getHiddenPieceIds(at(10), 'black').has(id)).toBe(true);
    expect(getHiddenPieceIds(at(11), 'black').has(id)).toBe(false);
  });

  it('Camouflage version 2: each friend who drafted it has their own one hidden piece', () => {
    let state = start([S.camouflage], [S.camouflage]);
    const aKnight = [...state.pieces.values()].find(p => p.seat === 'A' && p.type === 'knight')!;
    const bKnight = [...state.pieces.values()].find(p => p.seat === 'B' && p.type === 'knight')!;
    const table = state.modifierState[S.camouflage] as Record<string, { square: string; count: number; hidden?: boolean }>;
    state = { ...state, modifierState: { ...state.modifierState, [S.camouflage]: {
      ...table,
      [aKnight.id]: { square: aKnight.square, count: 7, hidden: true },
      [bKnight.id]: { square: bKnight.square, count: 7 },
    } } };
    expect([...getHiddenPieceIds(state, 'black')]).toEqual([aKnight.id]);
    // A's move does not count B's pieces, so B's knight still waits.
    state = chessEngine.applyMove(state, move('a2', 'a3', 'white'));
    expect([...getHiddenPieceIds(state, 'black')]).toEqual([aKnight.id]);
    state = chessEngine.applyMove(state, move('a7', 'a6', 'black'));
    // B's move: A's hidden knight does not use up B's slot.
    state = chessEngine.applyMove(state, move('l2', 'l3', 'white'));
    expect([...getHiddenPieceIds(state, 'black')].sort()).toEqual([aKnight.id, bKnight.id].sort());
  });

  it('Camouflage: A\'s pieces count only A\'s own moves; B\'s pieces are not covered', () => {
    let state = start([S.camouflage], []);
    const aKnight = [...state.pieces.values()].find(p => p.seat === 'A' && p.type === 'knight')!;
    const bKnight = [...state.pieces.values()].find(p => p.seat === 'B' && p.type === 'knight')!;
    expect(getCamouflageCountdown(state, bKnight.id)).toBeNull();
    const before = getCamouflageCountdown(state, aKnight.id)!;
    state = chessEngine.applyMove(state, move('a2', 'a3', 'white'));
    expect(getCamouflageCountdown(state, aKnight.id)).toBe(before - 1);
    state = chessEngine.applyMove(state, move('a7', 'a6', 'black'));
    state = chessEngine.applyMove(state, move('l2', 'l3', 'white'));
    expect(getCamouflageCountdown(state, aKnight.id)).toBe(before - 1);
  });

  it('Ghosts: each friend\'s ghosts stand on their own half of rank 3, belong to them, and count 0 HP', () => {
    const plain = start([], []);
    const state = start([S.ghosts], [S.ghosts]);
    const ghosts = [...state.pieces.values()].filter(p => p.isGhost);
    expect(ghosts).toHaveLength(4);
    for (const g of ghosts) {
      expect(g.square[1]).toBe('3');
      expect(g.seat).toBe('abcdef'.includes(g.square[0]) ? 'A' : 'B');
    }
    for (const seat of ['A', 'B'] as Seat[]) expect(seatHP(state, seat)).toBe(seatHP(plain, seat));
    expectBotViewKeepsHP(state);
  });

  it('Poker Face: the bot reads only squares for A\'s moves, the full move for B\'s', () => {
    let state = start([S.pokerFace], []);
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    const aRecord = state.moveHistory[state.moveHistory.length - 1];
    expect(getShownNotation(state, aRecord, 'black')).toBe('c3');
    state = chessEngine.applyMove(state, move('a7', 'a6', 'black'));
    state = chessEngine.applyMove(state, move('k1', 'j3', 'white'));
    const bRecord = state.moveHistory[state.moveHistory.length - 1];
    expect(getShownNotation(state, bRecord, 'black')).toBe(bRecord.notation);
  });
});

describe('2v1 disguises: a friend who goes out', () => {
  it('keeps their hidden and disguised pieces hidden while frozen', () => {
    const state = start([S.invisibilityCloak, S.sus], []);
    const out: GameState = { ...state, seats: { ...state.seats!, out: ['A'], index: 2 } };
    const cloaked = [...getHiddenPieceIds(state, 'black')];
    expect(cloaked).toHaveLength(1);
    expect([...getHiddenPieceIds(out, 'black')]).toEqual(cloaked);
    const [d] = getSusPieces(out, 'white');
    expect(getShownType(out, byId(out, d.pieceId), 'black')).toBe(d.shownAs);
  });

  it('Camouflage: a blended piece stays hidden while its friend is out', () => {
    const state = start([S.camouflage], []);
    const knight = [...state.pieces.values()].find(p => p.seat === 'A' && p.type === 'knight')!;
    const blended: GameState = { ...state, modifierState: { ...state.modifierState, [S.camouflage]: { [knight.id]: { square: knight.square, count: 6, hidden: true } } } };
    expect(getHiddenPieceIds(blended, 'black').has(knight.id)).toBe(true);
    const out: GameState = { ...blended, seats: { ...blended.seats!, out: ['A'], index: 2 } };
    expect(getHiddenPieceIds(out, 'black').has(knight.id)).toBe(true);
  });
});
