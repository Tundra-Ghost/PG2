import * as T from 'three';
import { tideCamera, tideStage } from './tideStage';
import { court } from './tideLight';
import { tideWake } from './tideWake';
import { occupants, passage, sameTable, type Passage } from './tideMotion';

export interface TideFrame {
  helpers: { id: string; kind: 'rook' | 'bishop' | 'knight'; at: number }[];
  coats: { id: string; at: number; ink: number }[];
  steam: number[];
  rags: number[];
  selected: number | null;
  calm: boolean;
  /** Set only on a fresh turn. Omit when seeking, undoing or resetting. */
  move?: { from: number; to: number };
}

/** The caller owns the square canvas and the overlaid hit targets.
 * Idle, hidden and reduced-motion frames have no animation loop. */
export function createTideRenderer(canvas: HTMLCanvasElement, initial: TideFrame) {
  const gl = new T.WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: 'low-power' });
  gl.setClearColor(0x080d1d);
  const scene = new T.Scene();
  const camera = tideCamera();
  const bed = tideStage(scene),
    men = court(scene),
    wake = tideWake(scene, camera);
  let frame = initial,
    move: Passage | undefined;
  let raf = 0,
    stopped = false,
    side = 0;
  function paint() {
    if (stopped || document.hidden) return;
    const now = performance.now();
    if (move && now >= move.end) move = undefined;
    const elapsed = move ? now - move.start : 800;
    const shift = T.MathUtils.smoothstep(elapsed, 316, 466);
    bed.lay(frame, move?.from, shift);
    bed.glaze.uniforms.swell.value = move ? Math.sin(Math.PI * shift) * 0.64 : 0;
    occupants(men, frame, move, elapsed);
    wake.show(move, elapsed);
    gl.render(scene, camera);
    if (move && !raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        paint();
      });
  }
  function fit() {
    if (stopped) return;
    const css = canvas.clientWidth || canvas.parentElement?.clientWidth || 300;
    const size = Math.min(960, Math.max(1, Math.round(css * Math.min(2, window.devicePixelRatio || 1))));
    if (size !== side) {
      side = size;
      gl.setSize(side, side, false);
      paint();
    }
  }
  function update(next: TideFrame) {
    if (stopped) return;
    const same = sameTable(frame, next);
    if (same && next.selected === frame.selected && next.calm === frame.calm) return;
    if (next.calm) move = undefined;
    else if (!same) move = passage(frame, next, performance.now());
    if (!move && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    frame = next;
    paint();
  }
  function visibility() {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
      return;
    }
    paint();
  }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : undefined;
  function dispose() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    observer?.disconnect();
    window.removeEventListener('resize', fit);
    document.removeEventListener('visibilitychange', visibility);
    canvas.removeEventListener('webglcontextlost', dispose);
    bed.dispose();
    men.dispose();
    wake.dispose();
    gl.dispose();
  }
  observer?.observe(canvas);
  window.addEventListener('resize', fit);
  document.addEventListener('visibilitychange', visibility);
  canvas.addEventListener('webglcontextlost', dispose);
  try {
    fit();
  } catch (e) {
    dispose();
    throw e;
  }
  return { update, dispose };
}
