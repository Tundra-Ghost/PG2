import { v4 as uuidv4 } from 'uuid';
import type {
  Color,
  DraftModifierPick,
  GameState,
  Move,
  Piece,
  Square,
  ValidationResult,
} from './types';
import { getLegalMovesForPiece, isInCheck as isInCheckGen, isSquareAttacked } from './moveGenerator';
import { activateDraftModifiers as activateDraftModifiersGL, activateModifiers as activateModifiersGL, applyMove as applyMoveFull, applyMoveInternal, simulateMove, beginTurn as beginTurnGL, buildMove, canShooGerald as canShooGeraldGL, cloneState, bumpedPieces, getActiveDefinitions, hasAnyValidMove as hasAnyValidMoveGL, isCheckmate as isCheckmateGL, isPromotionMove, isStalemate as isStalemateGL, passTurn as passTurnGL, positionKey, runTurnReadyHooks, shooGerald as shooGeraldGL } from './gameLoop';
import { validateMove } from './moveValidator';
import { withoutHiddenPieces } from './visibility';
import { squareOf } from './board';
import { isSeatToMovePiece } from './seats';

export interface IChessEngine {
  getInitialState(): GameState;
  validateMove(state: GameState, move: Move): ValidationResult;
  applyMove(state: GameState, move: Move): GameState;
  getLegalMoves(state: GameState, square: Square): Square[];
  isInCheck(state: GameState, color: Color): boolean;
  isCheckmate(state: GameState, color: Color): boolean;
  isStalemate(state: GameState, color: Color): boolean;
  isPromotionMove(state: GameState, from: Square, to: Square): boolean;
  beginTurn(state: GameState): GameState;
  activateModifiers(state: GameState, ids: string[]): GameState;
  activateDraftModifiers(state: GameState, picks: DraftModifierPick[]): GameState;
  passTurn(state: GameState): GameState;
  hasAnyValidMove(state: GameState): boolean;
  canShooGerald(state: GameState): boolean;
  shooGerald(state: GameState): GameState;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

function sq(file: typeof FILES[number], rank: typeof RANKS[number]): Square {
  return `${file}${rank}` as Square;
}

function makePiece(
  type: Piece['type'],
  color: Color,
  square: Square,
): Piece {
  return { id: uuidv4(), type, color, square, cooldowns: {} };
}

function buildInitialPieces(): Map<Square, Piece> {
  const pieces = new Map<Square, Piece>();

  const backRank: Piece['type'][] = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];

  for (let i = 0; i < 8; i++) {
    const file = FILES[i];
    // White back rank
    pieces.set(sq(file, '1'), makePiece(backRank[i], 'white', sq(file, '1')));
    // White pawns
    pieces.set(sq(file, '2'), makePiece('pawn', 'white', sq(file, '2')));
    // Black pawns
    pieces.set(sq(file, '7'), makePiece('pawn', 'black', sq(file, '7')));
    // Black back rank
    pieces.set(sq(file, '8'), makePiece(backRank[i], 'black', sq(file, '8')));
  }

  return pieces;
}

class ChessEngineImpl implements IChessEngine {
  getInitialState(): GameState {
    const state: GameState = {
      id: uuidv4(),
      pieces: buildInitialPieces(),
      tiles: new Map(),
      turn: 'white',
      turnNumber: 1,
      activeModifiers: [],
      modifierState: {},
      moveHistory: [],
      eventHistory: [],
      status: 'active',
      positionHistory: {},
      prngSeed: Date.now() | 0,
      prngState: Date.now() | 0,
      flags: {
        enPassantSquare: null,
        castlingRights: {
          white: { kingSide: true, queenSide: true },
          black: { kingSide: true, queenSide: true },
        },
        halfMoveClock: 0,
        fullMoveNumber: 1,
      },
      madnessMeter: 0,
      tempoTokens: { white: 0, black: 0 },
      mercTokens: { white: 0, black: 0 },
    };
    // The start position counts toward threefold repetition.
    state.positionHistory = { [positionKey(state)]: 1 };
    return state;
  }

