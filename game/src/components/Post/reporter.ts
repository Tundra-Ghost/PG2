import type { GameState } from '@pigeon-chess/game-core';

export const stories = [
  'bird',
  'orange',
  'spike',
  'cloud',
  'quartet',
  'violin',
  'passing',
  'long',
  'opposite',
  'apprentice',
  'scrum',
  'choice',
  'fool',
  'scholar',
  'strike',
  'echo',
  'impasse',
  'promotionMate',
] as const;
export type Story = (typeof stories)[number];

function ordinary(game: GameState) {
  // Only the local, plain table calls the reporter. Keep the boundary here
  // as well so an accidental future mount cannot betray a redacted move.
  return (
    !game.seats &&
    !game.activeModifiers.length &&
    !game.napkins &&
    !game.boons &&
    !game.relics?.white?.length &&
    !game.relics?.black?.length &&
    (!game.board || (game.board.files === 8 && game.board.ranks === 8)) &&
    game.status !== 'draft' &&
    game.moveHistory.every((r) => !r.hidden && !r.move.ability && !r.pieceMoved.isGhost)
  );
}

/** Reconstruct from settled records, including when the opponent replied
 * before an animation finished. Never ask the engine to evaluate a position. */
export function report(game: GameState): Story[] {
  const moves = game.moveHistory;
  if (!moves.length || !ordinary(game)) return [];
  const found = new Set<Story>();
  const opening = moves.slice(0, 6).map(({ move }) => move.from + move.to);
  const line = opening.join(' ');
  if (opening[0] === 'f2f4') found.add('bird');
  if (opening[0] === 'b2b4') found.add('orange');
  if (opening[0] === 'g2g4') found.add('spike');
  if (line.startsWith('e2e4 e7e5 e1e2')) found.add('cloud');
  if (line.startsWith('e2e4 e7e5 b1c3')) found.add('violin');
  // A transposition of the four horses counts in either order.
  if (line.startsWith('e2e4 e7e5') && ['b1c3', 'g1f3', 'b8c6', 'g8f6'].every((m) => opening.includes(m)))
    found.add('quartet');

  let castle: 'kingside' | 'queenside' | undefined;
  let square: string | undefined;
  let captures = 0;
  for (const { move, pieceMoved, pieceCaptured } of moves) {
    if (move.isEnPassant) found.add('passing');
    if (move.isCastle === 'queenside') found.add('long');
    if (move.isCastle) {
      if (castle && castle !== move.isCastle) found.add('opposite');
      castle = move.isCastle;
    }
    if (pieceMoved.type === 'pawn' && pieceCaptured?.type === 'queen') found.add('apprentice');
    captures = pieceCaptured ? (move.to === square ? captures + 1 : 1) : 0;
    square = move.to;
    if (captures === 3) found.add('scrum');
    if (move.promotion && move.promotion !== 'queen') found.add('choice');
  }
  const last = moves[moves.length - 1];
  if (game.status === 'checkmate') {
    if (moves.length === 4 && last.pieceMoved.type === 'queen' && last.move.to === 'h4') found.add('fool');
    if (
      moves.length === 7 &&
      last.pieceMoved.type === 'queen' &&
      last.move.to === 'f7' &&
      last.pieceCaptured?.type === 'pawn' &&
      game.pieces.get('c4')?.type === 'bishop' &&
      game.pieces.get('c4')?.color === 'white'
    )
      found.add('scholar');
    if (last.move.promotion) found.add('promotionMate');
    else if (last.pieceMoved.type === 'pawn') found.add('strike');
  }
  if (game.status === 'draw') {
    if (game.drawReason === 'threefold') found.add('echo');
    if (game.drawReason === 'stalemate') found.add('impasse');
  }
  return [...found];
}
