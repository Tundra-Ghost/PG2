import type { MatchKind } from '@pigeon-chess/game-core';

/** "You · White · 1216 ELO", or the plain text for a guest. */
export function withRating(text: string, elo: number | null | undefined): string {
  return typeof elo === 'number' ? `${text} · ${elo} ELO` : text;
}

/** The line under a finished online game: what it did to your rating. */
export function ratingResultText(kind: MatchKind | null, change: number | null, elo: number | null): string | null {
  // An older server says nothing about the kind; say nothing either.
  if (kind === null) return null;
  if (kind === 'casual') return 'Casual game: ELO unchanged.';
  if (change === null) return 'Ranked game: updating ELO...';
  const now = elo === null ? '' : ` Now ${elo}.`;
  if (change === 0) return `Ranked game: ELO unchanged.${now}`;
  return `Ranked game: ${change > 0 ? '+' : ''}${change} ELO.${now}`;
}
