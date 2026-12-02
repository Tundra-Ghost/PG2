/** The park's light follows the player's clock (art direction 15.4). */
export type ParkTime = 'morning' | 'day' | 'dusk' | 'night';

export function parkTimeFor(hour: number): ParkTime {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'day';
  if (hour >= 17 && hour < 21) return 'dusk';
  return 'night';
}
