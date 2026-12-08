import * as THREE from 'three';
import type { SquareView } from '../Board/boardView';

/**
 * The 3D board's look (graphic artist): the table and frame, tall things that stand up (walls,
 * hedges, the open vent, the statue's plinth, square counters) and tile readability. Board3D.tsx
 * builds the scene, camera and input and calls buildLook, updateTall and disposeLook; the flat
 * picture leaves the tall things out (BoardScene.setStandUp). Every colour can be set from CSS
 * (a skin or theme), with the park colours as fallbacks.
 */

function cssColor(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/** The park's woods and dusk (the park menu's signs and sky). */
export function lookColors() {
  return {
    /** The frame's top face: a shade under the signs' dark wood, so small cream labels on it pass 4.5:1 even when tilted. */
    frameTop: cssColor('--board3d-frame-top', '#4d3016'),
    /** The frame's sides, a shade darker so the top edge reads. */
    frameSide: cssColor('--board3d-frame-side', '#331f0d'),
    /** A thin lighter lip where the frame meets the squares. */
    frameLip: cssColor('--board3d-frame-lip', '#8a5a2b'),
    /** The table the board stands on: the park at dusk. */
    table: cssColor('--board3d-table', '#1b2433'),
    /** Labels on the frame: the signs' cream. */
    label: cssColor('--board3d-label', '#f4ead2'),
  };
}

/** How far the frame reaches past the squares on each side, in squares. Labels sit in its middle. */
export const FRAME_BAND = 0.66;
export const FRAME_DEPTH = 0.26;
const LIP = 0.05;

/**
 * Adds the wooden frame, its lip and the table under it. Returns a dispose for unmount.
 * The squares (Board3D's top plane) sit at y = 0; the frame's top is level with them.
 */
export function addFrameAndTable(scene: THREE.Scene, files: number, ranks: number): () => void {
  const c = lookColors();
  const made: { mesh: THREE.Mesh; materials: THREE.Material[] }[] = [];
  const add = (geometry: THREE.BufferGeometry, materials: THREE.Material | THREE.Material[], y: number) => {
    const mesh = new THREE.Mesh(geometry, materials);
    mesh.position.y = y;
    scene.add(mesh);
    made.push({ mesh, materials: Array.isArray(materials) ? materials : [materials] });
    return mesh;
  };

  // The frame: one block, top face the label wood, sides darker. BoxGeometry's faces run
  // +x, -x, +y, -y, +z, -z. Its top sits under the lip, and the lip under the squares, with gaps big
  // enough for the depth buffer at 55° from a far camera, so the squares never flicker.
  const top = new THREE.MeshBasicMaterial({ color: c.frameTop });
  const side = new THREE.MeshBasicMaterial({ color: c.frameSide });
  add(
    new THREE.BoxGeometry(files + FRAME_BAND * 2, FRAME_DEPTH, ranks + FRAME_BAND * 2),
    [side, side, top, side, side, side],
    -FRAME_DEPTH / 2 - 0.007,
  );
  // The lip: a slightly lighter strip around the squares, like the edge of a wooden board.
  add(
    new THREE.BoxGeometry(files + LIP * 2, 0.01, ranks + LIP * 2),
    new THREE.MeshBasicMaterial({ color: c.frameLip }),
    -0.008,
  );
  // The table: a wide dusk surface under everything, so the board never floats on the page.
  const table = add(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: c.table }), -FRAME_DEPTH - 0.01);
  table.rotation.x = -Math.PI / 2;

  return () => {
    for (const m of made) {
      scene.remove(m.mesh);
      m.mesh.geometry.dispose();
      for (const mat of m.materials) mat.dispose();
    }
  };
}


export interface LookOptions {
  files: number;
  ranks: number;
  /** CSS colours read from the page when the board mounts. Unused: the look reads its own --board3d-* colours. */
  colors?: { boardDark: string; label: string };
}

/** One board's look: what Board3D keeps for as long as that board is mounted. */
export interface Look {
  /**
   * True when this look draws the tall things itself (walls, hedges, open vents, the statue's
   * plinth, square counters): only then does the flat picture leave them out (BoardScene.setStandUp),
   * so a wall or hedge is never missing from the board.
   */
  standsUp: boolean;
  /** Whenever the squares change (a move, a card event, a flip). */
  updateTall(views: SquareView[]): void;
  /** On unmount: frees everything buildLook made for this board. */
  dispose(): void;
}

/**
 * Once, after the scene is made: the wooden frame and the table under it. Each board keeps its own
 * handle, so two boards (a remount overlapping the old one) never touch each other's look.
 */
export function buildLook(scene: THREE.Scene, options: LookOptions): Look {
  const disposeFrame = addFrameAndTable(scene, options.files, options.ranks);
  return {
    standsUp: false,
    updateTall: () => undefined,
    dispose: disposeFrame,
  };
}

/**
 * A file or rank label (a camera-facing sprite on the frame): bold cream text in DM Mono, the
 * app's loaded mono font, drawn large on a 128 px picture so it stays crisp when small.
 */
export function labelTexture(text: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = lookColors().label;
  ctx.font = `700 ${Math.round(size * 0.8)}px "DM Mono", ui-monospace, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, size / 2, size * 0.54);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
