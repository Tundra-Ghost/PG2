import { describe, expect, it } from 'vitest';
import './index';
import { chessEngine } from '../engine/ChessEngine';
import { getAbilityOptions, getBoardWideAbilities, quirkConfirmText } from '../engine/abilities';
import { withRelics } from '../engine/relics';
import { getHiddenPieceIds } from '../engine/visibility';
import type { Color, GameState, Piece, Square } from '../engine/types';
import { MODIFIER_IDS } from './ids';
import { minesweeperDef } from './definitions/minesweeper';
import { invisibilityCloakDef } from './definitions/invisibility-cloak';
import { getPigeonHops, hopEvery } from './definitions/hatoful-gambit';
import { makeEmptyState, makePiece, move } from './testHelpers';

/** In-match Quirk choices (docs/design/modifier-upgrades.md 6.3). */

function drafted(pieces: Piece[], id: string, relics: string[], owner: Color = 'white'): GameState {
  return chessEngine.activateDraftModifiers(withRelics(makeEmptyState(pieces), { [owner]: relics }), [{ id, sourceColor: owner }]);
}

const MINES = MODIFIER_IDS.minesweeper;
const CLOAK = MODIFIER_IDS.invisibilityCloak;
const HATOFUL = MODIFIER_IDS.hatofulGambit;

describe('Flag It (Minesweeper)', () => {
  const pieces = () => [makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8'), makePiece('rook', 'black', 'h7')];
  const withMines = (state: GameState, mines: Square[]) => {
    state.modifierState = { ...state.modifierState, [MINES]: { mines, clues: [{ square: 'd3', count: 1, pieceId: 'x' }] } };
    return state;
  };
  const mines = (state: GameState): Square[] => ((state.modifierState[MINES] as { mines?: Square[] }).mines ?? []);

  it('only the side that brought it gets the board-wide button', () => {
    const state = drafted(pieces(), MINES, ['quirk:mines_flag_it']);
    expect(getBoardWideAbilities(state, 'white')).toEqual([{ modifierId: MINES, from: 'a1' }]);
    expect(getBoardWideAbilities(state, 'black')).toEqual([]);
    expect(getBoardWideAbilities(drafted(pieces(), MINES, []), 'white')).toEqual([]);
  });

  it('flags a mine: the mine goes, clues update, both see it in the feed, and it uses the move', () => {
    const state = withMines(drafted(pieces(), MINES, ['quirk:mines_flag_it']), ['d4', 'f5']);
    const flag = move('a1', 'd4', 'white', { ability: MINES });
    expect(quirkConfirmText(state, flag)).toBe('Flag d4? It uses your move.');
    expect(chessEngine.validateMove(state, flag).valid).toBe(true);
    const next = chessEngine.applyMove(state, flag);
    expect(mines(next)).toEqual(['f5']);
    expect(next.turn).toBe('black');
    expect(next.moveHistory.slice(-1)[0]?.notation).toBe('Flag d4');
    expect(next.pieces.get('a1')?.type).toBe('king');
    const event = next.eventHistory.slice(-1)[0]!;
    expect(event.title).toBe('Flag It');
    expect(event.message).toContain('A mine was there');
    // The clue on d3 touched only d4: it now reads 0.
    const clues = minesweeperDef.redactState!(next, 'black') as { clues: { square: Square; count: number }[]; flagged: Color[] };
    expect(clues.clues.find(c => c.square === 'd3')?.count).toBe(0);
    expect(clues.flagged).toEqual(['white']);
    expect(clues).not.toHaveProperty('mines');
  });

  it('once a match: a second flag is refused', () => {
    const state = withMines(drafted(pieces(), MINES, ['quirk:mines_flag_it']), ['d4']);
    const once = chessEngine.applyMove(state, move('a1', 'c5', 'white', { ability: MINES }));
    expect(once.eventHistory.slice(-1)[0]?.message).toContain('No mine there');
    const back = chessEngine.applyMove(once, move('h7', 'g7', 'black'));
    expect(chessEngine.validateMove(back, move('a1', 'd4', 'white', { ability: MINES })).valid).toBe(false);
    expect(getAbilityOptions(back, 'a1').find(o => o.modifierId === MINES)?.status).toBe('used');
  });

  it('only ranks 3 to 6, never a square with a piece the flagger can see, and never for the other side', () => {
    const state = withMines(drafted([...pieces(), makePiece('knight', 'black', 'e5')], MINES, ['quirk:mines_flag_it']), ['d4']);
    expect(chessEngine.validateMove(state, move('a1', 'd2', 'white', { ability: MINES })).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('a1', 'e5', 'white', { ability: MINES })).valid).toBe(false);
    const blackTurn = { ...state, turn: 'black' as Color };
    expect(chessEngine.validateMove(blackTurn, move('h8', 'd4', 'black', { ability: MINES })).valid).toBe(false);
  });
});

