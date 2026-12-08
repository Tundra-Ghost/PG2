import { useEffect, useRef, type MutableRefObject } from 'react';
import Phaser from 'phaser';
import * as THREE from 'three';
import type { Color } from '@pigeon-chess/game-core';
import type { SquareView } from '../Board/boardView';
import { passedThreshold } from '../Board/drag';
import { BoardScene, CELL, LIFT_KEY, TRAIL_KEY, type Fx3D } from '../PhaserBoard/BoardScene';
import { DEFAULT_BOARD_SKINS, type BoardSkins } from '../../skins/packs';
import type { CardLooks } from '../../skins/cardLooks';
import { prefersCalm } from '../../settings';
import { cameraDirection, clampTilt, edgeLabels, groundToCell, groundToScene, sceneToGround, screenUp, snapAzimuth, snapTilt, type View3D } from './board3dMath';
import styles from './Board3D.module.css';

/** Turns a point on screen into a board cell or a flat-scene point, for the board's drag code. */
export interface Picker3D {
  cellAt(clientX: number, clientY: number): number | null;
  toScene(clientX: number, clientY: number): { x: number; y: number };
}

interface Board3DProps {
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
  /** The side at the bottom. When it changes the camera turns round to it (snaps with Reduce Motion). */
  orientation?: Color;
}

const NO_LOOKS: CardLooks = {};
/** A narrow lens: less perspective, so the far ranks shrink less. */
const FOV = 14;
/** Piece base sits this far up the picture (its feet, under the transparent edge). */
const FOOT = 0.12;
/** A lifted piece floats this high. */
const HELD_Y = 0.35;
/** Degrees per pixel of drag. */
const TURN_PER_PX = 0.45;
const TILT_PER_PX = 0.3;
/** How quickly the camera glides to its resting view (ms to cover ~63%). */
const GLIDE_MS = 90;
/** Phaser's depth for a held piece (BoardScene DEPTH.held). */
const HELD_DEPTH = 7;

