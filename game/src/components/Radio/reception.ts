// A few tenths of a MHz either side of a stray voice give the player
// a clue. The manual buttons and keyboard can always take the last step.
export function strength(dial: number, channels: number[]) {
  const distance = Math.min(...channels.map((k) => Math.abs(k - dial)));
  return distance < 1 ? 10 : distance === 1 ? 7 : distance === 2 ? 4 : distance === 3 ? 2 : 0;
}
