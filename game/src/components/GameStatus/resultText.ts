import { PAYOFF_NAME } from '../../streak/streakText';
import { getWinner, type GameState } from '@pigeon-chess/game-core';

type Side = 'white' | 'black';

/** Who the player is, so the result can say "You win" or "Chick wins" instead of a colour. */
export interface ResultSides {
  you?: Side;
  names?: Partial<Record<Side, string>>;
}

function sideName(side: Side, sides: ResultSides | undefined): string {
  if (sides?.you === side) return 'You';
  return sides?.names?.[side] ?? (side === 'white' ? 'White' : 'Black');
}

/**
 * The turn line, in sentence case like the 2v1 line ("Your move.", "Pidge to move."). Online games
 * name the player to move; others say the colour. Names keep the colour in brackets, and the dot
 * shows it too.
 */
export function turnText(turn: Side, turnNames?: Partial<Record<Side, string>>): string {
  const name = turnNames?.[turn];
  return name ? `${name} (${turn}) to move` : `${turn === 'white' ? 'White' : 'Black'} to move`;
}

const DRAW_LABELS: Record<string, string> = {
  stalemate:   'by stalemate',
  '50-move':   '50-move rule',
  threefold:   'threefold repetition',
  insufficient: 'insufficient material',
  agreement:   'by agreement',
  'timeout-insufficient': 'time ran out, but no mate was possible',
};

/**
 * Who won, as the result card tells it. An online game left until it expired is
 * abandoned: the side that stopped moving (the side to move) lost it.
 */
export function resultWinner(state: GameState): Side | 'draw' | null {
  if (state.status === 'abandoned') return state.turn === 'white' ? 'black' : 'white';
  return getWinner(state) as Side | 'draw' | null;
}

/** The result card's text for a finished game, or null while it is still going. */
export function getStatusMessage(
  state: GameState,
  sides?: ResultSides,
): { emoji: string; headline: string; sub: string } | null {
  const winner = resultWinner(state);
  if (winner && winner !== 'draw') {
    const resigned = state.resignedBy as Side | undefined;
    return {
      emoji: winner === 'white' ? '♔' : '♚',
      headline: sides?.you === winner ? 'You win' : `${sideName(winner, sides)} wins`,
      sub:
        state.streak?.calledBy
          ? `by ${PAYOFF_NAME}`
          : state.status === 'timeout'
          ? `${sideName((state.timedOut ?? (winner === 'white' ? 'black' : 'white')) as Side, sides)} ran out of time`
          : state.status === 'abandoned'
          ? `${sideName(state.turn as Side, sides)} left the game`
          : state.status === 'resigned'
            ? resigned
              ? `${sideName(resigned, sides)} resigned`
              : 'by resignation'
            : 'by checkmate',
    };
  }
  if (winner === 'draw') {
    const label = DRAW_LABELS[state.drawReason ?? 'stalemate'] ?? 'draw';
    return { emoji: '🕊️', headline: 'Draw', sub: label };
  }
  return null;
}
