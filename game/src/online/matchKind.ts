import type { MatchKind } from '@pigeon-chess/game-core';

/** "You · White · 1216 ELO", or the plain text for a guest. */
export function withRating(text: string, elo: number | null | undefined): string {
  return typeof elo === 'number' ? `${text} · ${elo} ELO` : text;
}

/** How long a finished ranked game may wait for its rating before the card stops saying "updating". */
export const RATING_WAIT_MS = 10_000;

/**
 * The line under a finished online game: what it did to your rating.
 * `failed`: the server said saving the ratings failed. `stalled`: no answer after RATING_WAIT_MS.
 */
export function ratingResultText(
  kind: MatchKind | null,
  change: number | null,
  elo: number | null,
  status: { failed?: boolean; stalled?: boolean } = {},
): string | null {
  // An older server says nothing about the kind; say nothing either.
  if (kind === null) return null;
  if (kind === 'casual') return 'Casual game: ELO unchanged.';
  if (change === null) {
    if (status.failed) return 'Ranked game: ELO could not be saved yet. Check your profile later.';
    if (status.stalled) return 'Ranked game: ELO not confirmed yet. Check your profile later.';
    return 'Ranked game: updating ELO...';
  }
  const now = elo === null ? '' : ` Now ${elo}.`;
  if (change === 0) return `Ranked game: ELO unchanged.${now}`;
  return `Ranked game: ${change > 0 ? '+' : ''}${change} ELO.${now}`;
}
