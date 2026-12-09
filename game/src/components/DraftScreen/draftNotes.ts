/**
 * A pick's blocker as the player reads it. The rules say "Over budget: 1 pts left."; the draft says how
 * many points the card is short, so the player knows what to drop: "Needs 2 more pts: 1 left."
 */
export function pickNote(reason: string | null, cost: number, remaining: number): string | null {
  const short = cost - remaining;
  if (!reason?.startsWith('Over budget') || short <= 0) return reason;
  return `Needs ${short} more ${short === 1 ? 'pt' : 'pts'}: ${remaining} left.`;
}
