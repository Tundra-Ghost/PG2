import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { chessEngine } from './ChessEngine';
import type { GameState, Piece } from './types';
import { makeEmptyState, makePiece, move } from '../modifiers/testHelpers';
import { isStuck, MATCH_BOONS } from './boons';
import { withBoons } from './boonRules';
import { canMovePieceTo } from './push';
import { teleport } from './teleport';
import { slidePieceSafely } from './conveyor';
import { slideAll } from '../modifiers/definitions/gravitational-anomaly';
import { getPulls } from '../modifiers/definitions/get-over-here';
import { getYeetShoves } from '../modifiers/definitions/yeet';
import { getSwapTargets } from '../modifiers/definitions/freaky-friday';
import { safeHops } from '../modifiers/definitions/hatoful-gambit';

const { stickyFeet } = MATCH_BOONS;

/** White has Sticky Feet on the rook that stands on `sq`. */
function sticky(pieces: Piece[], rookSquare = 'd4'): GameState {
  const state = withBoons(makeEmptyState(pieces), { white: [{ id: stickyFeet, target: 'a1' }] });
  return { ...state, boons: { white: { ...state.boons!.white!, pieces: { [stickyFeet]: `white-rook-${rookSquare}` } } } };
}

describe('P6 Sticky Feet', () => {
  const base = () => [makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'd4'), makePiece('king', 'black', 'h8')];

  it('finds a knight, bishop or rook target, never a pawn, Queen or King', () => {
    const start = chessEngine.getInitialState();
    for (const [target, ok] of [['a1', true], ['b1', true], ['c1', true], ['d1', false], ['e1', false], ['e2', false]] as const) {
      const state = withBoons(start, { white: [{ id: stickyFeet, target }] });
      expect(!!state.boons?.white?.pieces[stickyFeet]).toBe(ok);
    }
  });

  it('only marks its own piece', () => {
    const state = sticky([...base(), makePiece('rook', 'white', 'e4'), makePiece('rook', 'black', 'd5')]);
    expect(isStuck(state, state.pieces.get('d4')!)).toBe(true);
    expect(isStuck(state, state.pieces.get('e4')!)).toBe(false);
    expect(isStuck(state, state.pieces.get('d5')!)).toBe(false);
  });

  it('no push, pull or slide moves it', () => {
    const state = sticky(base());
    const rook = state.pieces.get('d4')!;
    expect(canMovePieceTo(state, rook, 'd5')).toBe(false);
    const next = { ...state, pieces: new Map(state.pieces) };
    expect(slidePieceSafely(next, 'd4', 'd5')).toBe(false);
    expect(next.pieces.get('d4')?.id).toBe(rook.id);
  });

  it('cannot be pulled by GET OVER HERE! or shoved by YEET', () => {
    const queen = makePiece('queen', 'black', 'd7');
    const pulled = sticky([...base(), queen]);
    expect(getPulls(pulled, queen).map(p => p.from)).not.toContain('d4');
    const plain = { ...pulled, boons: undefined };
    expect(getPulls(plain, queen).map(p => p.from)).toContain('d4');
    const enemyRook = makePiece('rook', 'black', 'd6');
    const shoved = sticky([...base(), enemyRook]);
    expect(getYeetShoves(shoved, enemyRook).map(s => s.from)).not.toContain('d4');
  });

  it('cannot teleport through a vent or a portal', () => {
    const state = sticky(base());
    expect(teleport(state, 'd4', 'e5', { capture: false })).toBeNull();
    expect(teleport({ ...state, boons: undefined }, 'd4', 'e5', { capture: false })).not.toBeNull();
  });

  it('is never a swap partner, but can start a swap itself', () => {
    const knight = makePiece('knight', 'white', 'd3');
    const state = sticky([...base(), knight]);
    expect(getSwapTargets(state, knight)).not.toContain('d4');
    expect(getSwapTargets(state, state.pieces.get('d4')!)).toContain('d3');
  });

  it('does not slide or fall with gravity, and blocks the pieces behind it', () => {
    const state = sticky([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'h4'), makePiece('knight', 'white', 'g4'), makePiece('king', 'black', 'a8')], 'h4');
    const { next, lost } = slideAll(state, 'east');
    expect(next.pieces.get('h4')?.type).toBe('rook');
    expect(next.pieces.get('g4')?.type).toBe('knight');
    expect(lost).toHaveLength(0);
  });

  it('a Pigeon with Sticky Feet never hops on its own', () => {
    const state = sticky([makePiece('king', 'white', 'a1'), makePiece('pigeon', 'white', 'd4'), makePiece('king', 'black', 'h8')]);
    const pigeon = { ...state.pieces.get('d4')! };
    const stuck = { ...state, boons: { white: { ...state.boons!.white!, pieces: { [stickyFeet]: pigeon.id } } } };
    expect(safeHops(stuck, pigeon, 'white')).toEqual([]);
    expect(safeHops({ ...stuck, boons: undefined }, pigeon, 'white').length).toBeGreaterThan(0);
  });

  it('its own moves still move it', () => {
    const state = sticky(base());
    const after = chessEngine.applyMove(state, move('d4', 'd7', 'white'));
    expect(after.pieces.get('d7')?.type).toBe('rook');
    expect(isStuck(after, after.pieces.get('d7')!)).toBe(true);
  });
});
