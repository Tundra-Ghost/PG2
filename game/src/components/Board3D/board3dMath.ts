/**
 * 3D board geometry shared by the preset picker, gestures and camera. The board lies on the ground plane (y = 0), one unit per
 * square, centred on the origin. Screen row 0 (the far side at the start) is
 * at negative z; column 0 is at negative x.
 */

/** Camera tilt presets, in degrees from straight down (a wide board). */
export const TILTS = [0, 35, 55] as const;
export const MAX_TILT = TILTS[TILTS.length - 1];
/** Squares stay at least this tall on screen at every preset where the board allows it (#935). */
export const MIN_TAP_PX = 24;
/** Frame bands beside the board, in squares, that share the width with the files. */
const SIDE_BANDS = 2 * 0.66;
/**
 * Allow for the frame and foreshortening when choosing presets. tableCamera
 * then fits the lens against projected cells at the actual viewport size.
 */
const tiltHeightShare = (columns: number) => (columns > 8 ? 0.82 : 0.87);

/**
 * The tilt presets for a board this wide on screen, showing this many files (#935). The steep
 * preset is the steepest 5° step, up to 55°, at which the back rank stays MIN_TAP_PX tall:
 * 40° on a 360 px phone, 45° for 2v1 on a small laptop, 55° on a desktop. Where even 35° is
 * too steep for that (very small screens), there is no steep preset. Unknown width: the wide set.
 */
export function tiltPresets(boardWidthPx: number, columns = 8, roomHeight = 0): number[] {
  if (boardWidthPx <= 0) return [...TILTS];
  // Landscape can trade spare width for height as the camera tilts. Check
  // the footprint of each candidate, independent of the current angle.
  for (let tilt: number = MAX_TILT; tilt > 35; tilt -= 5) {
    const width = roomHeight > 0 ? Math.min(boardWidthPx, roomHeight / tiltBoxRatio(tilt)) : boardWidthPx;
    const square = width / (columns + SIDE_BANDS);
    if (Math.cos(tilt * Math.PI / 180) * tiltHeightShare(columns) * square >= MIN_TAP_PX)
      return [0, 35, tilt];
  }
  return [0, 35];
}

/**
 * How tall the 3D view is for its width at a tilt: the tilted board, its frame and the far
 * pieces' heads, with little empty space above or below (#935). Flat is square.
 */
export function tiltBoxRatio(tilt: number): number {
  if (tilt <= 0) return 1;
  const t = (tilt * Math.PI) / 180;
  // The far pieces' heads and the frame's depth need a little more than cos(tilt) at steep angles.
  return Math.min(1, Math.cos(t) + 0.08 * Math.sin(t));
}

export interface View3D {
  /** Turn around the board, in degrees. Rests on multiples of 90. */
  azimuth: number;
  /** Degrees from straight down. Rests on one of TILTS. */
  tilt: number;
}

export const START_VIEW: View3D = { azimuth: 0, tilt: 35 };

/** Is the dev-only 3D board asked for, in the address (?board3d=1) or earlier in this tab? */
export function board3dRequested(search: string, stored: string | null = null): boolean {
  return (new URLSearchParams(search).get('board3d') ?? stored) === '1';
}

/** The tab's remembered choice (main.tsx keeps it), or null. */
export function storedBoard3d(): string | null {
  try {
    return sessionStorage.getItem('pg2-board3d');
  } catch {
    return null;
  }
}

/** The cell under a point on the ground, or null off the board. */
export function groundToCell(x: number, z: number, columns: number, rows: number): number | null {
  const col = Math.floor(x + columns / 2);
  const row = Math.floor(z + rows / 2);
  if (col < 0 || col >= columns || row < 0 || row >= rows) return null;
  return row * columns + col;
}

/** A point on the ground in the flat scene's units (cell px each square), clamped to the board. */
export function groundToScene(x: number, z: number, columns: number, rows: number, cell: number): { x: number; y: number } {
  const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
  return { x: clamp((x + columns / 2) * cell, columns * cell), y: clamp((z + rows / 2) * cell, rows * cell) };
}

/** The flat scene's point (px) on the ground. */
export function sceneToGround(x: number, y: number, columns: number, rows: number, cell: number): { x: number; z: number } {
  return { x: x / cell - columns / 2, z: y / cell - rows / 2 };
}

/** The centre of a cell on the ground. */
export function cellCenter(cell: number, columns: number, rows: number): { x: number; z: number } {
  return { x: (cell % columns) + 0.5 - columns / 2, z: Math.floor(cell / columns) + 0.5 - rows / 2 };
}

/** Where the camera sits for a view, before fitting the distance. Looks at the origin. */
export function cameraDirection(view: View3D): { x: number; y: number; z: number } {
  const a = (view.azimuth * Math.PI) / 180;
  const t = (view.tilt * Math.PI) / 180;
  return { x: Math.sin(t) * Math.sin(a), y: Math.cos(t), z: Math.sin(t) * Math.cos(a) };
}

/** The ground direction that points up the screen for a view (the camera's up). */
export function screenUp(view: View3D): { x: number; z: number } {
  const a = (view.azimuth * Math.PI) / 180;
  return { x: -Math.sin(a), z: -Math.cos(a) };
}

/** The nearest quarter turn. */
export function snapAzimuth(azimuth: number): number {
  return Math.round(azimuth / 90) * 90;
}