function cssVar(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function labelTexture(text: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.font = '600 46px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 32, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dev prototype (?board3d=1): the board on a tilted, turnable 3D table.
 * The flat Phaser board still draws every square, tile and highlight into
 * a hidden canvas; that picture is the table top. Pieces stand up as
 * pictures that face the camera, mirrored from the flat board's sprites, so
 * their moves and fades come from the same code.
 */
export default function Board3D({ views, files = 8, ranks = 8, onScene, skins = DEFAULT_BOARD_SKINS, looks = NO_LOOKS, view, onViewChange, picker, onTap, orientation = 'white' }: Board3DProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const flatRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BoardScene | null>(null);
  /** Redraw the 3D view until this time, even if nothing seems to move (a new position, skin or size). */
  const dirtyUntil = useRef(0);
  /** Degrees the camera still owes a board that just turned round; the frame loop takes it and glides back. */
  const turnKick = useRef(0);
  const shownOrientation = useRef(orientation);
  const latest = useRef({ views, skins, looks, onScene, view, onViewChange, onTap });
  latest.current = { views, skins, looks, onScene, view, onViewChange, onTap };

  useEffect(() => {
    const wrap = wrapRef.current;
    const flat = flatRef.current;
    if (!wrap || !flat) return;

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
    flatScene.threeD = true;
    flatScene.setSkins(latest.current.skins);
    flatScene.setLooks(latest.current.looks);
    flatScene.setBoard(latest.current.views, files);
    latest.current.onScene?.(flatScene);

    // The 3D view.
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = styles.canvas;
    wrap.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);

    const top = new THREE.CanvasTexture(game.canvas);
    top.colorSpace = THREE.SRGBColorSpace;
    top.anisotropy = renderer.capabilities.getMaxAnisotropy();
    top.minFilter = THREE.LinearFilter;
    top.generateMipmaps = false;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(files, ranks), new THREE.MeshBasicMaterial({ map: top }));
    board.rotation.x = -Math.PI / 2;
    scene.add(board);
    // A plain slab under the squares, so the board reads as a thing on a table.
    const edge = new THREE.Color(cssVar('--board-dark-sq', '#4a6fa5')).multiplyScalar(0.55);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(files + 0.24, 0.22, ranks + 0.24), new THREE.MeshBasicMaterial({ color: edge }));
    slab.position.y = -0.112;
    scene.add(slab);

    // File and rank labels lie on the table and turn with it, but each stays upright to read.
    const labelColor = getComputedStyle(wrap).color || '#1b2a41';
    const labelGeo = new THREE.PlaneGeometry(0.56, 0.56);
    const labelMeshes: THREE.Mesh[] = [];
    let labelKey = '';
    const syncLabels = () => {
      const squares = latest.current.views.map(v => v.square);
      const key = squares.join(',');
      if (key === labelKey) return;
      labelKey = key;
      for (const m of labelMeshes) {
        scene.remove(m);
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.map?.dispose();
        mat.dispose();
      }
      labelMeshes.length = 0;
      for (const l of edgeLabels(squares, files, ranks)) {
        const mesh = new THREE.Mesh(labelGeo, new THREE.MeshBasicMaterial({ map: labelTexture(l.text, labelColor), transparent: true, depthWrite: false }));
        mesh.position.set(l.x, 0.002, l.z);
        mesh.rotation.order = 'YXZ';
        mesh.rotation.x = -Math.PI / 2;
        scene.add(mesh);
        labelMeshes.push(mesh);
      }
    };

    // Standing pieces, mirrored from the flat board's sprites.
    type Stand = { sprite: THREE.Sprite; shadow: THREE.Mesh; source: unknown };
    const stands = new Map<Phaser.GameObjects.Image, Stand>();
    const bases = new WeakMap<object, THREE.Texture>();
    const shadowGeo = new THREE.CircleGeometry(0.27, 24);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false });
    const baseFor = (image: HTMLImageElement | HTMLCanvasElement): THREE.Texture => {
      let base = bases.get(image);
      if (!base) {
        base = image instanceof HTMLCanvasElement ? new THREE.CanvasTexture(image) : new THREE.Texture(image);
        base.colorSpace = THREE.SRGBColorSpace;
        base.needsUpdate = true;
        bases.set(image, base);
      }
      return base;
    };
    /** Mirrors the sprites and returns a fingerprint of how they look, so a still board is not redrawn. */
    const syncStands = (): string => {
      let print = '';
      const seen = new Set<Phaser.GameObjects.Image>();
      for (const img of flatScene.standingSprites()) {
        if (!img.active) continue;
        seen.add(img);
        const source = img.texture.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
        let stand = stands.get(img);
        if (!stand || stand.source !== source) {
          if (stand) {
            scene.remove(stand.sprite, stand.shadow);
            stand.sprite.material.map?.dispose();
            stand.sprite.material.dispose();
          }
          const map = baseFor(source).clone();
          const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
          sprite.center.set(0.5, FOOT);
          const shadow = new THREE.Mesh(shadowGeo, shadowMat);
          shadow.rotation.x = -Math.PI / 2;
          scene.add(sprite, shadow);
          stand = { sprite, shadow, source };
          stands.set(img, stand);
        }
        // The flat board hides pieces from its own picture; three draws them.
        flatScene.cameras.main.ignore(img);
        const { sprite, shadow } = stand;
        const frame = img.frame;
        const map = sprite.material.map!;
        const w = frame.source.width;
        const h = frame.source.height;
        const flipX = img.flipX ? -1 : 1;
        map.repeat.set((frame.cutWidth / w) * flipX, frame.cutHeight / h);
        map.offset.set(frame.cutX / w + (img.flipX ? frame.cutWidth / w : 0), 1 - (frame.cutY + frame.cutHeight) / h);
        // A hop lifts the flat sprite up the screen; take that back off to find its
        // square, and stand it that high instead (a hop rises, it does not slide away).
        const lift = Math.max(0, Number(img.getData(LIFT_KEY)) || 0) / CELL;
        const at = sceneToGround(img.x, img.y + lift * CELL, files, ranks, CELL);
        const held = img.depth >= HELD_DEPTH;
        sprite.position.set(at.x, held ? HELD_Y : lift, at.z);
        sprite.scale.set(img.displayWidth / CELL, img.displayHeight / CELL, 1);
        sprite.material.rotation = -img.rotation;
        sprite.material.opacity = img.alpha;
        sprite.visible = img.visible && img.alpha > 0.01;
        print += `${lift},${img.x},${img.y},${frame.name},${img.texture.key},${img.alpha},${sprite.visible},${img.depth},${img.displayWidth},${img.rotation};`;
        sprite.userData.cell = groundToCell(at.x, at.z, files, ranks);
        shadow.position.set(at.x, 0.003, at.z);
        // The shadow stays on the table and shrinks as the piece rises.
        const shrink = 1 / (1 + lift * 1.6);
        shadow.scale.set(shrink, shrink, 1);
        // A thrown piece leaves a short gold trail along its arc, so the throw reads even on a still.
        if (img.getData(TRAIL_KEY) && lift > 0.05) trailAt(at.x, lift + sprite.scale.y * 0.35, at.z);
        shadow.visible = sprite.visible;
      }
      for (const [img, stand] of stands) {
        if (seen.has(img)) continue;
        scene.remove(stand.sprite, stand.shadow);
        stand.sprite.material.map?.dispose();
        stand.sprite.material.dispose();
        stands.delete(img);
      }
      return print;
    };

    // Card event bits that fly up off the table (mine debris, lava embers). The flat
    // board still draws the flash lying on the table; these are the part that stands up.
    type Bit = { sprite: THREE.Sprite; vx: number; vy: number; vz: number; spin: number; born: number; life: number; falls: boolean };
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
      const count = debris ? 9 : 8;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const out = debris ? 1 + Math.random() * 0.6 : 0.2 + Math.random() * 0.25;
        // Each bit fades on its own, so it gets its own copy of its colour's material.
        const sprite = new THREE.Sprite(bitMat(fx.colors[i % fx.colors.length]).clone());
        const size = debris ? 0.11 + Math.random() * 0.05 : 0.08 + Math.random() * 0.04;
        sprite.scale.set(size, size, 1);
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
          life: debris ? 460 : 520,
          falls: debris,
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
        if (b.falls) b.vy -= GRAVITY * s;
        b.sprite.position.x += b.vx * s;
        b.sprite.position.z += b.vz * s;
        b.sprite.position.y = Math.max(0.01, b.sprite.position.y + b.vy * s);
        mat.rotation += b.spin * s;
        mat.opacity = (b.vy === 0 && b.vx === 0 ? 0.55 : 1) * (1 - t * t);
      }
    };

    /** One puff of a thrown piece's trail: it stays where the piece passed and fades. */
    const TRAIL_GOLD = 0xc8973a;
    const trailAt = (x: number, y: number, z: number) => {
      const sprite = new THREE.Sprite(bitMat(TRAIL_GOLD).clone());
      sprite.scale.set(0.1, 0.1, 1);
      sprite.position.set(x, y, z);
      scene.add(sprite);
      bits.push({ sprite, vx: 0, vy: 0, vz: 0, spin: 0, born: performance.now(), life: 240, falls: false });
    };

    // Camera: glides to the resting view, or follows a drag.
    const cur: View3D = { ...latest.current.view };
    let dragView: View3D | null = null;
    let size = { w: 1, h: 1 };
    const fitPoints = [
      new THREE.Vector3(-files / 2 - 0.6, 0, -ranks / 2 - 0.6),
      new THREE.Vector3(files / 2 + 0.6, 0, -ranks / 2 - 0.6),
      new THREE.Vector3(-files / 2 - 0.6, 0, ranks / 2 + 0.6),
      new THREE.Vector3(files / 2 + 0.6, 0, ranks / 2 + 0.6),
      // Far pieces' heads.
      new THREE.Vector3(-files / 2, 0.8, -ranks / 2),
      new THREE.Vector3(files / 2, 0.8, -ranks / 2),
      new THREE.Vector3(-files / 2, 0.8, ranks / 2),
      new THREE.Vector3(files / 2, 0.8, ranks / 2),
    ];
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
        for (const p of fitPoints) {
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
      camera.lookAt(target);
      camera.updateMatrixWorld();
      // Labels stay upright to the reader. On a tilted board the far side's labels
      // would sit among the back rank's pieces, so only the near and side labels show.
      for (const m of labelMeshes) {
        m.rotation.y = (v.azimuth * Math.PI) / 180;
        m.visible = v.tilt < 5 || m.position.x * up.x + m.position.z * up.z < Math.max(files, ranks) / 2;
      }
    };

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      size = { w: Math.max(1, r.width), h: Math.max(1, r.height) };
      renderer.setSize(size.w, size.h, false);
      dirtyUntil.current = performance.now() + 300;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let last = performance.now();
    let renders = 0;
    let lastPrint = '';
    let lastView = '';
    let flashTick = false;
    let tableStale = false;
    const frame = () => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      syncLabels();
      const print = syncStands();
      if (dragView) {
        cur.azimuth = dragView.azimuth;
        cur.tilt = dragView.tilt;
      } else {
        const goal = latest.current.view;
        // The board just turned round: the table top flipped at once, so the camera
        // jumps the same half turn (nothing seems to move) and glides back to its rest.
        if (turnKick.current) {
          cur.azimuth += turnKick.current;
          turnKick.current = 0;
        }
        if (prefersCalm()) {
          cur.azimuth = goal.azimuth;
          cur.tilt = goal.tilt;
        } else {
          const k = 1 - Math.exp(-dt / GLIDE_MS);
          cur.azimuth += (goal.azimuth - cur.azimuth) * k;
          cur.tilt += (goal.tilt - cur.tilt) * k;
          if (Math.abs(goal.azimuth - cur.azimuth) < 0.05) cur.azimuth = goal.azimuth;
          if (Math.abs(goal.tilt - cur.tilt) < 0.05) cur.tilt = goal.tilt;
        }
      }
      // Only redraw when something changed: pieces, camera, a running animation, or a fresh position.
      const viewKey = `${cur.azimuth},${cur.tilt}`;
      // The table top picture is sent to the GPU only when the flat board changed: a fresh
      // position at once, a flash or fade on the table every other frame (sending it is the
      // costliest step on a phone, and a half-second flash reads the same at 30 fps), and
      // once more after it ends so its last frame is never left behind. Flying bits and the
      // camera need no new picture. A piece change still sends one: a redraw after a piece
      // image loads swaps a glyph drawn on the table for a standing sprite.
      const fresh = now < dirtyUntil.current || print !== lastPrint;
      const flashing = flatScene.isAnimating();
      if (flashing) flashTick = !flashTick;
      const upload = fresh || (flashing ? flashTick : tableStale);
      // Any flash frame leaves the table owing one more picture: the flash's last step
      // is drawn after it stops counting as moving.
      tableStale = flashing || (tableStale && !upload);
      const flying = bits.length > 0;
      if (flying) stepBits(now, dt);
      if (!upload && !flying && print === lastPrint && viewKey === lastView) return;
      lastPrint = print;
      lastView = viewKey;
      place(cur);
      if (upload) top.needsUpdate = true;
      renderer.render(scene, camera);
      renders++;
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
      const sprites = [...stands.values()].map(s => s.sprite).filter(s => s.visible);
      // A square with its own piece wins, even where a piece in front stands over it.
      if (groundCell !== null && sprites.some(s => s.userData.cell === groundCell)) return groundCell;
      // Otherwise a piece's picture (its head can stand over an empty square behind it), then the table.
      const r = renderer.domElement.getBoundingClientRect();
      raycaster.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera);
      for (const h of raycaster.intersectObjects(sprites, false)) {
        // Only the opaque middle of the picture counts, not its empty corners.
        if (h.uv && Math.abs(h.uv.x - 0.5) < 0.3 && h.uv.y > FOOT && h.uv.y < 0.85 && typeof h.object.userData.cell === 'number') return h.object.userData.cell;
      }
      return groundCell;
    };
    picker.current = {
      // During a drag the held piece is under the finger, so only the table counts.
      cellAt: (x, y) => cellAt(x, y, false),
      toScene: (x, y) => {
        const g = groundAt(x, y);
        return g ? groundToScene(g.x, g.z, files, ranks, CELL) : { x: 0, y: 0 };
      },
    };

    // Press on the board: a tap picks the square, and a drag on a piece you can lift is the
    // board's own drag code. Press off the board (around it, or on its frame) and drag: the board turns.
    const frameEl = (wrap.closest('[data-board-shape]') as HTMLElement | null) ?? wrap;
    const oldTouchAction = frameEl.style.touchAction;
    frameEl.style.touchAction = 'none';
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if ((e.target as Element | null)?.closest('button, a, input, select, [role="dialog"]')) return;
      const start = { id: e.pointerId, x: e.clientX, y: e.clientY, type: e.pointerType };
      const onCanvas = e.target === renderer.domElement;
      const cell = onCanvas ? cellAt(e.clientX, e.clientY, true) : null;
      const offBoard = cell === null;
      let turning = false;
      const from = { ...cur };
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== start.id) return;
        const dx = ev.clientX - start.x;
        const dy = ev.clientY - start.y;
        if (!turning) {
          if (!offBoard || !passedThreshold(dx, dy, start.type)) return;
          turning = true;
          try {
            frameEl.setPointerCapture(start.id);
          } catch {
            // Already gone.
          }
        }
        ev.preventDefault();
        dragView = { azimuth: from.azimuth - dx * TURN_PER_PX, tilt: clampTilt(from.tilt - dy * TILT_PER_PX) };
      };
      const up = (ev: PointerEvent) => {
        if (ev.pointerId !== start.id) return;
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
        if (turning && dragView) {
          const settled = { azimuth: snapAzimuth(dragView.azimuth), tilt: snapTilt(dragView.tilt) };
          cur.azimuth = dragView.azimuth;
          cur.tilt = dragView.tilt;
          dragView = null;
          latest.current.onViewChange(settled);
          return;
        }
        if (passedThreshold(ev.clientX - start.x, ev.clientY - start.y, start.type)) return;
        if (cell !== null) latest.current.onTap(cell);
      };
      const cancel = (ev: PointerEvent) => {
        if (ev.pointerId !== start.id) return;
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
        if (dragView) {
          cur.azimuth = dragView.azimuth;
          cur.tilt = dragView.tilt;
          dragView = null;
        }
      };
      window.addEventListener('pointermove', move, { passive: false });
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
    };
    frameEl.addEventListener('pointerdown', onDown);

    // Dev hooks for the prototype's checks (frame time, tap accuracy).
    (window as unknown as { __board3d?: unknown }).__board3d = {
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
      animating: () => flatScene.isAnimating(),
      scene: () => flatScene,
    };

    return () => {
      flatScene.onFx3d = null;
      for (const b of bits) b.sprite.material.dispose();
      bits.length = 0;
      for (const m of bitMats.values()) m.dispose();
      game.events.off(Phaser.Core.Events.POST_RENDER, frame);
      frameEl.removeEventListener('pointerdown', onDown);
      frameEl.style.touchAction = oldTouchAction;
      ro.disconnect();
      picker.current = null;
      sceneRef.current = null;
      latest.current.onScene?.(null);
      delete (window as unknown as { __board3d?: unknown }).__board3d;
      for (const stand of stands.values()) {
        stand.sprite.material.map?.dispose();
        stand.sprite.material.dispose();
      }
      for (const m of labelMeshes) {
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.map?.dispose();
        mat.dispose();
      }
      top.dispose();
      renderer.dispose();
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
    if (turned && !prefersCalm()) turnKick.current += 180;
    sceneRef.current?.setBoard(views, files, turned);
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
    dirtyUntil.current = performance.now() + 600;
  }, [looks]);

  return (
    <div ref={wrapRef} className={styles.wrap} data-board-renderer="three">
      <div ref={flatRef} className={styles.flat} aria-hidden="true" />
    </div>
  );
}
