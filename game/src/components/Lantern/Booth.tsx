import { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { webglAvailable } from '../Board3D/webgl';
import { contactShadows } from '../ParkMenu/parkFurniture';
import { makeProjector } from './projector';
import s from './Matinee.module.css';

type Props = { id: number; still: boolean; turns: number; wind: () => void; reverse: () => void };
const tau = Math.PI * 2;

// Keep the renderer for the entire browsing session. The sleeve and all
// controls still work when WebGL is unavailable or the driver resets.
export function Booth({ id, still, turns, wind, reverse }: Props) {
  const host = useRef<HTMLSpanElement>(null);
  const [ready, reveal] = useState(false);
  const drag = useRef<{
    pointer: number;
    x: number;
    y: number;
    start: number;
    pitch: number;
    slide: boolean;
  }>();
  const state = useRef({ yaw: 0.53, pitch: 0.19, id, turns, dirty: true });
  const wake = useRef<() => void>();
  useEffect(() => {
    Object.assign(state.current, { id, turns, dirty: true });
    wake.current?.();
  }, [id, turns]);
  useEffect(() => {
    const el = host.current;
    if (!el || !webglAvailable()) return;
    let gl: T.WebGLRenderer;
    try {
      gl = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      return;
    }
    const { domElement: canvas } = gl;
    const scene = new T.Scene();
    const model = makeProjector(false);
    const cam = new T.PerspectiveCamera(25, 1, 0.1, 22);
    const key = new T.DirectionalLight(0xffe2bb, 2.6);
    key.position.set(-4, 6, 5);
    const rim = new T.DirectionalLight(0x99bfff, 2.66);
    rim.position.set(5, 3, -4);
    const fill = new T.HemisphereLight(0xffeeee, 0xffb481, 1.28);
    const glow = new T.PointLight(0xff9632, 0, 3);
    glow.position.set(0, 1.3, 1.62);
    scene.add(key, rim, fill, glow, model.root);
    contactShadows(scene, [
      [0, 0.002, 0, 1.38, 1.1],
      [0, 0.002, 0, 0.96, 0.82],
    ]);
    const ctx = gl.getContext(),
      ext = ctx.getExtension('WEBGL_debug_renderer_info');
    const slow = ext && /swiftshader|llvmpipe/i.test(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL));
    el.append(canvas);
    const goal = state.current;
    let raf = 0,
      time = 0,
      last = 0,
      angle = goal.yaw,
      tilt = goal.pitch,
      handle = goal.turns,
      power = goal.turns ? 1 : 0.08;
    let lost = false,
      shown = false,
      width = 0,
      height = 0;
    function queue() {
      if (!raf && !lost && !document.hidden) raf = requestAnimationFrame(frame);
    }
    function dirty() {
      goal.dirty = true;
      queue();
    }
    function frame(ms: number) {
      raf = 0;
      if (lost || document.hidden) return;
      if (!goal.dirty && ms - last < (slow ? 95 : 33)) {
        queue();
        return;
      }
      const dt = Math.min(0.12, (ms - last) / 1000);
      last = ms;
      time += dt;
      goal.dirty = false;
      const w = el!.clientWidth,
        h = el!.clientHeight;
      if (!w || !h) return;
      if (w !== width || h !== height) {
        width = w;
        height = h;
        cam.aspect = w / h;
        cam.updateProjectionMatrix();
        gl.setPixelRatio(Math.min(devicePixelRatio, slow ? 1 : 1.75, 1100 / Math.max(w, h)));
        gl.setSize(w, h, false);
      }
      const damp = still ? 1 : 1 - Math.exp(-19 * dt);
      angle += (goal.yaw - angle) * damp;
      tilt += (goal.pitch - tilt) * damp;
      handle = still
        ? goal.turns
        : Math.min(goal.turns, handle + Math.min(dt * 2.1, dt * 7 * (goal.turns - handle)));
      power = still ? (goal.turns ? 1 : 0.08) : Math.min(1, 0.08 + handle * 1.44);
      glow.intensity = power * 0.68;
      const radius = 6.25 / Math.min(1, cam.aspect);
      const a = angle + (still || drag.current ? 0 : 0.035 * Math.sin(time * 0.68));
      cam.position.set(
        0.06 + radius * Math.sin(a) * Math.cos(tilt),
        1.06 + radius * Math.sin(tilt),
        0.06 + radius * Math.cos(a) * Math.cos(tilt),
      );
      cam.lookAt(0.06, 1.06, 0.06);
      model.update(time, power, goal.id, handle, still);
      gl.render(scene, cam);
      if (!shown) {
        shown = true;
        reveal(true);
      }
      if (!still) queue();
    }
    function hide() {
      lost = true;
      shown = false;
      reveal(false);
    }
    function restore() {
      lost = false;
      dirty();
    }
    function visibility() {
      last = performance.now();
      dirty();
    }
    canvas.addEventListener('webglcontextlost', hide);
    canvas.addEventListener('webglcontextrestored', restore);
    document.addEventListener('visibilitychange', visibility);
    const observer = new ResizeObserver(dirty);
    observer.observe(el);
    wake.current = dirty;
    dirty();
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      wake.current = undefined;
      document.removeEventListener('visibilitychange', visibility);
      canvas.removeEventListener('webglcontextlost', hide);
      canvas.removeEventListener('webglcontextrestored', restore);
      model.dispose();
      scene.traverse((m) => {
        if (m instanceof T.Mesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
      canvas.remove();
      gl.dispose();
      gl.forceContextLoss();
    };
  }, [still]);

  const pos = state.current;
  const moved = useRef(false);
  function point(yaw: number, pitch: number) {
    pos.yaw = yaw;
    pos.pitch = T.MathUtils.clamp(pitch, -0.1, 0.85);
    wake.current?.();
  }
  return (
    <button
      className={s.booth}
      data-ready={ready || undefined}
      data-lit={turns > 0 || undefined}
      aria-label={ready ? 'Wind projector. Drag or use arrow keys to turn it.' : 'Wind projector'}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        moved.current = false;
        drag.current = {
          pointer: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          start: pos.yaw,
          pitch: pos.pitch,
          slide: false,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!ready || d?.pointer !== e.pointerId) return;
        const dx = d.x - e.clientX,
          dy = e.clientY - d.y;
        if (!d.slide && Math.hypot(dx, dy) < 6) return;
        moved.current = d.slide = true;
        point(d.start + (dx * tau) / Math.max(245, e.currentTarget.clientWidth), d.pitch + dy * 0.006);
      }}
      onLostPointerCapture={() => (drag.current = undefined)}
      onKeyDown={(e) => {
        if (!ready || !['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
        e.preventDefault();
        point(
          pos.yaw + (e.key === 'ArrowRight' ? 0.5 : e.key === 'ArrowLeft' ? -0.5 : 0),
          pos.pitch + (e.key === 'ArrowUp' ? 0.13 : e.key === 'ArrowDown' ? -0.13 : 0),
        );
      }}
      onClick={(e) => {
        if (moved.current && e.detail) return;
        if (ready && Math.cos(pos.yaw) < -0.85) reverse();
        wind();
      }}
    >
      <span ref={host} aria-hidden="true" />
      {!ready && <Engraving turns={turns} />}
    </button>
  );
}

function Engraving({ turns }: { turns: number }) {
  return (
    <svg viewBox="0 0 320 276" fill="#191525" stroke="#eac185" strokeWidth="3" aria-hidden>
      <ellipse cx="160" cy="254" rx="118" ry="11" fill="#0006" stroke="none" />
      <path d="M106 200L67 252H91L126 208M185 200L214 252H234L205 200" />
      {[101, 210].map((x, n) => (
        <g
          key={x}
          style={{ transformOrigin: x + 'px 62px', transform: 'rotate(' + turns * (n ? 172 : 207) + 'deg)' }}
        >
          <circle cx={x} cy="62" r="52" fill="#5b2924" />
          {Array.from({ length: 8 }, (_, i) => (
            <path
              key={i}
              d={'M' + (x - 12) + ' 24q12 -8 24 0l-12 28Z'}
              transform={'rotate(' + 45 * i + ' ' + x + ' 62)'}
            />
          ))}
          <circle cx={x} cy="62" r="9" fill="#d36735" />
        </g>
      ))}
      <rect x="62" y="102" width="189" height="113" rx="9" />
      <rect x="71" y="111" width="170" height="95" rx="3" strokeWidth="1" />
      <path
        d="M88 159L100 119L112 159L100 197Z M200 159L212 119L224 159L212 197Z"
        fill={turns ? '#ffbd63' : '#552c35'}
      />
      <path d="M251 150H270V184H291" strokeWidth="8" fill="none" />
      <circle cx="156" cy="159" r="53" />
      <circle cx="156" cy="159" r="44" fill="#74371b" />
      <circle cx="156" cy="159" r="35" fill={turns ? '#fffbe2' : '#5c5764'} />
      <path d="M132 158Q135 139 155 134" strokeWidth="6" fill="none" />
    </svg>
  );
}
