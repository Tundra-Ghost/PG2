import type { Color, GameState, PieceType, QuirkChoiceOption } from '@pigeon-chess/game-core';
import { getQuirk, MODIFIER_IDS } from '@pigeon-chess/game-core';

/** One line of the pick list: the piece and its square. */
export interface QuirkChoiceRow {
  value: string;
  label: string;
  piece?: { type: PieceType; color: Color };
}

const pieceName = (type: string) => type.charAt(0).toUpperCase() + type.slice(1);

/** The pick list for a start choice, read from the start board. Sorted by square, so it never hints at the seeded pick. */
export function quirkChoiceRows(state: GameState, options: readonly QuirkChoiceOption[]): QuirkChoiceRow[] {
  const pieces = new Map([...state.pieces.values()].map(p => [p.id, p]));
  return options
    .map(option => {
      const piece = pieces.get(option.pieceId);
      return {
        value: option.value,
        label: piece ? `${pieceName(piece.type)} on ${option.value}` : option.value,
        piece: piece && { type: piece.type, color: piece.color },
      };
    })
    .sort((a, b) => a.value.localeCompare(b.value));
}

/** The words on the pick step for a Quirk. */
export function quirkChoiceText(quirkId: string, state?: GameState, color?: Color): { title: string; prompt: string; label: string } {
  const quirk = getQuirk(quirkId);
  // The cloak's real length on this start: the Quirk's rounds, plus a Long Cloak Trinket.
  const cloak = state && color ? (state.modifierState[MODIFIER_IDS.invisibilityCloak] as Record<string, { until?: number }> | undefined)?.[color] : undefined;
  const rounds = cloak?.until !== undefined ? Math.round((cloak.until - state!.turnNumber) / 2) : quirk?.values.rounds;
  return {
    title: quirk?.name ?? 'Quirk',
    prompt: `Pick the piece that wears the cloak.${rounds ? ` It stays hidden for ${rounds} rounds.` : ''} Your opponent is never told which piece you picked.`,
    label: 'Piece to cloak',
  };
}
