import { useEffect, useRef, type MutableRefObject } from 'react';
import { classicPiece } from './staunton';
import { candlelight, tableSet } from './silversmith';
import Phaser from 'phaser';
import * as THREE from 'three';
import type { Color } from '@pigeon-chess/game-core';
import type { SquareView } from '../Board/boardView';
import type { BoardArrow } from '../Board/Board';
import { passedThreshold } from '../Board/drag';
import { BoardScene, CELL, LIFT_KEY, TRAIL_KEY, type Fx3D } from '../PhaserBoard/BoardScene';
import { DEFAULT_BOARD_SKINS, type BoardSkins } from '../../skins/packs';
import type { CardLooks } from '../../skins/cardLooks';
import { motionScale, prefersCalm } from '../../settings';
import { webglAvailable } from './webgl';
import { FRAME_BAND, FRAME_DEPTH, TILTED_LOOK, buildLook, cellToWorld, labelTexture, type Look, type StillPiece, type TallKind, type TallThing } from './look3d';
import { MAX_TILT, TILTS, labelShows, cameraDirection, risenSquares, isCupReveal, isCupTexture, isFreshStart, type ShownGame, risingCells, tableUpload, wrapDegrees, type TableUpload, clampTilt, edgeLabels, groundToCell, groundToScene, sceneToGround, screenUp, snapAzimuth, snapTilt, type View3D } from './board3dMath';
import styles from './Board3D.module.css';

/** Turns a point on screen into a board cell or a flat-scene point, for the board's drag code. */
export interface Picker3D {
  /** The table only: where a dragged piece is over. */
  cellAt(clientX: number, clientY: number): number | null;
  /** Pieces' pictures first, then the table: what a press picks up (same as a tap). */
  pickAt(clientX: number, clientY: number): number | null;
  toScene(clientX: number, clientY: number): { x: number; y: number };
}

export interface Board3DProps {
  showCoordinates?: boolean;
  views: SquareView[];
  files?: number;
  ranks?: number;
  onScene?: (scene: BoardScene | null) => void;
  skins?: BoardSkins;
  looks?: CardLooks;
  /** Where the camera rests. Changes glide there (snap with Reduce Motion). */
  view: View3D;
  /** A drag off the board turned it; this is where it settled. */
  onViewChange: (view: View3D) => void;
  /** Filled with the picker while mounted. */
  picker: MutableRefObject<Picker3D | null>;
  /** A tap (no drag) on a cell. */
  onTap: (cell: number) => void;
  /** Numbered arrows, drawn on the table (same look as the flat board's). */
  arrows?: readonly BoardArrow[];
  /** A cell held (touch, 400 ms) or hovered (mouse), so its tooltip shows; null when let go. */
  onHold?: (cell: number | null) => void;
  /** Does a touch hold on this cell read it (and so never tap)? As on the flat board: a square with something to read, or an own piece under touch-move. */
  holdable?: (cell: number) => boolean;
  /** No WebGL here (or it failed): the board shows the flat board instead. */
  onUnavailable?: () => void;
  /** The game shown: a new game (or puzzle, or lesson step) is a fresh start, so its walls just stand. */
  gameId?: string;
  /** The move number: going back (undo, a replay rewind) is also a fresh start. */
  ply?: number;
  /** The side at the bottom. When it changes the camera turns round to it (snaps with Reduce Motion). */
  orientation?: Color;
  /** Fit the camera to these screen columns only, from (inclusive) to (exclusive): 2v1's half views on a phone. Columns as drawn, not files (a flipped board's column 0 is its last file). */
  focus?: { from: number; to: number };
  /** The tilt presets a drag snaps to (phones get a gentler steep one, see tiltPresets). */
  tilts?: readonly number[];
  /** Keyboard play: the cell the keyboard is on, or null. Its ring lies on the table, under the pieces. */
  keyFocus?: number | null;
}

const NO_LOOKS: CardLooks = {};
/** The keyboard focus ring's two bands, each this wide, in squares (about 3 px on a phone, as on the flat board). */
const FOCUS_BAND = 0.09;
/** A narrow lens: less perspective, so the far ranks shrink less. */
const FOV = 18;
/** Piece base sits this far up the picture (its feet, under the transparent edge). */
const FOOT = 0.12;
/** A lifted piece floats this high. */
const HELD_Y = 0.35;
/** Degrees per pixel of drag. */
const TURN_PER_PX = 0.45;
const TILT_PER_PX = 0.3;
/** How quickly the camera glides to its resting view (ms to cover ~63%). */
const GLIDE_MS = 90;
/** A tall thing that appears mid-game rises out of the table this fast. */
const RISE_MS = 220;
/** Shell Game: a revealed cup lifts off the piece and fades above it this fast. */
const CUP_LIFT_MS = 300;
/** The longest a revealed cup waits for a moving piece to land before it lifts. */
const CUP_WAIT_MS = 400;
/** A tall thing that goes sinks into the table this fast. */
const SINK_MS = 160;
/** Tall things that rise (a seedling's counter just appears). */
const RISES = new Set<TallKind>(['wall', 'hedge', 'vent', 'plinth']);
/** Phaser's depth for a held piece (BoardScene DEPTH.held). */
const HELD_DEPTH = 7;
/** Sprite data key a flat-board tween sets to lift a piece in 3D, in squares (defined in BoardScene). */
export { LIFT_KEY };
/** File and rank labels: this big, in squares. */
const LABEL = 0.39;
/** A touch held this long reads the square (its tooltip) and never taps, as on the flat board. */
const HOLD_MS = 400;

/** The flat board's arrows (Board.module.css .arrow), drawn into a picture that lies on the table. */
function drawArrows(canvas: HTMLCanvasElement, arrows: readonly BoardArrow[], squares: string[], columns: number) {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const at = (sq: string) => {
    const i = squares.indexOf(sq);
    return i < 0 ? null : { x: ((i % columns) + 0.5) * CELL, y: (Math.floor(i / columns) + 0.5) * CELL };
  };
  for (const arrow of arrows) {
    const a = at(arrow.from);
    const b = at(arrow.to);
    if (!a || !b) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    // Stop short of the centre so the label sits on the target square.
    const end = { x: b.x - (dx / len) * 0.25 * CELL, y: b.y - (dy / len) * 0.25 * CELL };
    const ink = arrow.dashed ? '#4a5868' : '#1d4f91';
    ctx.save();
    ctx.globalAlpha = arrow.done ? 0.35 : 1;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 0.1 * CELL;
    ctx.lineCap = 'round';
    ctx.setLineDash(arrow.dashed ? [0.12 * CELL, 0.1 * CELL] : []);
    ctx.globalAlpha *= 0.85;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    ctx.globalAlpha = arrow.done ? 0.35 : 1;
    if (arrow.label) {
      ctx.setLineDash([]);
      ctx.fillStyle = ink;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.04 * CELL;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 0.22 * CELL, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(0.26 * CELL)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(arrow.label, b.x, b.y + 1);
    }
    ctx.restore();
  }
}

function cssVar(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}


