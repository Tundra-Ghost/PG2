import { useEffect, useLayoutEffect, useRef } from 'react';
import * as T from 'three';
import { prefersCalm } from '../../settings';
import { webglAvailable } from '../Board3D/webgl';
import { parkWorld } from './parkWorld';
import { coo } from '../../sfx';

export default function Tableau({ sky, paused }: { sky: number; paused: boolean }) {
  // Opening a sheet should not rebuild the world or reset a manually aimed camera.
  const covered = useRef(paused);
  const resync = useRef<() => void>();
  useLayoutEffect(() => {
    covered.current = paused;
    resync.current?.();
  }, [paused]);
  const host = useRef<HTMLDivElement>(null);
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
    let dirty = true;
    const park = parkWorld(scene, sky, () => {
      dirty = true;
    });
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
    }
    function restored() {
      suspended = false;
      gl.shadowMap.needsUpdate = true;
      dirty = true;
    }
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    let id = 0,
      last = -100,
      focus = -1,
      tapped = -Infinity;
    let az = 0,
      elevation = 0,
      yaw = 0,
      tilt = 0;
    let drag: { pointer: number; x: number; y: number; az: number; elevation: number; moved: boolean } | undefined;
    const target = new T.Vector2(),
      gaze = new T.Vector2();
    const { clamp, smoothstep } = T.MathUtils;
    const calm = prefersCalm();
    const resize = new ResizeObserver(() => {
      camera.aspect = el.clientWidth / Math.max(1, el.clientHeight);
      camera.updateProjectionMatrix();
      gl.setPixelRatio(
        Math.min(devicePixelRatio, 900 / el.clientHeight, (slow ? 1040 : 1440) / el.clientWidth, 1.6),
      );
      gl.setSize(el.clientWidth, el.clientHeight, false);
      dirty = true;
    });
    resize.observe(el);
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
      dirty = true;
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
      dirty = true;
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
    function sync() {
      if (covered.current || document.hidden) {
        if (stopped === undefined) stopped = performance.now();
        cancelAnimationFrame(id);
        drag = undefined;
      } else if (stopped !== undefined) {
        const gap = performance.now() - stopped;
        t0 += gap;
        last += gap;
        tapped += gap;
        stopped = undefined;
        dirty = true;
        id = requestAnimationFrame(frame);
      }
    }
    resync.current = sync;
    document.addEventListener('visibilitychange', sync);
    function frame(ms: number) {
      id = requestAnimationFrame(frame);
      if (suspended || !park.ready() || document.hidden || (!dirty && (calm || ms - last < (slow ? 360 : 33))))
        return;
      const dt = (ms - last) / 1000;
      last = ms;
      dirty = false;
      const t = calm ? 1 : (ms - t0) * 0.001;
      const ease = calm || slow ? 1 : 1 - Math.exp(-dt * (drag ? 30 : 15));
      yaw += (az - yaw) * ease;
      tilt += (elevation - tilt) * ease;
      if (!calm) gaze.lerp(target, 1 - Math.exp(-dt * 6));
      const angle = yaw + (calm ? 0 : 0.044 * gaze.x + 0.022 * Math.sin(t * 0.62));
      const radius = Math.max(11, 17.6 / camera.aspect) + (calm ? 0 : 1.35 * Math.exp(-t * 1.5));
      const elapsed = calm ? Infinity : Math.max(0, (ms - tapped) * 0.001);
      const zoom = smoothstep(elapsed, 0, 0.43) * (1 - smoothstep(elapsed, 1.25, 1.92));
      const side = focus === 0 ? -1 : 1;
      camera.position.set(
        Math.sin(angle) * radius + side * zoom * 1.3,
        3.96 + tilt + gaze.y * 0.52,
        Math.cos(angle) * radius - zoom * 2.2,
      );
      camera.lookAt(side * zoom * 2.8, 1.74 + zoom * 0.47, 0);
      park.animate(t, elapsed < 1.92 ? focus : -1, elapsed, zoom, gaze.x, gaze.y);
      gl.render(scene, camera);
      if (!canvas.hasAttribute('data-park-ready')) {
        canvas.style.opacity = '1';
        canvas.dataset.parkReady = '';
      }
    }
    sync();
    if (stopped === undefined) frame(t0);
    return () => {
      cancelAnimationFrame(id);
      resync.current = undefined;
      document.removeEventListener('visibilitychange', sync);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      resize.disconnect();
      park.dispose();
      gl.dispose();
      canvas.remove();
    };
  }, [sky]);
  return <div ref={host} />;
}