  /** Like the rules' validateMove, but a bump into a hidden piece is also a valid action (bumpedPieces). */
  validateMove(state: GameState, move: Move): ValidationResult {
    // Hidden pieces: a move must be legal on the board its player sees first,
    // so a hidden piece can never be found by trying moves.
    const view = withoutHiddenPieces(state, move.playerColor);
    if (view === state) return validateMove(state, move);
    const seen = validateMove(view, move);
    if (!seen.valid) return seen;
    const result = validateMove(state, move);
    if (result.valid || !bumpedPieces(state, move)) return result;
    return { valid: true, bump: true };
  }

  applyMove(state: GameState, move: Move): GameState {
    return applyMoveFull(state, move);
  }

  /**
   * Returns all truly legal destination squares for the piece on `square`.
   * Filters pseudo-legal moves by simulating each and ensuring the king is not in check.
   * Also verifies castling intermediate-square safety.
   */
  getLegalMoves(state: GameState, square: Square): Square[] {
    const piece = state.pieces.get(square);
    if (!piece) return [];
    // 2v1: on the team's turn, only the seat to move's pieces have moves.
    if (piece.color === state.turn && !isSeatToMovePiece(state, piece)) return [];
    // Hidden pieces: moves are offered on the board the player sees. A move
    // a hidden piece blocks is a bump (validateMove).
    const view = withoutHiddenPieces(state, piece.color);
    return this.legalMovesOn(view, square);
  }

  /**
   * For callers that run validateMove on every move anyway (the bots): the
   * same squares as getLegalMoves once validateMove has passed them, without
   * testing each one for self-check twice. With no pre-move hook in play,
   * validateMove makes the same self-check test on the same board; with one,
   * this is getLegalMoves itself.
   */
  getCandidateMoves(state: GameState, square: Square): Square[] {
    if (getActiveDefinitions(state).some(def => def.onPreMoveApply)) return this.getLegalMoves(state, square);
    const piece = state.pieces.get(square);
    if (!piece) return [];
    if (piece.color === state.turn && !isSeatToMovePiece(state, piece)) return [];
    const view = withoutHiddenPieces(state, piece.color);
    const seen = view.pieces.get(square);
    return seen ? getLegalMovesForPiece(view, seen) : [];
  }

  private legalMovesOn(state: GameState, square: Square): Square[] {
    const piece = state.pieces.get(square)!;

    const pseudoLegal = getLegalMovesForPiece(state, piece);
    const legal: Square[] = [];

    for (const to of pseudoLegal) {
      const move = buildMove(state, square, to);

      // Extra castling safety: not in check, not through check
      if (move.isCastle) {
        const opponent: Color = piece.color === 'white' ? 'black' : 'white';
        if (isInCheckGen(state, piece.color)) continue;
        const homeRank = piece.color === 'white' ? 0 : 7;
        const passFile = move.isCastle === 'kingside' ? 5 : 3;
        const passSq = squareOf(passFile, homeRank);
        if (isSquareAttacked(state, passSq, opponent)) continue;
      }

      const simulated = simulateMove(state, move);
      if (!isInCheckGen(simulated, piece.color)) {
        legal.push(to);
      }
    }

    return legal;
  }

  isInCheck(state: GameState, color: Color): boolean {
    return isInCheckGen(state, color);
  }

  isCheckmate(state: GameState, color: Color): boolean {
    return isCheckmateGL(state, color);
  }

  isStalemate(state: GameState, color: Color): boolean {
    return isStalemateGL(state, color);
  }

  isPromotionMove(state: GameState, from: Square, to: Square): boolean {
    return isPromotionMove(state, from, to);
  }

  beginTurn(state: GameState): GameState {
    return runTurnReadyHooks(beginTurnGL(state));
  }

  activateModifiers(state: GameState, ids: string[]): GameState {
    return activateModifiersGL(state, ids);
  }

  activateDraftModifiers(state: GameState, picks: DraftModifierPick[]): GameState {
    return activateDraftModifiersGL(state, picks);
  }

  passTurn(state: GameState): GameState {
    return passTurnGL(state);
  }

  hasAnyValidMove(state: GameState): boolean {
    return hasAnyValidMoveGL(state);
  }

  canShooGerald(state: GameState): boolean {
    return canShooGeraldGL(state);
  }

  shooGerald(state: GameState): GameState {
    return shooGeraldGL(state);
  }
}

export const chessEngine = new ChessEngineImpl();