/**
 * 3D board (Settings > Display): the board on a tilted, turnable 3D table.
 * The flat Phaser board still draws every square, tile and highlight into
 * a hidden canvas; that picture is the table top. Sculpted pieces and custom
 * skin sprites share the same movement, visibility and effect timeline.
 */
export default function Board3D({ showCoordinates = true, views, files = 8, ranks = 8, onScene, skins = DEFAULT_BOARD_SKINS, looks = NO_LOOKS, view, onViewChange, picker, onTap, arrows, onHold, holdable, onUnavailable, focus, tilts, keyFocus = null, orientation = 'white', gameId, ply }: Board3DProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const flatRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BoardScene | null>(null);
  /** This board's look (look3d.ts): frame, table and tall things. */
  const lookRef = useRef<Look | null>(null);
  /** Redraw the 3D view until this time, even if nothing seems to move (a new position, skin or size). */
  const dirtyUntil = useRef(0);
  /** Tall things rising out of the table: cell to start time (performance.now). */
  const rising = useRef(new Map<number, number>());
  /** Tall things sinking into the table as they go (onRemove): freed when they are down. */
  const sinking = useRef<{ thing: TallThing; from: number; start: number; dispose: () => void }[]>([]);
  /** The game and move number the tall things were last updated for. */
  const shownGame = useRef<ShownGame | null>(null);
  /** Squares that held a tall thing that rises (not a counter) after the last update; null until the board's first position. */
  const tallSeen = useRef<Set<string> | null>(null);
  /** Walls, hedges and the rest follow the squares: new ones rise, ones that go sink. */
  const syncTall = (views: SquareView[]) => {
    // A new game or a step back is a fresh start: what stands there just stands.
    // From the latest props, so the dev hook (made once) never uses an old game.
    const now = { gameId: latest.current.gameId, ply: latest.current.ply };
    if (isFreshStart(shownGame.current, now)) tallSeen.current = null;
    shownGame.current = now;
    // A tall thing that goes sinks back into the table (Reduce Motion: it goes at once).
    lookRef.current?.updateTall(views, {
      onRemove: (thing, dispose) => {
        if (prefersCalm()) dispose();
        else sinking.current.push({ thing, from: thing.object.scale.y, start: performance.now(), dispose });
      },
    });
    // A wall, hedge, vent rim or plinth that appears mid-game rises out of the table.
    // Ones already there on the first position just stand; Reduce Motion: they appear.
    const layer = lookRef.current?.tall;
    if (layer) {
      const things = layer.all().map(t => ({ cell: t.cell, kind: t.kind, square: views[t.cell]?.square ?? '' }));
      const fresh = risingCells(tallSeen.current, things, RISES);
      tallSeen.current = risenSquares(things, RISES);
      if (!prefersCalm()) for (const cell of fresh) startRise(cell);
    }
  };
  /** Starts a tall thing rising out of the table from nothing. */
  const startRise = (cell: number) => {
    const thing = lookRef.current?.tall.get(cell);
    if (!thing) return;
    thing.setGrow(0);
    rising.current.set(cell, performance.now());
  };
  /** Degrees the camera still owes a board that just turned round; the frame loop takes it and glides back. */
  const turnKick = useRef(0);
  const shownOrientation = useRef(orientation);
  const latest = useRef({ showCoordinates, views, skins, looks, onScene, view, onViewChange, onTap, arrows, onHold, holdable, onUnavailable, focus, keyFocus, tilts: tilts ?? TILTS, gameId, ply });
  latest.current = { showCoordinates, views, skins, looks, onScene, view, onViewChange, onTap, arrows, onHold, holdable, onUnavailable, focus, keyFocus, tilts: tilts ?? TILTS, gameId, ply };

  useEffect(() => {
    const wrap = wrapRef.current;
    const flat = flatRef.current;
    if (!wrap || !flat) return;

    // The 3D view. No WebGL (blocked, an old phone, too many contexts): the flat board instead.
    let renderer: THREE.WebGLRenderer;
    // Ask first: three.js logs errors when it cannot make a context (#936).
    if (!webglAvailable()) {
      latest.current.onUnavailable?.();
      return;
    }
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      latest.current.onUnavailable?.();
      return;
    }

    // The flat board, drawn off screen on a plain 2D canvas: three copies it to the GPU
    // as a picture. (Reading a WebGL canvas from another WebGL context stalls on phones.)
    const flatScene = new BoardScene();
    const game = new Phaser.Game({
      type: Phaser.CANVAS,
      parent: flat,
      width: CELL * files,
      height: CELL * ranks,
      transparent: true,
      banner: false,
      scale: { mode: Phaser.Scale.NONE },
      scene: flatScene,
    });
    sceneRef.current = flatScene;
    flatScene.setThreeD(true);
    // Thin marks on squares drawn thicker for a tilted board (look3d.ts).
    flatScene.setTiltLook(TILTED_LOOK);
    flatScene.setSkins(latest.current.skins);
    flatScene.setLooks(latest.current.looks);
    flatScene.setBoard(latest.current.views, files);
    latest.current.onScene?.(flatScene);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = styles.canvas;
    wrap.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);

    const top = new THREE.CanvasTexture(game.canvas);
    top.colorSpace = THREE.SRGBColorSpace;
    top.anisotropy = renderer.capabilities.getMaxAnisotropy();
    top.minFilter = THREE.LinearFilter;
    top.generateMipmaps = false;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(files, ranks), new THREE.MeshBasicMaterial({ map: top }));
    const wash = candlelight(board.material);
    board.rotation.x = -Math.PI / 2;
    scene.add(board);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const shadows = new THREE.Mesh(board.geometry, new THREE.ShadowMaterial({
      color: 0x170e1b, transparent: true, opacity: 0.68, depthWrite: false,
    }));
    shadows.rotation.x = board.rotation.x;
    shadows.position.y = .001;
    shadows.receiveShadow = true;
    scene.add(shadows);
    // The wooden frame and the table under the squares (look3d.ts).
    const look = buildLook(scene, { files, ranks });
    lookRef.current = look;
    // Tall things leave the flat picture only once the look stands them up itself.
    flatScene.setStandUp(look.standsUp);
    look.setLooks(latest.current.looks);
    look.updateTall(latest.current.views);

    // Arrows lie on the table, under the standing pieces.
    const arrowCanvas = document.createElement('canvas');
    arrowCanvas.width = CELL * files;
    arrowCanvas.height = CELL * ranks;
    const arrowTex = new THREE.CanvasTexture(arrowCanvas);
    arrowTex.colorSpace = THREE.SRGBColorSpace;
    arrowTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const arrowPlane = new THREE.Mesh(new THREE.PlaneGeometry(files, ranks), new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, depthWrite: false }));
    arrowPlane.rotation.x = -Math.PI / 2;
    arrowPlane.position.y = 0.004;
    arrowPlane.visible = false;
    scene.add(arrowPlane);

    // Keyboard focus ring: the flat board's two bands (cream outside, navy inside) lying on the
    // tile, under the pieces, so it never covers one. A square frame cut from a shape with a hole.
    const frameBand = (outer: number, inner: number, color: string) => {
      const shape = new THREE.Shape();
      shape.moveTo(-outer, -outer).lineTo(outer, -outer).lineTo(outer, outer).lineTo(-outer, outer).lineTo(-outer, -outer);
      const hole = new THREE.Path();
      hole.moveTo(-inner, -inner).lineTo(-inner, inner).lineTo(inner, inner).lineTo(inner, -inner).lineTo(-inner, -inner);
      shape.holes.push(hole);
      // Opaque: three.js draws every opaque thing before any transparent one, so the standing
      // pieces and their shadows (transparent) always draw over the ring. No depth write, so it hides nothing.
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color, depthWrite: false }));
      mesh.rotation.x = -Math.PI / 2;
      return mesh;
    };
    const focusRing = new THREE.Group();
    focusRing.add(frameBand(0.5, 0.5 - FOCUS_BAND, '#fff8f0'), frameBand(0.5 - FOCUS_BAND, 0.5 - 2 * FOCUS_BAND, '#10253f'));
    focusRing.position.y = 0.006;
    focusRing.visible = false;
    // After the table top among the opaque things (it is 0); the pieces come later anyway.
    focusRing.traverse(o => (o.renderOrder = 1));
    scene.add(focusRing);
    let lastFocusKey = '';
    const syncFocusRing = (): boolean => {
      const cell = latest.current.keyFocus;
      const key = cell === null || cell === undefined ? '' : String(cell);
      if (key === lastFocusKey) return false;
      lastFocusKey = key;
      focusRing.visible = key !== '';
      if (key !== '') {
        const c = cellToWorld(Number(key), files, ranks);
        focusRing.position.x = c.x;
        focusRing.position.z = c.z;
      }
      return true;
    };
    let arrowKey = '';
    /** True when the arrows changed and were drawn again. */
    const syncArrows = (): boolean => {
      const list = latest.current.arrows ?? [];
      const squares = latest.current.views.map(v => v.square);
      const key = JSON.stringify(list) + squares.join(',');
      if (key === arrowKey) return false;
      arrowKey = key;
      drawArrows(arrowCanvas, list, squares, files);
      arrowPlane.visible = list.length > 0;
      arrowTex.needsUpdate = true;
      return true;
    };

    // The board's hit squares sit over their squares on screen, so tooltips (and
    // tutorial spotlights) line up with the tilted board. They take no pointer events.
    const boardEl = wrap.parentElement;
    const layoutSquares = () => {
      if (!boardEl) return;
      const els = new Map<string, HTMLElement>();
      for (const el of boardEl.querySelectorAll<HTMLElement>(':scope > [data-square]')) els.set(el.dataset.square ?? '', el);
      latest.current.views.forEach((v, cell) => {
        const el = els.get(v.square);
        if (!el) return;
        const cx = (cell % files) - files / 2;
        const cz = Math.floor(cell / files) - ranks / 2;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const [ox, oz] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          ndc.set(cx + ox, 0, cz + oz).project(camera);
          const px = ((ndc.x + 1) / 2) * size.w;
          const py = ((1 - ndc.y) / 2) * size.h;
          minX = Math.min(minX, px);
          maxX = Math.max(maxX, px);
          minY = Math.min(minY, py);
          maxY = Math.max(maxY, py);
        }
        // Kept inside the 3D view: squares outside a focused half (2v1 on a phone) would
        // otherwise widen the page. One fully outside shrinks to nothing at the edge.
        minX = Math.min(Math.max(minX, 0), size.w);
        maxX = Math.min(Math.max(maxX, 0), size.w);
        minY = Math.min(Math.max(minY, 0), size.h);
        maxY = Math.min(Math.max(maxY, 0), size.h);
        el.style.setProperty('--sq-x', `${minX.toFixed(1)}px`);
        el.style.setProperty('--sq-y', `${minY.toFixed(1)}px`);
        el.style.setProperty('--sq-w', `${(maxX - minX).toFixed(1)}px`);
        el.style.setProperty('--sq-h', `${(maxY - minY).toFixed(1)}px`);
      });
    };

    // File and rank labels sit beside the board and turn with it. Each faces the
    // camera, so a tilt never squashes it (flat labels washed out at 55°).
    const labelMeshes: THREE.Sprite[] = [];
    let labelKey = '';
    const syncLabels = () => {
      const squares = latest.current.views.map(v => v.square);
      const key = latest.current.showCoordinates ? squares.join(',') : 'hidden';
      if (key === labelKey) return;
      labelKey = key;
      for (const m of labelMeshes) {
        scene.remove(m);
        m.material.map?.dispose();
        m.material.dispose();
      }
      labelMeshes.length = 0;
      if (!latest.current.showCoordinates) return;
      for (const l of edgeLabels(squares, files, ranks)) {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(l.text), transparent: true, depthWrite: false, depthTest: false }));
        sprite.position.set(l.x, 0, l.z);
        sprite.scale.set(LABEL, LABEL, 1);
        sprite.renderOrder = 2;
        scene.add(sprite);
        labelMeshes.push(sprite);
      }
    };

    // Standing pieces, mirrored from the flat board's sprites.
    const set = tableSet(scene);
    type Stand = { model?: THREE.Mesh; sprite: THREE.Sprite; shadow: THREE.Mesh; pawn?: boolean; source: unknown; cup: boolean; trailAt: number };
    /** Revealed cups lifting off: a copy of the cup's picture that rises and fades, then is freed. */
    const cupGhosts: { sprite: THREE.Sprite; at: THREE.Vector3; h: number; a0: number; made: number; born: number | null }[] = [];
    const liftCup = (from: THREE.Sprite) => {
      // A hidden or faded cup has nothing to lift.
      if (!from.visible || from.material.opacity < 0.05) return;
      const material = from.material.clone();
      // Its own copy of the cup's frame, so the piece's next frame does not move it.
      material.map = from.material.map?.clone() ?? null;
      const ghost = new THREE.Sprite(material);
      ghost.center.copy(from.center);
      ghost.position.copy(from.position);
      ghost.scale.copy(from.scale);
      // Drawn after the pieces (renderOrder 2): it starts exactly over the revealed piece and must cover it.
      ghost.renderOrder = 3;
      scene.add(ghost);
      cupGhosts.push({ sprite: ghost, at: from.position.clone(), h: from.scale.y, a0: from.material.opacity, made: performance.now(), born: null });
    };
    /** Moves the lifting cups; true while any is up (so the frame is drawn, the last one included). */
    const liftUp = new THREE.Vector3();
    const stepCups = (now: number): boolean => {
      const busy = cupGhosts.length > 0;
      // Up the screen, not up from the table: the piece is a picture facing the camera,
      // so this is the way that clears its top at any tilt.
      if (busy) liftUp.setFromMatrixColumn(camera.matrixWorld, 1);
      for (let i = cupGhosts.length - 1; i >= 0; i--) {
        const g = cupGhosts[i]!;
        // Attacked: the cup stays put until the attacker lands (at most CUP_WAIT_MS), then lifts.
        if (g.born === null) {
          if (!prefersCalm() && flatScene.piecesMoving() && now - g.made < CUP_WAIT_MS * motionScale()) continue;
          g.born = now;
        }
        const t = prefersCalm() ? 1 : Math.min(1, (now - g.born) / (CUP_LIFT_MS * motionScale()));
        // Lifts off fast and clears the piece's top by 40% of the time (1.4 picture heights
        // at the end, ease out), solid until then; then it fades out above the piece.
        g.sprite.position.copy(g.at).addScaledVector(liftUp, 1.4 * g.h * (1 - (1 - t) ** 3));
        g.sprite.material.opacity = g.a0 * (t < 0.4 ? 1 : 1 - (t - 0.4) / 0.6);
        if (t >= 1) {
          scene.remove(g.sprite);
          g.sprite.material.map?.dispose();
          g.sprite.material.dispose();
          cupGhosts.splice(i, 1);
        }
      }
      return busy;
    };
    const stands = new Map<Phaser.GameObjects.Image, Stand>();
    const bases = new WeakMap<object, THREE.Texture>();
    const baseList: THREE.Texture[] = [];
    const shadowGeo = new THREE.PlaneGeometry(.86, .76);
    const pad = document.createElement('canvas');
    pad.width = pad.height = 64;
    const ink = pad.getContext('2d')!;
    const shade = ink.createRadialGradient(32,32,0,32,32,32);
    shade.addColorStop(0, '#08040cff');
    shade.addColorStop(.55, '#08040ceb');
    shade.addColorStop(.73, '#0a040d55');
    shade.addColorStop(1, '#0a040d00');
    ink.fillStyle = shade;
    ink.fillRect(0,0,64,64);
    const shadowMap = new THREE.CanvasTexture(pad);
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: 0.85, depthWrite: false });
    const baseFor = (image: HTMLImageElement | HTMLCanvasElement): THREE.Texture => {
      let base = bases.get(image);
      if (!base) {
        base = image instanceof HTMLCanvasElement ? new THREE.CanvasTexture(image) : new THREE.Texture(image);
        base.colorSpace = THREE.SRGBColorSpace;
        base.needsUpdate = true;
        bases.set(image, base);
        baseList.push(base);
      }
      return base;
    };
    /** Mirrors the sprites and returns a fingerprint of how they look, so a still board is not redrawn. */
    const toCamera = new THREE.Vector3();
    let badgeAim = '';
    // Set the opening ranks down in a short wave. The movement is purely
    // visual so an immediate first move can take over without a delay.
    let entranceStart: number | undefined;
    let arriving = false;
    const syncStands = (now: number): string => {
      const opening = latest.current.ply === 1 && !prefersCalm();
      arriving = false;
      let print = '';
      const seen = new Set<Phaser.GameObjects.Image>();
      const standing = cur.tilt > 12;
      // Overhead symbols sit at the square centre. Ease sprite-only sets
      // back to their foot pivot as the table turns upright.
      const pivot = .5 + (FOOT - .5) * Math.min(1, Math.max(0, (cur.tilt - 12) / 23));
      // Pieces standing still on a square: their sneeze and infected-reach badges stand beside them (look3d).
      const still = new Map<number, StillPiece>();
      for (const img of flatScene.standingSprites()) {
        if (!img.active) continue;
        seen.add(img);
        const source = img.texture.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
        let stand = stands.get(img);
        // Shell Game: a cup that has just turned into its real piece lifts off and fades.
        // Only after the flat board has already swapped the picture, so nothing shows early.
        const cup = isCupTexture(img.texture.key);
        if (stand && stand.cup && !cup && !prefersCalm()) {
          // Only a real reveal: not the mover's own cups showing their piece (pass and
          // play turns the board to each side), and not a cup turning into a mask.
          const view = flatScene.viewAt(Math.floor(img.y / CELL) * files + Math.floor(img.x / CELL));
          if (isCupReveal(view)) liftCup(stand.sprite);
        }
        if (stand) stand.cup = cup;
        if (!stand || stand.source !== source) {
          if (stand) {
            scene.remove(stand.sprite, stand.shadow);
            if (stand.model) scene.remove(stand.model);
            stand.sprite.material.map?.dispose();
            stand.sprite.material.dispose();
          }
          const map = baseFor(source).clone();
          const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
          const shadow = new THREE.Mesh(shadowGeo, shadowMat);
          shadow.rotation.x = -Math.PI / 2;
          shadow.renderOrder = -1;
          scene.add(sprite, shadow);
          stand = { sprite, shadow, source, cup, trailAt: 0 };
          const spec = classicPiece(img.texture.key);
          if (spec) {
            stand.model = set.make(spec.kind, spec.white);
            stand.pawn = spec.kind === 'pawn';
            stand.model.rotation.y = spec.white ? 0 : Math.PI;
            scene.add(stand.model);
          }
          stands.set(img, stand);
        }
        // The flat board hides pieces from its own picture; three draws them.
        flatScene.cameras.main.ignore(img);
        const { sprite, shadow } = stand;
        sprite.center.y = pivot;
        const frame = img.frame;
        const map = sprite.material.map!;
        const w = frame.source.width;
        const h = frame.source.height;
        const flipX = img.flipX ? -1 : 1;
        map.repeat.set((frame.cutWidth / w) * flipX, frame.cutHeight / h);
        map.offset.set(frame.cutX / w + (img.flipX ? frame.cutWidth / w : 0), 1 - (frame.cutY + frame.cutHeight) / h);
        const lift = Math.max(0, Number(img.getData(LIFT_KEY)) || 0);
        const at = sceneToGround(img.x, img.y, files, ranks, CELL);
        const held = img.depth >= HELD_DEPTH;
        // Motion hook: a flat-board tween on the sprite's 'lift3d' data (in squares)
        // raises the piece off the table: a hop's arc, a knight's jump, a YEET throw.
        // Standing on something tall (the statue's plinth) lifts it to that thing's top (look3d.ts).
        // The flat board draws the statue a little up its square; on the plinth it stands centred.
        const standCell = held ? null : groundToCell(at.x, at.z, files, ranks);
        const standOn = standCell === null ? 0 : look.standHeight(standCell);
        const spot = standOn > 0 && standCell !== null ? cellToWorld(standCell, files, ranks) : at;
        sprite.position.set(spot.x, (held ? HELD_Y : 0) + lift + standOn, spot.z);
        // Pieces shrink a little as the board tilts (15% at the steepest), so a back
        // rank piece still shows over the piece in front of it.
        const shrink = 1 - 0.15 * Math.min(1, Math.max(0, cur.tilt / Math.max(...latest.current.tilts)));
        sprite.scale.set((img.displayWidth / CELL) * shrink, (img.displayHeight / CELL) * shrink, 1);
        sprite.material.rotation = -img.rotation;
        sprite.material.opacity = img.alpha;
        sprite.visible = img.visible && img.alpha > 0.01;
        print += `${lift},${img.x},${img.y},${frame.name},${img.texture.key},${img.alpha},${sprite.visible},${img.depth},${img.displayWidth},${img.rotation};`;
        sprite.userData.cell = groundToCell(at.x, at.z, files, ranks);
        // Pieces come first in standingSprites, so a piece wins its cell over a Gerald or the statue.
        if (standCell !== null && lift < 0.01 && sprite.visible && !still.has(standCell)) {
          const centre = cellToWorld(standCell, files, ranks);
          if (Math.abs(spot.x - centre.x) < 0.04 && Math.abs(spot.z - centre.z) < 0.04) {
            // The head: the picture's top less a little, so the badge sits beside it, not above.
            still.set(standCell, { x: spot.x, z: spot.z, headY: sprite.position.y + sprite.scale.y * (1 - pivot) - 0.16 });
          }
        }
        shadow.position.set(spot.x, standOn + 0.003, spot.z);
        // The shadow stays on what it stands on and shrinks as the piece rises.
        const shadowSize = 1 / (1 + lift * 1.6);
        shadow.scale.set(shadowSize, shadowSize, 1);
        // A thrown piece leaves a short gold trail along its arc, so the throw reads even on a still.
        // One puff per 16 ms at most, so a 120 Hz screen makes no more than a 60 Hz one.
        if (img.getData(TRAIL_KEY) && lift > 0.05 && sprite.visible && performance.now() - stand.trailAt >= 16) {
          stand.trailAt = performance.now();
          trailAt(spot.x, standOn + lift + sprite.scale.y * 0.35, spot.z);
        }
        shadow.visible = sprite.visible && standing;
        // Keep the exact Phaser motion and visibility (including fog and
        // captures). The overhead preset uses the unambiguous flat symbols.
        if (stand.model) {
          const model = stand.model;
          model.visible = sprite.visible && standing;
          if (model.visible) {
            sprite.visible = false;
            model.userData.cell = sprite.userData.cell;
            model.position.copy(sprite.position);
            if (opening && !held) {
              entranceStart ??= now;
              const delay = Math.abs(spot.x) * 32 + (Math.abs(spot.z) < 3 ? 65 : 0);
              const t = Math.max(0, ((now - entranceStart) / motionScale() - delay) / 325);
              if (t < 1) {
                arriving = true;
                model.position.y += t < 0.7 ? 0.64 * (1 - (t / 0.7) ** 2) : 0.075 * Math.sin(Math.PI * (t - 0.7) / 0.3);
              }
            }
            model.rotation.z = -img.rotation;
            // Keep both ranks legible at the lower camera presets.
            const size = .947 * img.displayWidth / (CELL * .8) * Math.sqrt(img.alpha);
            const foreshortening = Math.min(1, (stand.pawn ? 49 : 41) / cur.tilt);
            model.scale.set(size, size * foreshortening, size);
            // Tight contact under the foot, separate from the cast shadow.
            // Compensate for the sprite's oval pad to keep this disk round.
            const diameter = (stand.pawn ? 1.03 : 1.24) * size * shadowSize;
            shadow.scale.set(diameter / .86, diameter / .76, 1);
            shadow.position.x += .024;
            shadow.position.z -= .018;
          }
        }
      }
      for (const [img, stand] of stands) {
        if (seen.has(img)) continue;
        scene.remove(stand.sprite, stand.shadow);
        if (stand.model) scene.remove(stand.model);
        stand.sprite.material.map?.dispose();
        stand.sprite.material.dispose();
        stands.delete(img);
      }
      camera.getWorldDirection(toCamera).negate();
      print += look.tall.placePieceBadges(still, toCamera);
      // The camera moves after this in the frame: its direction goes in the view key (a redraw, not a
      // new table picture), so the next frame redraws the badges once it has moved (a Reduce Motion
      // turn jumps in one frame).
      badgeAim = toCamera.toArray().map(v => v.toFixed(3)).join(',');
      return print;
    };

    // Card event bits that fly up off the table (mine debris, lava embers). The flat
    // board still draws the flash lying on the table; these are the part that stands up.
    type Bit = { sprite: THREE.Sprite; vx: number; vy: number; vz: number; spin: number; born: number; life: number; falls: boolean; rate: number };
    const bits: Bit[] = [];
    const bitMats = new Map<number, THREE.SpriteMaterial>();
    const bitMat = (color: number) => {
      let m = bitMats.get(color);
      if (!m) {
        m = new THREE.SpriteMaterial({ color, transparent: true, depthWrite: false });
        bitMats.set(color, m);
      }
      return m;
    };
    const GRAVITY = 9;
    flatScene.onFx3d = (fx: Fx3D) => {
      const at = sceneToGround(fx.x, fx.y, files, ranks, CELL);
      const now = performance.now();
      const debris = fx.kind === 'debris';
      const count = debris ? 16 : 10;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const out = debris ? 1 + Math.random() * 0.6 : 0.2 + Math.random() * 0.25;
        // Each bit fades on its own, so it gets its own copy of its colour's material.
        const sprite = new THREE.Sprite(bitMat(fx.colors[i % fx.colors.length]).clone());
        const size = debris ? 0.11 + Math.random() * 0.05 : 0.08 + Math.random() * 0.04;
        sprite.scale.set(size*.43, size*1.6, 1);
        sprite.position.set(at.x, 0.05, at.z);
        scene.add(sprite);
        bits.push({
          sprite,
          vx: Math.cos(a) * out,
          vz: Math.sin(a) * out,
          // Debris bursts up and falls back; embers float up and fade.
          vy: debris ? 3 + Math.random() * 0.8 : 1.3 + Math.random() * 0.6,
          spin: (Math.random() - 0.5) * 12,
          born: now,
          life: (debris ? 460 : 520) * motionScale(),
          falls: debris,
          // Animation Speed: the whole flight runs slower or faster, not just shorter or longer.
          rate: 1 / motionScale(),
        });
      }
    };
    const stepBits = (now: number, dt: number) => {
      const s = Math.min(dt, 50) / 1000;
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i];
        const t = (now - b.born) / b.life;
        const mat = b.sprite.material;
        if (t >= 1) {
          scene.remove(b.sprite);
          mat.dispose();
          bits.splice(i, 1);
          continue;
        }
        const step = s * b.rate;
        if (b.falls) b.vy -= GRAVITY * step;
        b.sprite.position.x += b.vx * step;
        b.sprite.position.z += b.vz * step;
        b.sprite.position.y = Math.max(0.01, b.sprite.position.y + b.vy * step);
        mat.rotation += b.spin * step;
        mat.opacity = (b.vy === 0 && b.vx === 0 ? 0.75 : 1) * (1 - t * t);
      }
    };

    /** One puff of a thrown piece's trail: it stays where the piece passed and fades. */
    const TRAIL_GOLD = 0xc8973a;
    const trailAt = (x: number, y: number, z: number) => {
      const sprite = new THREE.Sprite(bitMat(TRAIL_GOLD).clone());
      sprite.scale.set(0.1, 0.1, 1);
      sprite.position.set(x, y, z);
      scene.add(sprite);
      bits.push({ sprite, vx: 0, vy: 0, vz: 0, spin: 0, born: performance.now(), life: 240 * motionScale(), falls: false, rate: 1 / motionScale() });
    };

    // Camera: glides to the resting view, or follows a drag.
    const cur: View3D = { ...latest.current.view };
    let dragView: View3D | null = null;
    let size = { w: 1, h: 1 };
    /**
     * The part of the board the camera fits: all of it, or the focused files (2v1 on a phone).
     * Where the board really ends, the whole wooden frame stays in view (FRAME_BAND, look3d.ts):
     * its top corners, and its bottom corners, since a tilted board shows its near side whichever
     * way it is turned.
     */
    const fitPointsFor = (focus: { from: number; to: number } | undefined) => {
      const left = (focus ? focus.from : 0) - files / 2;
      const right = (focus ? focus.to : files) - files / 2;
      const ml = !focus || focus.from === 0 ? FRAME_BAND : 0;
      const mr = !focus || focus.to === files ? FRAME_BAND : 0;
      const far = -ranks / 2 - FRAME_BAND;
      const near = ranks / 2 + FRAME_BAND;
      return [
        new THREE.Vector3(left - ml, 0, far),
        new THREE.Vector3(right + mr, 0, far),
        new THREE.Vector3(left - ml, 0, near),
        new THREE.Vector3(right + mr, 0, near),
        new THREE.Vector3(left - ml, -FRAME_DEPTH, far),
        new THREE.Vector3(right + mr, -FRAME_DEPTH, far),
        new THREE.Vector3(left - ml, -FRAME_DEPTH, near),
        new THREE.Vector3(right + mr, -FRAME_DEPTH, near),
        // Far pieces' heads.
        new THREE.Vector3(left, 0.8, -ranks / 2),
        new THREE.Vector3(right, 0.8, -ranks / 2),
        new THREE.Vector3(left, 0.8, ranks / 2),
        new THREE.Vector3(right, 0.8, ranks / 2),
      ];
    };
    const ndc = new THREE.Vector3();
    const target = new THREE.Vector3();
    const place = (v: View3D) => {
      const dir = cameraDirection(v);
      const up = screenUp(v);
      camera.up.set(up.x, 0, up.z);
      camera.aspect = size.w / size.h;
      let dist = 22;
      target.set(0, 0, 0);
      const right = new THREE.Vector3();
      const camUp = new THREE.Vector3();
      for (let i = 0; i < 6; i++) {
        camera.position.set(target.x + dir.x * dist, target.y + dir.y * dist, target.z + dir.z * dist);
        camera.lookAt(target);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const p of fitPointsFor(latest.current.focus)) {
          ndc.copy(p).project(camera);
          minX = Math.min(minX, ndc.x);
          maxX = Math.max(maxX, ndc.x);
          minY = Math.min(minY, ndc.y);
          maxY = Math.max(maxY, ndc.y);
        }
        const halfH = dist * Math.tan((FOV * Math.PI) / 360);
        const halfW = halfH * camera.aspect;
        right.setFromMatrixColumn(camera.matrixWorld, 0);
        camUp.setFromMatrixColumn(camera.matrixWorld, 1);
        target.addScaledVector(right, ((minX + maxX) / 2) * halfW).addScaledVector(camUp, ((minY + maxY) / 2) * halfH);
        dist *= Math.max((maxX - minX) / 2, (maxY - minY) / 2) / 0.97;
      }
      camera.position.set(target.x + dir.x * dist, target.y + dir.y * dist, target.z + dir.z * dist);
      // A narrow lens puts the camera far away: keep near and far close around the board, or
      // the depth buffer runs out of precision and the table shows through the squares.
      const reach = Math.max(files, ranks) + 4;
      camera.near = Math.max(0.1, dist - reach);
      camera.far = dist + reach;
      camera.updateProjectionMatrix();
      camera.lookAt(target);
      camera.updateMatrixWorld();
      // The far side's labels would sit among the back rank's pieces: only the near and side labels show.
      for (const m of labelMeshes) m.visible = labelShows(m.position.x, m.position.z, v, files, ranks);
    };

    const renderTable = () => {
      const ice = latest.current.views.some(v => v.isFrozenZone);
      const harbour = latest.current.skins.board === DEFAULT_BOARD_SKINS.board;
      wash.set(harbour ? Math.min(cur.tilt / 35, 1) : 0, ice ? 1 : 0);
      set.light(ice);
      renderer.render(scene, camera);
    };
    let drawn = false;
    const resize = () => {
      const r = wrap.getBoundingClientRect();
      const w = Math.max(1, r.width);
      const h = Math.max(1, r.height);
      if (w === size.w && h === size.h) return;
      size = { w, h };
      renderer.setSize(size.w, size.h, false);
      dirtyUntil.current = performance.now() + 300;
      // A new size clears the picture. Draw it again now, before this frame paints,
      // or the board shows blank for one frame.
      if (drawn) {
        place(cur);
        layoutSquares();
        renderTable();
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let last = performance.now();
    let renders = 0;
    let lastPrint = '';
    let lastView = '';
    /** Grows each rising tall thing and lowers each sinking one; true while any moved this frame (so the frame is drawn). */
    const stepRise = (now: number): boolean => {
      const sinks = sinking.current;
      // Drawn on the frame a sink ends too, so the thing is seen gone.
      const sank = sinks.length > 0;
      for (let i = sinks.length - 1; i >= 0; i--) {
        const sink = sinks[i]!;
        const t = prefersCalm() ? 1 : Math.min(1, (now - sink.start) / (SINK_MS * motionScale()));
        // Ease in: it settles, then drops out of sight.
        sink.thing.setGrow(sink.from * (1 - t * t));
        if (t >= 1) {
          sink.dispose();
          sinks.splice(i, 1);
        }
      }
      const layer = lookRef.current?.tall;
      if (!layer || rising.current.size === 0) return sank;
      for (const [cell, start] of rising.current) {
        const thing = layer.get(cell);
        const t = prefersCalm() ? 1 : Math.min(1, (now - start) / (RISE_MS * motionScale()));
        // Ease out: it shoots up, then settles.
        thing?.setGrow(1 - (1 - t) ** 3);
        if (!thing || t >= 1) rising.current.delete(cell);
      }
      return true;
    };
    let lastLayout = '';
    let uploads: TableUpload = { flashTick: false, tableStale: false };
    const frame = () => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      syncLabels();

      // Both run every frame (no short cut), so neither waits a frame on the other.
      const ringChanged = syncFocusRing();
      const arrowsChanged = syncArrows() || ringChanged;
      if (dragView) {
        cur.azimuth = dragView.azimuth;
        cur.tilt = dragView.tilt;
        // A turn during a drag is not glided: the player is turning the board by hand.
        turnKick.current = 0;
      } else {
        const goal = latest.current.view;
        // The board just turned round: the table top flipped at once, so the camera
        // jumps the same half turn (nothing seems to move) and glides back to its rest,
        // the short way (two quick flips never spin it round).
        if (turnKick.current) {
          cur.azimuth = goal.azimuth + wrapDegrees(cur.azimuth + turnKick.current - goal.azimuth);
          turnKick.current = 0;
        }
        if (prefersCalm()) {
          cur.azimuth = goal.azimuth;
          cur.tilt = goal.tilt;
        } else {
          // Animation Speed scales the glide too (Settings).
          const k = 1 - Math.exp(-dt / (GLIDE_MS * motionScale()));
          cur.azimuth += (goal.azimuth - cur.azimuth) * k;
          cur.tilt += (goal.tilt - cur.tilt) * k;
          if (Math.abs(goal.azimuth - cur.azimuth) < 0.05) cur.azimuth = goal.azimuth;
          if (Math.abs(goal.tilt - cur.tilt) < 0.05) cur.tilt = goal.tilt;
        }
      }
      const wasArriving = arriving;
      const print = syncStands(now);
      const rose = stepRise(now);
      const growing = stepCups(now) || rose;
      // Only redraw when something changed: pieces, camera, a running animation, or a fresh position.
      const focus = latest.current.focus;
      const viewKey = `${labelKey},${cur.azimuth},${cur.tilt},${focus ? `${focus.from}-${focus.to}` : 'all'},${badgeAim}`;
      // The table top picture is sent to the GPU only when the flat board changed: a fresh
      // position at once, a flash or fade on the table every other frame (sending it is the
      // costliest step on a phone, and a half-second flash reads the same at 30 fps), and
      // once more after it ends so its last frame is never left behind. Flying bits and the
      // camera need no new picture. A piece change still sends one: a redraw after a piece
      // image loads swaps a glyph drawn on the table for a standing sprite.
      const fresh = now < dirtyUntil.current || print !== lastPrint;
      const decided = tableUpload(uploads, fresh, flatScene.isAnimating());
      uploads = decided.next;
      const upload = decided.upload;
      const flying = bits.length > 0;
      if (flying) stepBits(now, dt);
      if (!arriving && !wasArriving && !upload && !flying && !growing && !arrowsChanged && print === lastPrint && viewKey === lastView) return;
      lastPrint = print;
      lastView = viewKey;
      place(cur);
      // Hit squares follow the camera (and a new board order, when it flips).
      const layoutKey = `${viewKey},${size.w}x${size.h},${latest.current.views[0]?.square}`;
      if (layoutKey !== lastLayout) {
        lastLayout = layoutKey;
        layoutSquares();
      }
      if (upload) top.needsUpdate = true;
      renderTable();
      renders++;
      drawn = true;
    };
    // Draw right after the flat board draws, so the table top is never a frame behind.
    game.events.on(Phaser.Core.Events.POST_RENDER, frame);

    // Picking: where a tap lands on the table, with pieces' pictures standing up.
    const raycaster = new THREE.Raycaster();
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    const groundAt = (clientX: number, clientY: number): THREE.Vector3 | null => {
      const r = renderer.domElement.getBoundingClientRect();
      const p = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(p, camera);
      return raycaster.ray.intersectPlane(ground, hit);
    };
    const cellAt = (clientX: number, clientY: number, pieces: boolean): number | null => {
      const g = groundAt(clientX, clientY);
      const groundCell = g ? groundToCell(g.x, g.z, files, ranks) : null;
      if (!pieces) return groundCell;
      const sprites = [...stands.values()].map(s => s.model?.visible ? s.model : s.sprite).filter(s => s.visible);
      // A highlighted destination or occupied square wins over a nearer piece's head.
      if (groundCell !== null && flatScene.viewAt(groundCell)?.isLegalTarget) return groundCell;
      if (groundCell !== null && sprites.some(s => s.userData.cell === groundCell)) return groundCell;
      // Otherwise a piece's picture (its head can stand over an empty square behind it), then the table.
      const r = renderer.domElement.getBoundingClientRect();
      raycaster.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera);
      for (const h of raycaster.intersectObjects(sprites, false)) {
        if (h.object instanceof THREE.Mesh && typeof h.object.userData.cell === 'number') return h.object.userData.cell;
        // Only the opaque middle of the picture counts, not its empty corners.
        if (h.uv && Math.abs(h.uv.x - 0.5) < 0.3 && h.uv.y > FOOT && h.uv.y < 0.85 && typeof h.object.userData.cell === 'number') return h.object.userData.cell;
      }
      return groundCell;
    };
    picker.current = {
      // During a drag the held piece is under the finger, so only the table counts.
      cellAt: (x, y) => cellAt(x, y, false),
      pickAt: (x, y) => cellAt(x, y, true),
      toScene: (x, y) => {
        const g = groundAt(x, y);
        return g ? groundToScene(g.x, g.z, files, ranks, CELL) : { x: 0, y: 0 };
      },
    };

    // Press on the board: a tap picks the square, and a drag on a piece you can lift is the
    // board's own drag code. Press off the board (the space around it) and drag: the board turns.
    // Only the 3D view blocks page scroll and pinch (touch-action in its CSS); the frame and the
    // bar under the board still scroll the page.
    const canvas = renderer.domElement;
    /** Ends the gesture in progress, if any (also on unmount). */
    let endGesture: (() => void) | null = null;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      endGesture?.();
      const start = { id: e.pointerId, x: e.clientX, y: e.clientY, type: e.pointerType };
      const cell = cellAt(e.clientX, e.clientY, true);
      const offBoard = cell === null;
      let turning = false;
      /** Travelled past the tap threshold at some point, even if it came back. */
      let moved = false;
      // Touch: hold to read the square. A hold never counts as a tap.
      let held = false;
      const holdTimer = cell !== null && e.pointerType !== 'mouse' && (latest.current.holdable?.(cell) ?? true)
        ? window.setTimeout(() => {
            held = true;
            latest.current.onHold?.(cell);
          }, HOLD_MS)
        : null;
      const letGo = () => {
        if (holdTimer !== null) window.clearTimeout(holdTimer);
        if (held) latest.current.onHold?.(null);
      };
      const from = { ...cur };
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== start.id) return;
        const dx = ev.clientX - start.x;
        const dy = ev.clientY - start.y;
        if (passedThreshold(dx, dy, start.type)) moved = true;
        // A finger that slides is dragging, not holding to read.
        if (moved && holdTimer !== null) {
          letGo();
          held = false;
        }
        if (!turning) {
          if (!offBoard || !passedThreshold(dx, dy, start.type)) return;
          turning = true;
          try {
            canvas.setPointerCapture(start.id);
          } catch {
            // Already gone.
          }
        }
        ev.preventDefault();
        dragView = { azimuth: from.azimuth - dx * TURN_PER_PX, tilt: clampTilt(from.tilt - dy * TILT_PER_PX, Math.max(...latest.current.tilts)) };
      };
      const stop = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
        letGo();
        held = false;
        endGesture = null;
      };
      const up = (ev: PointerEvent) => {
        if (ev.pointerId !== start.id) return;
        const wasHeld = held;
        stop();
        if (wasHeld) return;
        if (turning && dragView) {
          const settled = { azimuth: snapAzimuth(dragView.azimuth), tilt: snapTilt(dragView.tilt, latest.current.tilts) };
          cur.azimuth = dragView.azimuth;
          cur.tilt = dragView.tilt;
          dragView = null;
          latest.current.onViewChange(settled);
          return;
        }
        // A drag that came back to where it started is still a drag (the board's drag code handled it).
        if (moved || passedThreshold(ev.clientX - start.x, ev.clientY - start.y, start.type)) return;
        if (cell !== null) latest.current.onTap(cell);
      };
      const cancel = (ev: PointerEvent) => {
        if (ev.pointerId !== start.id) return;
        stop();
        if (dragView) {
          cur.azimuth = dragView.azimuth;
          cur.tilt = dragView.tilt;
          dragView = null;
        }
      };
      window.addEventListener('pointermove', move, { passive: false });
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
      endGesture = stop;
    };
    canvas.addEventListener('pointerdown', onDown);
    // A touch already commits on pointerup. Suppress its compatibility
    // click here, before it can be retargeted to a new result button.
    const finishTouch = (event: TouchEvent) => {
      if (event.cancelable) event.preventDefault();
    };
    canvas.addEventListener('touchend', finishTouch, { passive: false });
    // A long press reads a square: never the phone's own long-press menu.
    const noMenu = (e: Event) => e.preventDefault();
    canvas.addEventListener('contextmenu', noMenu);
    // Mouse: hovering a square reads it, as on the flat board.
    let hovered: number | null = null;
    const hover = (cell: number | null) => {
      if (cell === hovered) return;
      hovered = cell;
      latest.current.onHold?.(cell);
    };
    const onHover = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      hover(e.buttons === 0 ? cellAt(e.clientX, e.clientY, true) : null);
    };
    const onLeave = () => hover(null);
    renderer.domElement.addEventListener('pointermove', onHover);
    renderer.domElement.addEventListener('pointerleave', onLeave);

    // Dev builds: hooks for the checks (frame time, tap accuracy, contrast, screenshots).
    if (import.meta.env.DEV) (window as unknown as { __board3d?: unknown }).__board3d = {
      project: (cell: number) => {
        const c = { x: (cell % files) + 0.5 - files / 2, z: Math.floor(cell / files) + 0.5 - ranks / 2 };
        const r = renderer.domElement.getBoundingClientRect();
        const corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [0, 0]].map(([ox, oz]) => {
          ndc.set(c.x + ox, 0, c.z + oz).project(camera);
          return { x: r.left + ((ndc.x + 1) / 2) * r.width, y: r.top + ((1 - ndc.y) / 2) * r.height };
        });
        return { center: corners[4], corners: corners.slice(0, 4) };
      },
      cellAt: (x: number, y: number) => cellAt(x, y, true),
      view: () => ({ ...cur }),
      renders: () => renders,
      animating: () => arriving || flatScene.isAnimating(),
      // For the contrast check (game/scripts/board3d-contrast-check.cjs), which renders the scene itself.
      renderer,
      scene,
      camera,
      labelObjects: () => labelMeshes,
      // For the animator and the checks: tall things (look3d.ts), each with setGrow(0..1).
      // Plays a tall thing's rise, as when it appears mid-game.
      rise: (cell: number) => startRise(cell),
      // Updates the tall things from these squares, as a move would (rise and sink included).
      syncTall: (views: SquareView[]) => syncTall(views),
      get tall() {
        return lookRef.current?.tall ?? null;
      },
      // Redraw over the next frames (after changing tall things or the flat picture by hand).
      refresh: () => {
        dirtyUntil.current = performance.now() + 600;
      },
      // For the tile sheet (game/scripts/board3d-tile-sheet.cjs): draw made-up squares on the flat board.
      flat: flatScene,
      flatCanvas: game.canvas,
      /** Each visible label's box on screen, for the contrast check. */
      labels: () => {
        const r = renderer.domElement.getBoundingClientRect();
        const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
        const camUp = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
        // The glyph's box: a bit inside the label's square picture.
        const half = LABEL * 0.36;
        return labelMeshes.filter(m => m.visible).map(m => {
          const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
            const q = m.position.clone().addScaledVector(right, sx * half).addScaledVector(camUp, sy * half).project(camera);
            return { x: r.left + ((q.x + 1) / 2) * r.width, y: r.top + ((1 - q.y) / 2) * r.height };
          });
          const xs = pts.map(p => p.x);
          const ys = pts.map(p => p.y);
          return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
        });
      },
    };

    return () => {
      flatScene.onFx3d = null;
      for (const b of bits) b.sprite.material.dispose();
      bits.length = 0;
      for (const m of bitMats.values()) m.dispose();
      game.events.off(Phaser.Core.Events.POST_RENDER, frame);
      endGesture?.();
      latest.current.onHold?.(null);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('touchend', finishTouch);
      canvas.removeEventListener('contextmenu', noMenu);
      renderer.domElement.removeEventListener('pointermove', onHover);
      renderer.domElement.removeEventListener('pointerleave', onLeave);
      if (boardEl) for (const el of boardEl.querySelectorAll<HTMLElement>(':scope > [data-square]')) for (const k of ['--sq-x', '--sq-y', '--sq-w', '--sq-h']) el.style.removeProperty(k);
      ro.disconnect();
      picker.current = null;
      sceneRef.current = null;
      latest.current.onScene?.(null);
      if (import.meta.env.DEV) delete (window as unknown as { __board3d?: unknown }).__board3d;
      shadows.material.dispose();
      set.dispose();
      look.dispose();
      for (const g of cupGhosts) {
        g.sprite.material.map?.dispose();
        g.sprite.material.dispose();
      }
      cupGhosts.length = 0;
      sinking.current = [];
      lookRef.current = null;
      for (const stand of stands.values()) {
        stand.sprite.material.map?.dispose();
        stand.sprite.material.dispose();
      }
      for (const m of labelMeshes) {
        m.material.map?.dispose();
        m.material.dispose();
      }
      for (const base of baseList) base.dispose();
      focusRing.traverse(o => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      for (const mesh of [board, arrowPlane]) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowMap.dispose();
      top.dispose();
      arrowTex.dispose();
      renderer.dispose();
      // Free the GPU context now, not at garbage collection: browsers allow only a few.
      renderer.forceContextLoss();
      renderer.domElement.remove();
      game.canvas?.remove();
      game.destroy(true);
    };
    // The board remounts this when its shape changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // The board turned round (a new game as Black, a replay seat): the pieces are
    // placed at once and the camera turns, instead of every piece crossing the board.
    const turned = orientation !== shownOrientation.current;
    shownOrientation.current = orientation;
    if (turned && !prefersCalm() && sceneRef.current) turnKick.current += 180;
    sceneRef.current?.setBoard(views, files, turned);
    syncTall(views);
    // The flat board redraws at once; a few frames cover it.
    dirtyUntil.current = performance.now() + 150;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [views, files]);
  useEffect(() => {
    sceneRef.current?.setSkins(skins);
    dirtyUntil.current = performance.now() + 600;
  }, [skins]);
  useEffect(() => {
    sceneRef.current?.setLooks(looks);
    lookRef.current?.setLooks(looks);
    dirtyUntil.current = performance.now() + 600;
  }, [looks]);

  return (
    <div ref={wrapRef} className={styles.wrap} data-board-renderer="three">
      <div ref={flatRef} className={styles.flat} aria-hidden="true" />
    </div>
  );
}
