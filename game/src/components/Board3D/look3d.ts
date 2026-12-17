import walnut from '../../assets/boards/wood.webp';
import * as THREE from 'three';
import type { SquareView } from '../Board/boardView';
import { GOLD_LOOK, MINES_LOOKS, MINE_COLORS, type CardLooks } from '../../skins/cardLooks';

/**
 * The 3D board's look (graphic artist): the table and frame, tall things that stand up (walls,
 * hedges, the open vent, the statue's plinth, square counters, Minesweeper clues) and tile readability. Board3D.tsx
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
    frameTop: cssColor('--board3d-frame-top', '#613720'),
    /** The frame's sides, a shade darker so the top edge reads. */
    frameSide: cssColor('--board3d-frame-side', '#331f0d'),
    /** A thin lighter lip where the frame meets the squares. */
    frameLip: cssColor('--board3d-frame-lip', '#ebb45f'),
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
  const grain = new THREE.TextureLoader().load(walnut);
  grain.colorSpace = THREE.SRGBColorSpace;
  const top = new THREE.MeshBasicMaterial({ map:grain, color:0xc9ad90 });
  const side = new THREE.MeshBasicMaterial({ color: c.frameSide });
  add(
    new THREE.BoxGeometry(files + FRAME_BAND * 2, FRAME_DEPTH, ranks + FRAME_BAND * 2),
    [side, side, top, side, side, side],
    -FRAME_DEPTH / 2 - 0.007,
  );
  // Brass binding and a raised walnut foot catch the light at low angles.
  for (const [y, colour] of [[-.03, 0xa87a45], [-.175, 0xae8350], [-.23, 0x784325]]) {
    add(new THREE.BoxGeometry(files + FRAME_BAND*2 + .035, .04, ranks + FRAME_BAND*2 + .035),
      new THREE.MeshBasicMaterial({color:colour}), y);
  }
  // The lip: a slightly lighter strip around the squares, like the edge of a wooden board.
  add(
    new THREE.BoxGeometry(files + LIP * 2, 0.01, ranks + LIP * 2),
    new THREE.MeshBasicMaterial({ color: c.frameLip }),
    -0.008,
  );
  // The transparent area outside the frame reveals the arena artwork.
  return () => {
    grain.dispose();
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
  /** Whenever the squares change (a move, a card event, a flip): walls, hedges and the rest stand up. */
  updateTall(views: SquareView[], options?: TallUpdateOptions): void;
  /** When the card looks change: Minesweeper clue badges follow the Flower Field style and Mastery gold. */
  setLooks(looks: CardLooks): void;
  /** The tall-things layer, for the animator (setGrow) and the checks. */
  tall: TallLayer;
  /** How high a standing sprite on this cell stands: on top of the statue's plinth, else 0. */
  standHeight(cell: number): number;
  /** On unmount: frees everything buildLook made for this board. */
  dispose(): void;
}

/**
 * Once, after the scene is made: the wooden frame, the table under it, and the tall-things layer.
 * Each board keeps its own handle, so two boards (a remount overlapping the old one) never touch
 * each other's look.
 */