/** The nearest tilt preset. */
export function snapTilt(tilt: number, presets: readonly number[] = TILTS): number {
  let best: number = presets[0];
  for (const t of presets) if (Math.abs(t - tilt) < Math.abs(best - tilt)) best = t;
  return best;
}

export function clampTilt(tilt: number, max: number = MAX_TILT): number {
  return Math.max(0, Math.min(max, tilt));
}

/** Labels around the board: each file under its column and each rank beside its row, read from the squares' names. */
export function edgeLabels(squares: string[], columns: number, rows: number): { text: string; x: number; z: number }[] {
  const out: { text: string; x: number; z: number }[] = [];
  const margin = 0.42;
  for (let c = 0; c < columns; c++) {
    const name = squares[(rows - 1) * columns + c];
    if (!name) continue;
    const file = name.replace(/[0-9]+$/, '');
    const x = c + 0.5 - columns / 2;
    out.push({ text: file, x, z: rows / 2 + margin });
    out.push({ text: file, x, z: -rows / 2 - margin });
  }
  for (let r = 0; r < rows; r++) {
    const name = squares[r * columns];
    if (!name) continue;
    const rank = name.replace(/^[^0-9]+/, '');
    const z = r + 0.5 - rows / 2;
    out.push({ text: rank, x: -columns / 2 - margin, z });
    out.push({ text: rank, x: columns / 2 + margin, z });
  }
  return out;
}

/** An angle in degrees, brought into -180..180, so a camera turn always takes the short way. */
export function wrapDegrees(deg: number): number {
  const d = ((((deg + 180) % 360) + 360) % 360) - 180;
  return d === -180 ? 180 : d;
}

/** Table top uploads: which frame sends the flat board's picture to the GPU. */
export interface TableUpload {
  flashTick: boolean;
  tableStale: boolean;
}

/**
 * One frame's upload decision. A fresh position (or piece change) uploads at once.
 * While only a flash or fade on the table moves, every other frame uploads. Any
 * frame with a flash leaves the table owing one more picture, sent on the first
 * frame after it, so a flash's last step is never left painted on the table.
 */
export function tableUpload(state: TableUpload, fresh: boolean, flashing: boolean): { upload: boolean; next: TableUpload } {
  const flashTick = flashing ? !state.flashTick : state.flashTick;
  const upload = fresh || (flashing ? flashTick : state.tableStale);
  return { upload, next: { flashTick, tableStale: flashing || (state.tableStale && !upload) } };
}

/**
 * Tall things to raise out of the table after a board update: those on a square
 * that had none before, of a kind that rises. Squares, not cells: a flipped
 * board puts the same square in another cell. None on the board's first
 * position (`seen` is null), so a board that opens with walls just shows them.
 */
export function risingCells<K extends string>(seen: ReadonlySet<string> | null, things: readonly { cell: number; square: string; kind: K }[], rises: ReadonlySet<K>): number[] {
  if (!seen) return [];
  return things.filter(t => !seen.has(t.square) && rises.has(t.kind)).map(t => t.cell);
}

/**
 * The squares to remember after an update, for the next risingCells: only those holding a
 * thing that rises. A seedling's counter does not count, so the hedge that grows on its
 * square (the Groundskeeper's) rises like any other.
 */
export function risenSquares<K extends string>(things: readonly { square: string; kind: K }[], rises: ReadonlySet<K>): Set<string> {
  return new Set(things.filter(t => rises.has(t.kind)).map(t => t.square));
}

/**
 * Shell Game: is this piece picture a cup? Piece textures are named
 * piece-<set>-<colour>-<type>, and a sprite sheet adds ':sheet' or a facing (':east').
 */
export function isCupTexture(key: string): boolean {
  return /^piece-.+-cup(?::|$)/.test(key);
}

/** Which game and move a board shows. */
export interface ShownGame {
  gameId?: string;
  ply?: number;
}

/** A fresh start for tall things (they just stand): a new game, puzzle or lesson step, or a step back (undo, a replay rewind). */
export function isFreshStart(before: ShownGame | null, now: ShownGame): boolean {
  if (!before) return false;
  if (before.gameId !== now.gameId) return true;
  return before.ply !== undefined && now.ply !== undefined && now.ply < before.ply;
}

/**
 * Shell Game: does a cup that just turned into a piece mean a real reveal? Not when the
 * square now shows the viewer's own cup (pass and play turns the board to each side, and
 * own cups show their piece), and not when the cup became a mask.
 */
export function isCupReveal(view: { piece?: unknown; cup?: 'enemy' | 'own'; masked?: unknown } | undefined): boolean {
  return Boolean(view?.piece) && view?.cup !== 'own' && !view?.masked;
}

/**
 * Does a label beside the board show? The far side's labels would sit among the
 * back rank's standing pieces (at every tilt, since pieces stand up even flat),
 * so only the near and side labels show. The far edge is measured along the
 * screen's up direction, so a wide board (2v1) and a turned board work too.
 */
export function labelShows(x: number, z: number, view: View3D, columns: number, rows: number): boolean {
  const up = screenUp(view);
  const along = x * up.x + z * up.z;
  const edge = Math.abs(up.x) * (columns / 2) + Math.abs(up.z) * (rows / 2);
  return along < edge - 0.01;
}
