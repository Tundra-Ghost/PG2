import type { Piece } from './types';

/** Piece values in centipawns, for the bot and for cards that judge material. */
export const PIECE_VALUE: Record<string, number> = {
  king: 0, queen: 900, chancellor: 800, archbishop: 650, royal_guard: 250, elephant: 200, camel: 270, nightrider: 450, egg: 150, cannon: 450, grasshopper: 250, bodyguard: 300, rook: 500, bishop: 320, knight: 310, pigeon: 300, pawn: 100,
};

/** The Amazon (MOD-E009) is a queen and a knight in one. */
const AMAZON_BONUS = 300;

export function pieceValue(piece: Piece): number {
  return (PIECE_VALUE[piece.type] ?? 0) + (piece.isAmazon && piece.type === 'queen' ? AMAZON_BONUS : 0);
}
