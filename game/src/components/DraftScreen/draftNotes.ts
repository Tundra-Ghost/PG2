/**
 * A pick's blocker as the player reads it. The rules say "Over budget: 1 pts left."; the draft says how
 * many points the card is short, so the player knows what to drop: "Needs 2 more pts: 1 left."
 */
export function pickNote(reason: string | null, cost: number, remaining: number): string | null {
  const short = cost - remaining;
  if (!reason?.startsWith('Over budget') || short <= 0) return reason;
  return `Needs ${short} more ${short === 1 ? 'pt' : 'pts'}: ${remaining} left.`;
}

/**
 * A few words for a blocked Draft button, so the button itself says why ("Needs 1 more pt",
 * "Clashes"). The full reason, with the card it clashes with, still shows under it. Unknown reasons fall back to "Can't draft".
 */
export function shortNote(note: string): string {
  const needs = note.match(/^Needs (\d+) more (pts?)/);
  if (needs) return `Needs ${needs[1]} more ${needs[2]}`;
  const clash = note.match(/^(?:Shares squares with|Does not work with) (.+?)(?:, already in this match)?\.$/);
  if (clash) return 'Clashes';
  const taken = note.match(/^(.+) already claimed this shared modifier\.$/) ?? note.match(/^(.+) has it\.$/);
  if (taken) return `Taken by ${taken[1] === 'You' || taken[1] === 'Another player' ? taken[1].toLowerCase() : taken[1]}`;
  if (note.startsWith('Your draft is full')) return 'Draft full';
  if (note.startsWith('You already have')) return 'Category full';
  if (note.startsWith('Needs ')) return 'Needs a card first';
  if (note.startsWith('Wait for ')) return note.replace(/\.$/, '');
  if (note.startsWith('Not in this build')) return 'Coming soon';
  if (note.includes('2v1')) return 'Not in 2v1';
  if (note.startsWith('Not in Ranked')) return 'Not in Ranked';
  if (note.startsWith('Not in online')) return 'Not online';
  if (note.startsWith('Not ')) return 'Not here';
  if (note === 'Your draft is done.' || note === 'The draft is over.') return 'Draft done';
  return "Can't draft";
}

/**
 * Whether the full reason says more than the button's short one. "Your draft is full" under a
 * "Draft full" button just repeats it, 50 times over when the draft is full.
 */
export function noteAddsDetail(note: string): boolean {
  const short = shortNote(note);
  return !['Draft full', 'Category full', 'Draft done', 'Coming soon'].includes(short) && !short.startsWith('Wait for ');
}

/** Points left as words: "3 pts left" / "1 pt over" (short), or "3 points left" / "1 point over". */
export function pointsLeftText(left: number, short = true): string {
  const n = Math.abs(left);
  const unit = (short ? 'pt' : 'point') + (n === 1 ? '' : 's');
  return left < 0 ? `${n} ${unit} over` : `${n} ${unit} left`;
}

/** The budget's spent part in words: "3 used", or "+2 back" when cursed cards gave points back. */
export function usedText(used: number): string {
  return used < 0 ? `+${-used} back` : `${used} used`;
}
