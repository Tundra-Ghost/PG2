import type { FrameLook } from '../ClockFrame/ClockFrame';
import type { GardenLook } from './GardenFrame';

/** Every Tower board frame: Tower 2's clock bezel, Tower 3's garden rim. */
export type TowerFrameLook = FrameLook | GardenLook;

/** The board frame for a Story match in `tower`, or undefined for the player's own frame. */
export function frameLookFor(tower: number | undefined, boss: boolean): TowerFrameLook | undefined {
  if (tower === 2) return boss ? 'clockBoss' : 'clock';
  if (tower === 3) return boss ? 'gardenBoss' : 'garden';
  return undefined;
}

/** Frame colours under each look. Labels stay light on dark. */
export const FRAME_COLOURS: Record<'clock' | 'garden' | 'gardenBoss', Record<string, string>> = {
  clock: { '--board-frame': '#2b1a0c', '--board-border': '#6b4524', '--board-label': '#f0d9b0' },
  garden: { '--board-frame': '#1c3020', '--board-border': '#4f6e3a', '--board-label': '#e4f0d0' },
  gardenBoss: { '--board-frame': '#3a2414', '--board-border': '#7a5230', '--board-label': '#f4e4c8' },
};
