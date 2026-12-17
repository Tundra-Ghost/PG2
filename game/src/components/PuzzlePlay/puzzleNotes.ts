import {
  chessEngine,
  getVisibleSquares,
  isPieceHidden,
  type GameState,
  type Puzzle,
  type Square,
} from '@pigeon-chess/game-core';

// These are clues for the original positions. Edited copies can have different solutions.
export function starterHint(id: string | null, start: GameState, state: GameState): string | undefined {
  switch (id) {
    case 'starter-back-rank':
      return 'The three black pawns trap their own king. Which rank can your rook attack in a single move?';
    case 'starter-royal-fork': {
      const target = start.pieces.get('c8');
      if (state.pieces.get('c8')?.id !== target?.id) {
        return 'The queen slipped away. Try again with a knight check that attacks both the king and the queen.';
      }
      if (state.pieces.get('e7')?.type === 'knight') {
        return 'Once the king moves, take the queen with the same knight.';
      }
      return 'A knight can attack two pieces at once. Give check so the king must move first.';
    }
    case 'starter-hot-floor':
      return 'Only kings survive lava. The black rook can sweep across the first rank. Give your king an escape square.';
    case 'starter-small-world':
      return 'Rank 7 is the edge here. Your king guards the escape squares on rank 6. Send the rook across the top.';
  }
}

// The engine follows the piece by ID, even after a trade or a promotion.
export function liveGoal(puzzle: Puzzle, start: GameState, state: GameState): string {
  const { goal, toMove } = puzzle;
  const side = toMove === 'white' ? 'White' : 'Black';
  switch (goal.type) {
    case 'checkmate':
      return `${side} · Checkmate in ${goal.moves}.`;
    case 'survive':
      return `${side} · Survive ${goal.rounds} round${goal.rounds === 1 ? '' : 's'}.`;
    case 'capture': {
      const id = start.pieces.get(goal.target)?.id;
      const target = [...state.pieces.values()].find(p => p.id === id);
      if (
        !target ||
        isPieceHidden(state, target, toMove) ||
        getVisibleSquares(state, toMove)?.has(target.square) === false
      ) {
        return `${side} · Capture the piece that started on ${goal.target}.`;
      }
      return `${side} · Capture the ${target.type} on ${target.square}.`;
    }
  }
}

export function checkAdvice(puzzle: Puzzle, state: GameState): string | undefined {
  if (state.status !== 'active' || state.turn !== puzzle.toMove || !chessEngine.isInCheck(state, state.turn))
    return;
  const escapes: Array<{ from: Square; to: Square }> = [];
  for (const [from, piece] of state.pieces) {
    if (piece.color !== state.turn) continue;
    const options = chessEngine.getLegalMoves(state, from);
    for (const to of options) escapes.push({ from, to });
  }
  // Extra abilities can also answer a check. Only describe ordinary board moves here.
  if (escapes.length === 1) {
    const [{ from, to }] = escapes;
    return `Check! Move your ${state.pieces.get(from)!.type} from ${from} to ${to}.`;
  }
  if (escapes.length <= 3 && escapes.length > 0) {
    return `Check! Try ${escapes.map(m => m.from + ' → ' + m.to).join(' or ')}.`;
  }
  return 'Check! Move the king, block the attack or take the attacker.';
}

export function failureReason(state: GameState, message: string): string {
  if (state.status === 'checkmate') {
    const last = state.moveHistory[state.moveHistory.length - 1];
    const square = last?.move.to;
    const winner = state.pieces.get(square);
    if (
      winner &&
      winner.color !== state.turn &&
      !isPieceHidden(state, winner, state.turn) &&
      getVisibleSquares(state, state.turn)?.has(square) !== false
    ) {
      return `Checkmate after the ${winner.type} moved to ${square}. Your king has no escape.`;
    }
    return 'Checkmate. Your king has no escape.';
  }
  if (state.status === 'draw') {
    if (state.drawReason === 'stalemate')
      return 'Stalemate. The side to move has no legal move and is safe from check.';
    if (state.drawReason === 'insufficient') return 'Draw. Too few pieces remain to give checkmate.';
  }
  return message;
}

export function recentLava(state: GameState): string | undefined {
  // The defender replies quickly. Keep the last round's actual burn visible through that reply.
  const recent = state.eventHistory.filter(
    event =>
      event.modifierId === 'MOD-A002' && event.title === 'Lava' && event.ply > state.moveHistory.length - 2,
  );
  if (!recent.length) return;
  return recent.map(({ message }) => message[0].toUpperCase() + message.slice(1)).join(' ');
}

/** A deliberate second reveal. These moves are only for the exact starting
 * positions. Lava has several viable lines and a changing reply. */
export function openingMove(id: string | null) {
  switch (id) {
    case 'starter-back-rank':
      return 'Move the rook from a1 to a8.';
    case 'starter-royal-fork':
      return 'Jump the knight from d5 to e7 with check.';
    case 'starter-small-world':
      return 'Move the rook from g2 to g7.';
  }
}

export function debrief(id: string | null, state: GameState) {
  switch (id) {
    case 'starter-back-rank':
      return 'The rook controls the eighth rank. Black’s own pawns seal the three exits below it.';
    case 'starter-small-world':
      return 'The closed rim acts as the board edge. Your king covers b6 and c6 while the rook guards rank 7.';
    case 'starter-royal-fork':
      return state.moveHistory[0]?.move.to === 'e7'
        ? 'From e7 the knight attacked king and queen together. Answering check cost Black the queen.'
        : 'The objective follows the original queen, even if she changes squares.';
    case 'starter-hot-floor':
      return 'Each round counts after Black replies. A win or draw also gets your king through safely.';
  }
}

/** The regular match log is not present on this table. Give the player a
 * chance to read the reply without exposing cards that hide moves or pieces. */
export function defenderLine(id: string | null, state: GameState) {
  const last = state.moveHistory[state.moveHistory.length - 1];
  if (!id || !last || last.hidden || last.move.playerColor !== 'black' || last.move.ability) return;
  return 'Black moved the ' + last.pieceMoved.type + ' from ' + last.move.from + ' to ' + last.move.to + '.';
}
