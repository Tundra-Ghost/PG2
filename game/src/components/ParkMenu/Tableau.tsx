import { useEffect, useLayoutEffect, useRef } from 'react';
import * as T from 'three';
import { prefersCalm } from '../../settings';
import { webglAvailable } from '../Board3D/webgl';
import { parkWorld } from './parkWorld';
import { coo } from '../../sfx';
import { framing, type Framing, type ParkLens } from './ParkLens';
import type { MutableRefObject } from 'react';

type Props = {
  sky: number;
  paused: boolean;
  lens: MutableRefObject<ParkLens | undefined>;
  ready: (visible: boolean) => void;
  stamp: React.RefObject<HTMLButtonElement>;
  lamps: number;
};
export default function Tableau({ sky, paused, lens, ready, stamp, lamps }: Props) {
  // Opening a sheet should not rebuild the world or reset a manually aimed camera.
  const covered = useRef(paused);
  const resync = useRef<() => void>();
  useLayoutEffect(() => {
    covered.current = paused;
    resync.current?.();
  }, [paused]);
  const host = useRef<HTMLDivElement>(null);
  // Switching lighting rebuilds the park. Keep a photographer's chosen angle
  // so short exposure comparisons use the same perspective.
  const lastShot = useRef<{ az: number; elevation: number; view: Framing }>();
  useEffect(() => {
    const el = host.current;
    if (!el || !webglAvailable()) return;
    let gl: T.WebGLRenderer;
    try {
      gl = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    } catch {
      return;
    }
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(35, 1, 0.1, 95);
    let dirty = true,
      disposed = false;
    let view: Framing | null = lastShot.current?.view ?? null;
    function invalidate() {
      dirty = true;
      if (!disposed && !id && !suspended && stopped === undefined && !document.hidden)
        id = requestAnimationFrame(frame);
    }
    const park = parkWorld(scene, sky, invalidate, lamps);
    gl.shadowMap.enabled = true;
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    gl.shadowMap.type = T.PCFShadowMap;
    const ctx = gl.getContext();
    const ext = ctx.getExtension('WEBGL_debug_renderer_info');
    const slow = ext && /swiftshader|llvmpipe/i.test(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL));
    if (slow) gl.shadowMap.enabled = false;
    const canvas = gl.domElement;
    canvas.style.opacity = '0';
    canvas.setAttribute('data-park-renderer', 'three');
    el.append(canvas);
    // Reveal the existing still park during device loss. Three rebuilds GPU
    // resources before this restoration listener runs, but a reduced-motion
    // frame otherwise remains idle indefinitely after the drawing buffer clears.
    let suspended = false;
    function lost(event: Event) {
      event.preventDefault();
      suspended = true;
      canvas.style.opacity = '0';
      delete canvas.dataset.parkReady;
      ready(false);
      cancelAnimationFrame(id);
      id = 0;
    }
    function restored() {
      suspended = false;
      gl.shadowMap.needsUpdate = true;
      invalidate();
    }
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    let id = 0,
      last = -100,
      focus = -1,
      tapped = -Infinity;
    let az = lastShot.current?.az ?? 0,
      elevation = lastShot.current?.elevation ?? 0,
      yaw = az,
      tilt = elevation;
    let drag:
      { pointer: number; x: number; y: number; az: number; elevation: number; moved: boolean } | undefined;
    const target = new T.Vector2(),
      gaze = new T.Vector2();
    const { clamp, smoothstep } = T.MathUtils;
    let calm = prefersCalm();
    const resize = new ResizeObserver(() => {
      camera.aspect = el.clientWidth / Math.max(1, el.clientHeight);
      camera.updateProjectionMatrix();
      gl.setPixelRatio(
        Math.min(devicePixelRatio, 900 / el.clientHeight, (slow ? 1040 : 1440) / el.clientWidth, 1.6),
      );
      gl.setSize(el.clientWidth, el.clientHeight, false);
      invalidate();
    });
    resize.observe(el);
    const projected = new T.Vector3();
    const ray = new T.Raycaster();
    function aim(e: PointerEvent) {
      if (!e.isPrimary) return;
      const rect = canvas.getBoundingClientRect();
      const x = (2 * (e.clientX - rect.left)) / rect.width - 1;
      const y = (2 * (e.clientY - rect.top)) / rect.height - 1;
      if (!drag) {
        if (e.pointerType !== 'touch') target.set(x, y);
        return;
      }
      if (drag.pointer !== e.pointerId) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true;
      az = clamp(drag.az - (dx * 1.45) / rect.width, -0.28, 0.28);
      elevation = clamp(drag.elevation + (dy * 4) / rect.height, -0.86, 1.65);
      invalidate();
    }
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0 || drag) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { pointer: e.pointerId, x: e.clientX, y: e.clientY, az, elevation, moved: false };
      target.set(0, 0);
    }
    function up(e: PointerEvent) {
      if (drag?.pointer !== e.pointerId) return;
      aim(e);
      const moved = drag.moved;
      drag = undefined;
      if (moved || !park.ready()) return;
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new T.Vector2(
          (2 * (e.clientX - rect.left)) / rect.width - 1,
          1 - (2 * (e.clientY - rect.top)) / rect.height,
        ),
        camera,
      );
      focus = park.birds.findIndex((b) => b.hit(ray));
      if (focus >= 0) {
        coo(focus === 1);
        tapped = performance.now();
      } else {
        az = elevation = 0;
        tapped = -Infinity;
      }
      invalidate();
    }
    canvas.onpointermove = aim;
    canvas.onpointerdown = down;
    canvas.onpointerup = up;
    canvas.onpointerleave = () => target.set(0, 0);
    canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
      if (drag?.pointer === e.pointerId) drag = undefined;
    };
    let t0 = performance.now();
    let stopped: number | undefined;
    lens.current = {
      frame(v, reset) {
        if (!reset && view && v?.subject === view.subject) {
          view = v;
          invalidate();
          return;
        }
        view = v;
        az = elevation = yaw = tilt = 0;
        target.set(0, 0);
        gaze.set(0, 0);
        focus = -1;
        tapped = -Infinity;
        invalidate();
      },
      turn(x, y) {
        az = clamp(az + x, -0.28, 0.28);
        elevation = clamp(elevation + y, -0.86, 1.65);
        invalidate();
      },
      pose(side) {
        focus = side === -1 ? 0 : 1;
        coo(focus === 1);
        tapped = performance.now();
        invalidate();
      },
      snapshot() {
        if (suspended || !park.ready() || !view || !canvas.width || !canvas.height) return;
        // Read only this canvas, in the same task as render. Keep the normal
        // swap chain discardable on mobile and never include any profile UI.
        const density = gl.getPixelRatio();
        const size = gl.getSize(new T.Vector2());
        const capture = Math.max(density, Math.min(3, 1400 / Math.max(1, size.x, size.y)));
        try {
          if (capture !== density) gl.setPixelRatio(capture);
          gl.render(scene, camera);
          return canvas.toDataURL('image/jpeg', 0.96);
        } finally {
          if (capture !== density) {
            gl.setPixelRatio(density);
            invalidate();
          }
        }
      },
    };
    function sync() {
      calm = prefersCalm();
      if (covered.current || document.hidden) {
        if (stopped === undefined) stopped = performance.now();
        cancelAnimationFrame(id);
        id = 0;
        drag = undefined;
      } else if (stopped !== undefined) {
        const gap = performance.now() - stopped;
        t0 += gap;
        last += gap;
        tapped += gap;
        stopped = undefined;
        invalidate();
      }
    }
    resync.current = sync;
    document.addEventListener('visibilitychange', sync);
    function frame(ms: number) {
      id = 0;
      if (suspended || disposed || !park.ready() || document.hidden || covered.current) return;
      if (!calm) id = requestAnimationFrame(frame);
      if (!dirty && (calm || ms - last < (slow ? 360 : 33))) return;
      const dt = (ms - last) / 1000;
      last = ms;
      dirty = false;
      const t = calm ? 1 : (ms - t0) * 0.001;
      const ease = calm || slow ? 1 : 1 - Math.exp(-dt * (drag ? 30 : 15));
      yaw += (az - yaw) * ease;
      tilt += (elevation - tilt) * ease;
      if (!calm && !view) gaze.lerp(target, 1 - Math.exp(-dt * 6));
      const angle = yaw + (calm || view ? 0 : 0.044 * gaze.x + 0.022 * Math.sin(t * 0.62));
      const radius = Math.max(11, 17.6 / camera.aspect) + (calm ? 0 : 1.35 * Math.exp(-t * 1.5));
      const elapsed = calm ? Infinity : Math.max(0, (ms - tapped) * 0.001);
      const zoom = smoothstep(elapsed, 0, 0.43) * (1 - smoothstep(elapsed, 1.25, 1.92));
      const side = focus === 0 ? -1 : 1;
      if (view) {
        const shot = framing(view, camera.aspect);
        camera.position.set(
          shot.targetX + Math.sin(angle) * shot.radius,
          3.96 + tilt,
          Math.cos(angle) * shot.radius,
        );
        camera.lookAt(shot.targetX, shot.targetY, 0);
      } else {
        camera.position.set(
          Math.sin(angle) * radius + side * zoom * 1.3,
          3.96 + tilt + gaze.y * 0.52,
          Math.cos(angle) * radius - zoom * 2.2,
        );
        camera.lookAt(side * zoom * 2.8, 1.74 + zoom * 0.47, 0);
      }
      park.animate(t, elapsed < 1.92 ? focus : -1, elapsed, zoom, gaze.x, gaze.y);
      gl.render(scene, camera);
      if (park.ticket && stamp.current && !view) {
        projected.copy(park.ticket).project(camera);
        const bounds = canvas.getBoundingClientRect();
        const x = bounds.left + bounds.width * (1 + projected.x) * 0.5;
        const y = bounds.top + bounds.height * (1 - projected.y) * 0.5;
        stamp.current.style.transform =
          'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0) translate(-50%,-50%)';
      }
      if (!canvas.hasAttribute('data-park-ready')) {
        canvas.style.opacity = '1';
        canvas.dataset.parkReady = '';
        ready(true);
      }
    }
    sync();
    invalidate();
    return () => {
      lastShot.current = view ? { az, elevation, view } : undefined;
      disposed = true;
      lens.current = undefined;
      ready(false);
      cancelAnimationFrame(id);
      resync.current = undefined;
      document.removeEventListener('visibilitychange', sync);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      resize.disconnect();
      park.dispose();
      gl.dispose();
      // Release the old surface immediately on repeated light changes.
      gl.forceContextLoss();
      canvas.remove();
    };
  }, [sky, lens, ready, stamp, lamps]);
  return <div ref={host} />;
}
