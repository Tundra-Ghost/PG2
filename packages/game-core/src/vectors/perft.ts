import { chessEngine } from '../engine/ChessEngine';
import { buildMove, getValidPromotionTypes } from '../engine/gameLoop';
import type { Color, GameState, Piece, PieceType, Square } from '../engine/types';

/**
 * Perft for the vectors: count every legal piece-move sequence to a depth.
 * Moves are `getLegalMoves` for each piece of the side to move, in `pieces`
 * order, and a promotion counts once per type `getValidPromotionTypes`
 * allows. Abilities, passes and drops are not counted.
 */
export function perft(state: GameState, depth: number): number {
  if (depth === 0 || state.status !== 'active') return depth === 0 ? 1 : 0;
  let nodes = 0;
  for (const piece of [...state.pieces.values()]) {
    if (piece.color !== state.turn) continue;
    for (const to of chessEngine.getLegalMoves(state, piece.square)) {
      const promoting = chessEngine.isPromotionMove(state, piece.square, to);
      const types: Array<PieceType | undefined> = promoting ? getValidPromotionTypes(state, piece.square, to) : [undefined];
      for (const promotion of types) {
        if (depth === 1) {
          nodes++;
          continue;
        }
        const move = { ...buildMove(state, piece.square, to), ...(promotion ? { promotion } : {}) };
        nodes += perft(chessEngine.applyMove(state, move), depth - 1);
      }
    }
  }
  return nodes;
}

const LETTERS: Record<string, PieceType> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

/** A plain 8x8 position from FEN (board, side, castling, en passant). Piece ids are `<color>-<type>-<square>`. */
export function fromFen(fen: string): GameState {
  const [board, side, castling, ep] = fen.split(' ');
  const pieces: Piece[] = [];
  board.split('/').forEach((rank, r) => {
    let f = 0;
    for (const ch of rank) {
      if (/\d/.test(ch)) {
        f += Number(ch);
        continue;
      }
      const square = `${'abcdefgh'[f]}${8 - r}` as Square;
      const color: Color = ch === ch.toUpperCase() ? 'white' : 'black';
      const type = LETTERS[ch.toLowerCase()];
      pieces.push({ id: `${color}-${type}-${square}`, type, color, square, cooldowns: {} });
      f++;
    }
  });
  const state = chessEngine.getInitialState();
  state.id = 'fen';
  state.pieces = new Map(pieces.map(piece => [piece.square, piece]));
  state.prngSeed = 1;
  state.prngState = 1;
  state.turn = side === 'b' ? 'black' : 'white';
  state.flags.castlingRights = {
    white: { kingSide: castling.includes('K'), queenSide: castling.includes('Q') },
    black: { kingSide: castling.includes('k'), queenSide: castling.includes('q') },
  };
  state.flags.enPassantSquare = ep && ep !== '-' ? (ep as Square) : null;
  state.positionHistory = {};
  return state;
}

/** The published perft positions (chessprogramming.org/Perft_Results), with counts per depth. */
export const STANDARD_PERFT: Array<[string, string, number[]]> = [
  ['start position', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -', [20, 400, 8902]],
  ['Kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', [48, 2039, 97862]],
  ['position 3', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -', [14, 191, 2812]],
  ['position 4', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -', [6, 264, 9467]],
  ['position 5', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -', [44, 1486, 62379]],
];