describe("Tailor's Choice (Invisibility Cloak)", () => {
  const pieces = () => [
    makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'),
    makePiece('bishop', 'white', 'c1'), makePiece('knight', 'white', 'b1'), makePiece('rook', 'white', 'h1'),
    makePiece('rook', 'black', 'a8'),
  ];
  const cloakOf = (state: GameState) => (state.modifierState[CLOAK] as Record<string, { pieceId: string; until: number }>).white;

  it('before the first move, the owner moves the cloak to another piece; it does not use the move', () => {
    const state = drafted(pieces(), CLOAK, ['quirk:cloak_tailors_choice']);
    expect(cloakOf(state).until).toBe(state.turnNumber + 16);
    const target = ['c1', 'b1', 'h1'].find(sq => state.pieces.get(sq as Square)!.id !== cloakOf(state).pieceId) as Square;
    const pick = move(target, target, 'white', { ability: CLOAK });
    expect(chessEngine.validateMove(state, pick).valid).toBe(true);
    const next = chessEngine.applyMove(state, pick);
    expect(cloakOf(next).pieceId).toBe(state.pieces.get(target)!.id);
    expect(getHiddenPieceIds(next, 'black')).toEqual(new Set([state.pieces.get(target)!.id]));
    expect(next.turn).toBe('white');
    expect(next.moveHistory).toHaveLength(0);
    // Nothing in the feed names the piece, and the opponent's copy holds no cloak.
    expect(next.eventHistory.length).toBe(state.eventHistory.length);
    expect(invisibilityCloakDef.redactState!(next, 'black')).toBeUndefined();
  });

  it('after the first move, the choice is gone; without the Quirk there is none', () => {
    const state = drafted(pieces(), CLOAK, ['quirk:cloak_tailors_choice']);
    const moved = chessEngine.applyMove(chessEngine.applyMove(state, move('e1', 'f2', 'white')), move('a8', 'a7', 'black'));
    for (const sq of ['c1', 'b1', 'h1'] as Square[]) {
      expect(chessEngine.validateMove(moved, move(sq, sq, 'white', { ability: CLOAK })).valid).toBe(false);
    }
    const base = drafted(pieces(), CLOAK, []);
    expect(getAbilityOptions(base, 'c1').some(o => o.modifierId === CLOAK)).toBe(false);
  });
});

describe('Carrier Pigeon (Hatoful Gambit)', () => {
  const pieces = () => [
    makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8'),
    makePiece('pigeon', 'white', 'd4', 'pw'), makePiece('rook', 'white', 'c1'),
    makePiece('rook', 'black', 'f8'), makePiece('pawn', 'black', 'e6'),
  ];
  /** Pretends `plies` moves were played, with `turn` to move. */
  function atPly(state: GameState, plies: number, turn: Color): GameState {
    state.moveHistory = Array.from({ length: plies }, () => ({ move: move('a2', 'a3', 'white'), pieceMoved: makePiece('pawn', 'white', 'a2'), notation: 'a3' }));
    state.turn = turn;
    return state;
  }

  it('hops every 8 rounds; White chooses the square after the announcement, and the Pigeon lands there', () => {
    const state = atPly(drafted(pieces(), HATOFUL, ['quirk:hatoful_carrier']), 13, 'black');
    expect(hopEvery(state, 'white')).toBe(16);
    const announced = chessEngine.applyMove(state, move('f8', 'f7', 'black'));
    expect(getPigeonHops(announced).size).toBe(1);
    const options = getAbilityOptions(announced, 'd4').find(o => o.modifierId === HATOFUL)!;
    // Never a capture: e6 holds a black pawn.
    expect(options.targets).not.toContain('e6');
    const choice = options.targets[0];
    const chosen = chessEngine.applyMove(announced, move('d4', choice, 'white', { ability: HATOFUL }));
    expect(chosen.turn).toBe('white');
    expect([...getPigeonHops(chosen).keys()]).toEqual([choice]);
    expect(chosen.eventHistory.slice(-1)[0]?.title).toBe('Carrier Pigeon');
    const white = chessEngine.applyMove(chosen, move('c1', 'c2', 'white'));
    // Black's last move before the hop: White can no longer change it then.
    const hopped = chessEngine.applyMove(white, move('f7', 'f8', 'black'));
    expect(hopped.pieces.get(choice)?.id).toBe('pw');
  });

  it('as Black, the hop is announced a ply early so White still gets one move to see the choice', () => {
    const blackPieces = [
      makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8'),
      makePiece('pigeon', 'black', 'd5', 'pb'), makePiece('rook', 'white', 'c1'), makePiece('rook', 'black', 'f8'),
    ];
    const state = atPly(drafted(blackPieces, HATOFUL, ['quirk:hatoful_carrier'], 'black'), 12, 'white');
    const announced = chessEngine.applyMove(state, move('c1', 'c2', 'white'));
    expect(getPigeonHops(announced).size).toBe(1);
    const choice = getAbilityOptions(announced, 'd5').find(o => o.modifierId === HATOFUL)!.targets[0];
    const chosen = chessEngine.applyMove(announced, move('d5', choice, 'black', { ability: HATOFUL }));
    const b14 = chessEngine.applyMove(chosen, move('f8', 'f7', 'black'));
    expect([...getPigeonHops(b14).keys()]).toEqual([choice]);
    const w15 = chessEngine.applyMove(b14, move('c2', 'c1', 'white'));
    // Black's own move right before the hop: too late to choose again.
    expect(getAbilityOptions(w15, 'd5').find(o => o.modifierId === HATOFUL)?.targets ?? []).toEqual([]);
    const hopped = chessEngine.applyMove(w15, move('f7', 'f8', 'black'));
    expect(hopped.pieces.get(choice)?.id).toBe('pb');
  });

  it('without the Quirk, there is no choice', () => {
    const state = atPly(drafted(pieces(), HATOFUL, []), 7, 'black');
    const announced = chessEngine.applyMove(state, move('f8', 'f7', 'black'));
    expect(getPigeonHops(announced).size).toBe(1);
    expect(getAbilityOptions(announced, 'd4').some(o => o.modifierId === HATOFUL)).toBe(false);
  });
});
