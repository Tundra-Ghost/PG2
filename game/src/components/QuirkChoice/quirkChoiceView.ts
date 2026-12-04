import type { GameState, QuirkChoiceOption } from '@pigeon-chess/game-core';
import { getQuirk } from '@pigeon-chess/game-core';

/** One line of the pick list: the piece and its square. */
export interface QuirkChoiceRow {
  value: string;
  label: string;
}

const pieceName = (type: string) => type.charAt(0).toUpperCase() + type.slice(1);

/** The pick list for a start choice, read from the start board. Sorted by square, so it never hints at the seeded pick. */
export function quirkChoiceRows(state: GameState, options: readonly QuirkChoiceOption[]): QuirkChoiceRow[] {
  const pieces = new Map([...state.pieces.values()].map(p => [p.id, p]));
  return options
    .map(option => {
      const piece = pieces.get(option.pieceId);
      return { value: option.value, label: piece ? `${pieceName(piece.type)} on ${option.value}` : option.value };
    })
    .sort((a, b) => a.value.localeCompare(b.value));
}

/** The words on the pick step for a Quirk. */
export function quirkChoiceText(quirkId: string): { title: string; prompt: string; label: string } {
  const quirk = getQuirk(quirkId);
  const rounds = quirk?.values.rounds;
  return {
    title: quirk?.name ?? 'Quirk',
    prompt: `Pick the piece that wears the cloak.${rounds ? ` It stays hidden for ${rounds} rounds.` : ''} Your opponent sees the Quirk, never the piece.`,
    label: 'Piece to cloak',
  };
}