export function buildLook(scene: THREE.Scene, options: LookOptions): Look {
  const disposeFrame = addFrameAndTable(scene, options.files, options.ranks);
  const tall = createTallLayer(scene, options.files, options.ranks);
  return {
    // This look draws walls, hedges, open vents, the plinth, square counters and mine clues itself.
    standsUp: true,
    updateTall: (views, options) => {
      tall.update(views, options);
    },
    setLooks: looks => {
      tall.setMineLook({ style: looks.mines ?? 'classic', gold: Boolean(looks.gold?.mines) });
    },
    tall,
    standHeight: cell => (tall.get(cell)?.kind === 'plinth' ? HEIGHT.plinth : 0),
    dispose: () => {
      tall.dispose();
      disposeFrame();
    },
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

// ── Tall things: what stands up on a square (walls, hedges, vent rims, the statue's plinth) ──

/** The kinds of tall thing this layer builds. Cups and the statue's figure are standing sprites (Board3D). */
export type TallKind = 'wall' | 'hedge' | 'vent' | 'plinth' | 'counter';

/** One tall thing on a square. Its group pivots at the board top, so scaling y grows it up from there. */
export interface TallThing {
  kind: TallKind;
  /** Index into the board's views, as Board3D's project(cell). */
  cell: number;
  object: THREE.Group;
  /** 0..1: how far it has risen. 1 is full height (the default, so it shows with no animation). */
  setGrow(t: number): void;
}

export interface TallLayer {
  /** Adds and removes things to match the board. Returns a fingerprint, so a still board is not redrawn. */
  /**
   * Adds and removes things to match the board. Returns a fingerprint, so a still board is not redrawn.
   * With onRemove, a thing that goes away is handed over instead of removed at once: it stays in the
   * scene (for a sink animation) until its dispose() is called. Without it, it goes at once.
   */
  update(views: readonly TallView[], options?: TallUpdateOptions): string;
  get(cell: number): TallThing | undefined;
  all(): TallThing[];
  /** The standing badges (mine clues, sneeze counts, infected reach): camera-facing sprites, for the checks. */
  badges(): THREE.Sprite[];
  /**
   * Every frame, from the standing pieces: a piece standing still on its square (not held, hopping or
   * sliding) shows its sneeze and infected-reach badges beside its head; on any other square they
   * hide, so a badge never hangs where its piece is not. toCamera is a unit vector toward the camera.
   * Returns a fingerprint, so a still board is not redrawn.
   */
  placePieceBadges(still: ReadonlyMap<number, StillPiece>, toCamera: THREE.Vector3): string;
  /** The clue badges' look (Flower Field, Mastery gold). Rebuilds the badges at once; walls and hedges stay. */
  setMineLook(look: MineLook): void;
  dispose(): void;
}

export interface TallUpdateOptions {
  /** A thing leaving the board: animate it (setGrow), then call dispose() to take it away. */
  onRemove?: (thing: TallThing, dispose: () => void) => void;
}

/** The parts of a square's view this layer reads (boardView's SquareView has them all). */
export interface TallView {
  wall?: 'white' | 'black';
  hedge?: number;
  ventOpen?: boolean;
  statue?: boolean;
  /** A seedling's grow count (a number) stands up as a counter; a planned row has none. */
  seedling?: number | 'planned';
  /** Minesweeper: how many hidden mines touch this square. Stands up as a badge on the near-left corner. */
  mineClue?: number;
  /** Bless You: this piece's side's moves left before a sneeze. A badge by the piece's head, left. */
  sneezeIn?: number;
  /** An infected piece's reach. A badge by the piece's head, right. */
  infectedReach?: number;
}

/** A piece standing still on a square: where its picture stands, and the height of its head. */
export interface StillPiece {
  x: number;
  z: number;
  headY: number;
}

/** The Minesweeper clue's style: the card's Style (classic or Flower Field) and its Mastery 5 gold. */
export interface MineLook {
  style: keyof typeof MINES_LOOKS;
  gold: boolean;
}

/** A cell's centre on the board top, in squares from the board's middle (the same as Board3D's project). */
export function cellToWorld(cell: number, files: number, ranks: number): { x: number; z: number } {
  return { x: (cell % files) + 0.5 - files / 2, z: Math.floor(cell / files) + 0.5 - ranks / 2 };
}

/**
 * Colours of tall things, from the flat board's art (BoardScene drawWall, drawHedge, vents), a step
 * darker where needed so each reaches 3:1 on the light squares (board3d-contrast-check.cjs),
 * with dark edges so each shape reads by its outline on any square, not by its colour.
 */
const TALL = {
  wallSide: 0x5e3b1e, wallTop: 0x4f8a31, wallEdge: 0x2e1c0c,
  hedgeSide: 0x24521f, hedgeTop: 0x3d7d31, hedgeEdge: 0x14213d,
  ventRim: 0xf5e8c0, ventEdge: 0x0b0907, ventHole: 0x1e1812,
  plinthSide: 0x6e6a62, plinthTop: 0x8f8a80, plinthEdge: 0x2e2c29,
} as const;

/**
 * Heights in squares: no more than about half a square, so a piece on the square behind is never
 * hidden at 35° or 55° (board3d-contrast-check.cjs checks it).
 */
const HEIGHT = { wall: 0.42, hedge: 0.38, vent: 0.06, plinth: 0.14 } as const;

/**
 * How big a standing counter or clue badge's picture is, in squares. Each picture fills most of it,
 * so the badge itself shows at least 0.4 of a square and its number reads at 360 px wide when tilted.
 */
const BADGE = 0.48;
/** Flower Field's petals take room round the disc, so its picture is a little bigger. */
const BADGE_FLOWERS = 0.56;

/** A counter's colours: number, pill and edge. The edge keeps it readable on dark squares. */
export interface CounterColors { ink: string; pill: string; edge: string }
/** The flat board's counter: cream number on a navy pill. */
export const COUNTER: CounterColors = { ink: '#fff4dc', pill: 'rgb(20,33,61)', edge: '#fff4dc' };
/**
 * Bless You's next sneeze: white on red, as the flat board, a deeper red so the badge also stands out
 * on the mid-blue squares (the flat board's red is as light as they are).
 */
export const SNEEZE_NEXT: CounterColors = { ink: '#ffffff', pill: 'rgb(140,14,12)', edge: '#fff4dc' };
/** Infected reach, as the flat board: pale green on dark olive. */
export const INFECTED: CounterColors = { ink: '#e6f5a0', pill: 'rgb(30,36,10)', edge: '#e6f5a0' };
/** A piece's badges: the same size as a square's, so the number reads at 360 px when tilted. */
const PIECE_BADGE = 0.48;
/** How far a piece's badge sits to the side of its head, in badge widths (sprite center). */
const PIECE_BADGE_SIDE = 0.75;

function counterTexture(n: number, colors: CounterColors = COUNTER): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  // A number on a dark pill with a wide light edge: the pill stands out on light squares, the edge on
  // dark squares and the wooden frame, even when the badge is drawn small.
  ctx.fillStyle = colors.edge;
  ctx.beginPath();
  ctx.roundRect(2, 6, 124, 116, 28);
  ctx.fill();
  ctx.fillStyle = colors.pill;
  ctx.beginPath();
  ctx.roundRect(17, 21, 94, 86, 15);
  ctx.fill();
  ctx.fillStyle = colors.ink;
  ctx.font = '700 74px "DM Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(n), 64, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * A Minesweeper clue badge: the flat board's dark disc and coloured number, with a cream edge so it
 * reads on dark squares. Flower Field puts its petals round the disc; Mastery 5 gold makes two petals
 * gold, or (classic) rings the disc in gold on a dark edge, as the flat board does.
 */
function clueTexture(n: number, look: MineLook): THREE.CanvasTexture {
  const S = 128;
  const c = S / 2;
  const m = MINES_LOOKS[look.style];
  // The disc fills the picture; Flower Field's petals (out to about 1.5 times the disc) fit round a smaller one.
  const r = m.petals ? 37 : 50;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const dot = (x: number, y: number, radius: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  if (m.petals) {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (Math.PI * 2 * i) / 5;
      const px = c + Math.cos(a) * r * 0.95;
      const py = c + Math.sin(a) * r * 0.95;
      const gold = look.gold && (i === 1 || i === 4);
      dot(px, py, r * 0.5 + 3, gold ? GOLD_LOOK.edge : '#14213d');
      dot(px, py, r * 0.5, gold ? GOLD_LOOK.gold : m.petal);
    }
  }
  if (look.gold && !m.petals) {
    dot(c, c, r + 13, GOLD_LOOK.edge);
    dot(c, c, r + 10, GOLD_LOOK.gold);
    dot(c, c, r + 4, GOLD_LOOK.edge);
  } else {
    dot(c, c, r + 7, '#fff4dc');
  }
  dot(c, c, r, m.disc);
  ctx.fillStyle = MINE_COLORS[n] ?? '#ffffff';
  ctx.font = `700 ${Math.round(r * 1.45)}px "DM Mono", ui-monospace, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(n), c, c + 3);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A tiny seeded random, so a texture looks the same on every load and every device. */
function seeded(seed: number) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) % 1000) / 1000;
  };
}

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const shade = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();

/**
 * A 16 px pixel-art texture, drawn with hard pixels like the pieces: a base colour with flecks,
 * and on side faces a darker band at the top edge, so a block reads as a pixel-art thing, not a
 * plain box. Cached per look.
 */
const textures = new Map<string, THREE.CanvasTexture>();
function pixelTexture(look: 'dirt' | 'grass' | 'leaves' | 'leafTop' | 'stone' | 'stoneTop', base: number): THREE.CanvasTexture {
  const key = `${look}:${base}`;
  const cached = textures.get(key);
  if (cached) return cached;
  const N = 16;
  const canvas = document.createElement('canvas');
  canvas.width = N;
  canvas.height = N;
  const g = canvas.getContext('2d')!;
  g.fillStyle = hex(base);
  g.fillRect(0, 0, N, N);
  const rnd = seeded(look.length * 131 + base);
  const fleck = (color: number, count: number, size = 1) => {
    g.fillStyle = hex(color);
    for (let i = 0; i < count; i++) g.fillRect(Math.floor(rnd() * N), Math.floor(rnd() * N), size, size);
  };
  if (look === 'dirt') {
    fleck(shade(base, 0.7), 14, 2);
    fleck(shade(base, 1.25), 8);
  } else if (look === 'grass') {
    fleck(shade(base, 0.75), 18);
    fleck(shade(base, 1.3), 14);
  } else if (look === 'leaves' || look === 'leafTop') {
    fleck(shade(base, 1.45), 16, 2);
    fleck(shade(base, 0.7), 12, 2);
  } else {
    fleck(shade(base, 0.8), 12, 2);
    fleck(shade(base, 1.15), 8);
  }
  // Side faces: the top edge two pixels darker, like the outline on the flat board's art.
  if (look === 'dirt' || look === 'leaves' || look === 'stone') {
    g.fillStyle = hex(shade(base, 0.55));
    g.fillRect(0, 0, N, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  textures.set(key, tex);
  return tex;
}

/**
 * A box with textured sides and top, standing on y = 0, with drawn edges. No lights: the left and
 * right faces are a step darker (a tint on the same texture), so a box reads as a box from any side.
 */
function block(w: number, h: number, d: number, sideTex: THREE.Texture, topTex: THREE.Texture, edge: number, group: THREE.Group) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const sideMat = new THREE.MeshBasicMaterial({ map: sideTex });
  const shadeMat = new THREE.MeshBasicMaterial({ map: sideTex, color: new THREE.Color(0.72, 0.72, 0.72) });
  const topMat = new THREE.MeshBasicMaterial({ map: topTex });
  const mesh = new THREE.Mesh(geo, [shadeMat, shadeMat, topMat, sideMat, sideMat, sideMat]);
  mesh.position.y = h / 2;
  const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: edge }));
  lines.position.y = h / 2;
  group.add(mesh, lines);
}

function build(kind: TallKind, view: TallView): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'wall') {
    block(0.8, HEIGHT.wall, 0.8, pixelTexture('dirt', TALL.wallSide), pixelTexture('grass', TALL.wallTop), TALL.wallEdge, g);
  } else if (kind === 'hedge') {
    block(0.86, HEIGHT.hedge, 0.86, pixelTexture('leaves', TALL.hedgeSide), pixelTexture('leafTop', TALL.hedgeTop), TALL.hedgeEdge, g);
    // Its wilt count floats just above, facing the camera, like the flat board's corner counter.
    // Drawn over everything, like the labels, so a wall in front never hides the count.
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: counterTexture(view.hedge ?? 0), transparent: true, depthWrite: false, depthTest: false }));
    tag.renderOrder = 2;
    tag.scale.set(BADGE, BADGE, 1);
    tag.position.set(0.3, HEIGHT.hedge + BADGE / 2, 0.3);
    g.add(tag);
  } else if (kind === 'vent') {
    // A low raised rim around the grate, light over dark, so the hole reads at any tilt.
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, HEIGHT.vent, 28, 1, true), new THREE.MeshBasicMaterial({ color: TALL.ventRim, side: THREE.DoubleSide }));
    ring.position.y = HEIGHT.vent / 2;
    const lip = new THREE.Mesh(new THREE.RingGeometry(0.27, 0.34, 28), new THREE.MeshBasicMaterial({ color: TALL.ventEdge }));
    lip.rotation.x = -Math.PI / 2;
    lip.position.y = HEIGHT.vent + 0.001;
    g.add(ring, lip);
  } else if (kind === 'counter') {
    // A square counter (a seedling's grow count): the flat board's cream-on-navy pill, standing
    // up over the square's corner so it reads at any tilt.
    // Drawn over everything, like the labels, so a wall in front never hides the count.
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: counterTexture(typeof view.seedling === 'number' ? view.seedling : 0), transparent: true, depthWrite: false, depthTest: false }));
    tag.renderOrder = 2;
    tag.scale.set(BADGE, BADGE, 1);
    tag.position.set(0.3, 0.32, 0.3);
    g.add(tag);
  } else {
    // The statue's stone plinth. The grey Gerald on it is a standing sprite (Board3D).
    block(0.62, HEIGHT.plinth, 0.62, pixelTexture('stone', TALL.plinthSide), pixelTexture('stoneTop', TALL.plinthTop), TALL.plinthEdge, g);
  }
  return g;
}

function kindOf(view: TallView): TallKind | null {
  if (view.wall) return 'wall';
  if (view.hedge !== undefined) return 'hedge';
  if (view.statue) return 'plinth';
  if (view.ventOpen) return 'vent';
  if (typeof view.seedling === 'number') return 'counter';
  return null;
}

/** Builds and keeps the tall things for a board of this size. */
export function createTallLayer(scene: THREE.Scene, files: number, ranks: number): TallLayer {
  const things = new Map<number, TallThing & { key: string }>();
  const disposeGroup = (g: THREE.Group) => {
    g.traverse(o => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) as THREE.Material[];
      for (const mat of mats) {
        // Pixel textures are shared and cached (pixelTexture); only one-off maps (the counter) go.
        const map = (mat as THREE.MeshBasicMaterial).map;
        if (map && ![...textures.values()].includes(map as THREE.CanvasTexture)) map.dispose();
        mat.dispose();
      }
    });
  };
  /**
   * Badges by slot and cell ('m' a mine clue, 's' a sneeze count, 'i' an infected reach), separate
   * from the tall things, so a badge can share a square with one.
   */
  const marks = new Map<string, { cell: number; key: string; sprite: THREE.Sprite }>();
  let mineLook: MineLook = { style: 'classic', gold: false };
  /** The views of the last update, so a looks change can rebuild the badges alone. */
  let lastViews: readonly TallView[] = [];
  const dropMark = (id: string) => {
    const had = marks.get(id);
    if (!had) return;
    marks.delete(id);
    scene.remove(had.sprite);
    had.sprite.material.map?.dispose();
    had.sprite.material.dispose();
  };
  /** Keeps one badge as key says: rebuilt only when its key changes, gone when the key is empty. */
  const syncMark = (slot: string, cell: number, key: string, make: () => THREE.Sprite): string => {
    const id = `${slot}${cell}`;
    if (marks.get(id)?.key !== key) {
      dropMark(id);
      if (key) {
        // Depth tested like a piece, so a piece nearer the camera stands in front of it.
        const sprite = make();
        scene.add(sprite);
        marks.set(id, { cell, key, sprite });
      }
    }
    return key ? `${id}:${key};` : '';
  };
  const badgeSprite = (map: THREE.Texture, size: number, x: number, y: number, z: number) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    sprite.scale.set(size, size, 1);
    sprite.position.set(x, y, z);
    return sprite;
  };
  /**
   * A square's badges. The mine clue stands on the near-left corner (counters use the near-right), on
   * top of any tall thing there, so the block never hides its number. A piece's sneeze count and
   * infected reach are made here and placed by placePieceBadges, beside the piece's picture.
   * Returns their fingerprint.
   */
  const syncBadges = (cell: number, view: TallView): string => {
    const kind = kindOf(view);
    const under = kind && kind !== 'counter' ? HEIGHT[kind] : 0;
    const at = cellToWorld(cell, files, ranks);
    const clueKey = view.mineClue === undefined ? '' : `${view.mineClue}:${mineLook.style}:${mineLook.gold}:${under}`;
    let print = syncMark('m', cell, clueKey, () => {
      const size = MINES_LOOKS[mineLook.style].petals ? BADGE_FLOWERS : BADGE;
      return badgeSprite(clueTexture(view.mineClue!, mineLook), size, at.x - 0.3, under + size / 2, at.z + 0.3);
    });
    // A piece's badges: hidden until placePieceBadges finds the piece standing still on this square.
    // Bless You: red when it is 1 (this side's next rook, bishop or queen move sneezes).
    const pieceBadge = (n: number, colors: CounterColors, side: number) => {
      const sprite = badgeSprite(counterTexture(n, colors), PIECE_BADGE, at.x, 0, at.z);
      sprite.center.set(0.5 - side * PIECE_BADGE_SIDE, 0.5);
      sprite.visible = false;
      return sprite;
    };
    const sneeze = view.sneezeIn;
    print += syncMark('s', cell, sneeze === undefined ? '' : String(sneeze), () => pieceBadge(sneeze!, sneeze === 1 ? SNEEZE_NEXT : COUNTER, -1));
    const reach = view.infectedReach;
    print += syncMark('i', cell, reach === undefined ? '' : String(reach), () => pieceBadge(reach!, INFECTED, 1));
    return print;
  };
  /** Things handed to onRemove and not yet disposed: freed with the layer if it goes first. */
  const leaving = new Set<THREE.Group>();
  const free = (object: THREE.Group) => {
    if (!object.parent && !leaving.has(object)) return;
    leaving.delete(object);
    scene.remove(object);
    disposeGroup(object);
  };
  const remove = (cell: number, onRemove?: TallUpdateOptions['onRemove']) => {
    const t = things.get(cell);
    if (!t) return;
    things.delete(cell);
    if (!onRemove) {
      free(t.object);
      return;
    }
    leaving.add(t.object);
    let done = false;
    onRemove(t, () => {
      if (done) return;
      done = true;
      free(t.object);
    });
  };
  return {
    update(views, options) {
      lastViews = views;
      let print = '';
      views.forEach((view, cell) => {
        print += syncBadges(cell, view);
        const kind = kindOf(view);
        const key = kind ? `${kind}:${view.hedge ?? ''}:${typeof view.seedling === 'number' ? view.seedling : ''}` : '';
        const had = things.get(cell);
        if (had && had.key === key) {
          print += `${cell}${key}${had.object.scale.y};`;
          return;
        }
        // Gone: the loop below takes it away (with onRemove). Replaced by another kind: away at once.
        if (!kind) return;
        if (had) remove(cell);
        const object = build(kind, view);
        const at = cellToWorld(cell, files, ranks);
        object.position.set(at.x, 0, at.z);
        scene.add(object);
        const thing = {
          kind, cell, object, key,
          setGrow: (t: number) => {
            const grow = Math.max(0.001, Math.min(1, t));
            object.scale.y = grow;
            object.visible = t > 0;
            // A clue badge on this square stands on the thing's top, so it rides a rise or a sink.
            const clue = marks.get(`m${cell}`);
            if (clue && kind !== 'counter') clue.sprite.position.y = HEIGHT[kind] * (t > 0 ? grow : 0) + clue.sprite.scale.y / 2;
          },
        };
        things.set(cell, thing);
        print += `${cell}${key}1;`;
      });
      // A thing whose square is now empty leaves (onRemove may animate it); one replaced by another kind went above, at once.
      for (const cell of [...things.keys()]) if (cell >= views.length || !kindOf(views[cell]!)) remove(cell, options?.onRemove);
      for (const [id, mark] of [...marks]) if (mark.cell >= views.length) dropMark(id);
      return print;
    },
    get: cell => things.get(cell),
    all: () => [...things.values()],
    badges: () => [...marks.values()].map(m => m.sprite),
    placePieceBadges(still, toCamera) {
      let print = '';
      for (const [id, mark] of marks) {
        if (id[0] !== 's' && id[0] !== 'i') continue;
        const piece = still.get(mark.cell);
        mark.sprite.visible = Boolean(piece);
        if (!piece) continue;
        // Beside the head, on screen (its center pushes it left or right at any turn), and a little
        // toward the camera, so its own piece never covers it.
        mark.sprite.position.set(piece.x, piece.headY, piece.z).addScaledVector(toCamera, 0.2);
        print += `${id}@${piece.x.toFixed(3)},${piece.headY.toFixed(3)},${piece.z.toFixed(3)};`;
      }
      return print;
    },
    setMineLook(look) {
      mineLook = look;
      lastViews.forEach((view, cell) => syncBadges(cell, view));
    },
    dispose() {
      for (const id of [...marks.keys()]) dropMark(id);
      for (const cell of [...things.keys()]) remove(cell);
      for (const object of [...leaving]) free(object);
    },
  };
}

/**
 * How the flat board draws thin marks for the 3D view (BoardScene.setTiltLook): lines 1.8x thicker
 * and warning stripes 2.2x further apart, so far squares at 55° keep their dashes, waves and
 * prints and the stripes do not shimmer (board3d-tile-sheet.cjs shows each).
 */
export const TILTED_LOOK = { stroke: 1.8, stripe: 2.2 } as const;
