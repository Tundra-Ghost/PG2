import type * as THREE from 'three';
import type { SquareView } from '../Board/boardView';

/**
 * The 3D board's look (graphic artist): the table and frame, tall things that
 * stand up (walls, hedges, the open vent, the statue's plinth, square counters)
 * and tile readability. Board3D.tsx calls these; the flat picture leaves those
 * tall things out (BoardScene.setStandUp).
 */
export interface LookOptions {
  files: number;
  ranks: number;
  /** CSS colours read from the page when the board mounts. */
  colors: { boardDark: string; label: string };
}

/**
 * Once, after the table is built. Returns true when this look draws the tall
 * things itself: only then does the flat picture leave them out
 * (BoardScene.setStandUp), so a wall or hedge is never missing from the board.
 */
export function buildLook(_scene: THREE.Scene, _options: LookOptions): boolean {
  return false;
}

/** Whenever the squares change (a move, a card event, a flip). */
export function updateTall(_views: SquareView[]): void {}
