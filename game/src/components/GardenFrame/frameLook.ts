import type { FrameLook } from '../ClockFrame/ClockFrame';
import type { GardenLook } from './GardenFrame';
import type { MirrorLook } from '../MirrorFrame/MirrorFrame';
import type { FlockLook } from '../FlockFrame/FlockFrame';

/** Every Tower board frame: Tower 2's clock bezel, Tower 3's garden rim, Tower 4's mirror, Tower 5's Full Flock. */
export type TowerFrameLook = FrameLook | GardenLook | MirrorLook | FlockLook;

/** The board frame for a Story match in `tower`, or undefined for the player's own frame. */
export function frameLookFor(tower: number | undefined, boss: boolean): TowerFrameLook | undefined {
  if (tower === 2) return boss ? 'clockBoss' : 'clock';
  if (tower === 3) return boss ? 'gardenBoss' : 'garden';
  if (tower === 4) return boss ? 'mirrorBoss' : 'mirror';
  if (tower === 5) return boss ? 'flockBoss' : 'flock';
  return undefined;
}

/** Frame colours under each look. Labels stay light on dark. */
export const FRAME_COLOURS: Record<'clock' | 'garden' | 'gardenBoss' | 'mirror' | 'mirrorBoss' | 'flock' | 'flockBoss', Record<string, string>> = {
  clock: { '--board-frame': '#2b1a0c', '--board-border': '#6b4524', '--board-label': '#f0d9b0' },
  garden: { '--board-frame': '#1c3020', '--board-border': '#4f6e3a', '--board-label': '#e4f0d0' },
  gardenBoss: { '--board-frame': '#3a2414', '--board-border': '#7a5230', '--board-label': '#f4e4c8' },
  // Tower 4: slate and violet, so the fog's cyan edge stands apart from the frame.
  mirror: { '--board-frame': '#1e1a30', '--board-border': '#4a3c6e', '--board-label': '#ecebf6' },
  mirrorBoss: { '--board-frame': '#17301f', '--board-border': '#2f5a3e', '--board-label': '#f2ecd8' },
  // Tower 5: slate under the Full Flock sheen; the Sanctum floor is warm dark stone.
  flock: { '--board-frame': '#232a36', '--board-border': '#4a5566', '--board-label': '#eef1f6' },
  flockBoss: { '--board-frame': '#2c2a28', '--board-border': '#5e574d', '--board-label': '#f2ece0' },
};
