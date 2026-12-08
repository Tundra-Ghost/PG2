import type { Piece } from './types';

/**
 * Piece values in centipawns, for cards and Story house rules that judge
 * material. These change what happens in a game, so a change here needs a
 * card rules version (rulesVersions.ts). Bots use `botPieceValue`.
 */
export const PIECE_VALUE: Record<string, number> = {
  king: 0, queen: 900, chancellor: 800, archbishop: 650, royal_guard: 250, elephant: 200, camel: 270, nightrider: 450, egg: 150, cannon: 450, grasshopper: 250, bodyguard: 300, rook: 500, bishop: 320, knight: 310, pigeon: 300, pawn: 100,
};

/** The Amazon (MOD-E009) is a queen and a knight in one. */
const AMAZON_BONUS = 300;

export function pieceValue(piece: Piece): number {
  return (PIECE_VALUE[piece.type] ?? 0) + (piece.isAmazon && piece.type === 'queen' ? AMAZON_BONUS : 0);
}

/**
 * Where the bots value a piece differently from the rules table. Bot moves are
 * recorded, never worked out again on replay, so these can change freely.
 * The Grasshopper moves like a rook under Hopscotch rules v2.
 */
export const BOT_VALUE_OVERRIDES: Record<string, number> = { grasshopper: 550 };

/** A piece's value for the bots' search and evaluation. */
export function botPieceValue(piece: Piece): number {
  const override = BOT_VALUE_OVERRIDES[piece.type];
  return override === undefined ? pieceValue(piece) : override;
}
