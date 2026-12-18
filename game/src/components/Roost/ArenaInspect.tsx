import { useLayoutEffect, useRef, useState } from 'react';
import * as T from 'three';
import { tableSet } from '../Board3D/silversmith';
import { webglAvailable } from '../Board3D/webgl';
import { prefersCalm, type AppSettings } from '../../settings';
import { ornaments } from './ArenaOrnaments';
import { carve } from './ArenaRelief';
import { qualityListener, preference, hardwareDetail } from './ArenaQuality';
import type { Unit, Fighter } from './types';
import { traits } from './lore';
import s from './Arena.module.css';

type Props = { unit: Unit & Partial<Fighter>; settings: AppSettings; phase?: number; finish?: number };

/** The codex and active table share exactly the same sculpture and attachments. */
export default function ArenaInspect({ unit, settings, phase, finish }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stamp = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);
  const [turn, setTurn] = useState(0);
  const script = useRef<(degrees: number) => void>();
  const visible = settings.board3d && !fallback;
  const name = unit.hidden
    ? 'Hidden piece'
    : [unit.kind, unit.evo, unit.mutation]
        .map((k) => k && (traits[k]?.[0] ?? k))
        .filter(Boolean)
        .join(' · ');
  useLayoutEffect(() => {
    const c = stamp.current?.getContext('2d');
    if (!c) return;
    c.setTransform(200, 0, 0, 200, 100, 100);
    c.clearRect(-0.5, -0.5, 1, 1);
    carve(c, unit, settings.highContrast);
  }, [visible, unit.kind, unit.enemy, unit.hidden, settings.highContrast]);
  useLayoutEffect(() => {
    const target = canvas.current;
    if (!target) return;
    if (!webglAvailable()) {
      setFallback(true);
      return;
    }
    let gl: T.WebGLRenderer;
    try {
      gl = new T.WebGLRenderer({
        canvas: target,
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
    } catch {
      setFallback(true);
      return;
    }
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(29, 1, 0.1, 20);
    camera.position.set(0, 1.57, 3.73);
    const set = tableSet(scene, finish),
      decor = ornaments(set);
    const piece = decor.fighter({ at: 0, hp: 1, maxHp: 1, enemy: false, ...unit }, false, phase);
    piece.rotation.y = 0;
    const bounds = new T.Box3().setFromObject(piece);
    const size = bounds.getSize(new T.Vector3());
    // A turntable pivot through the axis, independent of an asymmetric weapon.
    const focus = size.y * 0.5;
    piece.position.y = 0.096;
    // Shade into the foot without running a shadow pass on a second renderer.
    const plinth = new T.CylinderGeometry(0.54, 0.62, 0.094, 48);
    const positions = plinth.getAttribute('position');
    const colors = new T.BufferAttribute(new Float32Array(3 * positions.count), 3);
    for (let i = 0; i < positions.count; ++i) {
      const edge = Math.hypot(positions.getX(i), positions.getZ(i)) > 0.5;
      const light = edge ? 1 : 0.03;
      colors.setXYZ(i, light, light, light);
    }
    plinth.setAttribute('color', colors);
    const base = new T.Mesh(
      plinth,
      new T.MeshPhongMaterial({ color: 0x332740, vertexColors: true, specular: 0x705336, shininess: 72 }),
    );
    const trim = new T.Mesh(
      new T.TorusGeometry(0.542, 0.016, 6, 50),
      new T.MeshBasicMaterial({ color: 0xdaa359 }),
    );
    trim.rotation.x = -Math.PI * 0.5;
    trim.position.y = 0.093;
    base.position.y = 0.045;
    scene.add(piece, base, trim);
    let start: number | undefined,
      yaw = 0.27,
      auto = true,
      frame = 0,
      last = 0;
    const calm = settings.reduceMotion || prefersCalm();
    const autoQuality = hardwareDetail(gl.getContext());
    const powerSaving = () =>
      preference() === 'Battery' || (preference() === 'Auto' && autoQuality === 'Battery');
    let battery = powerSaving();
    function render(t = performance.now()) {
      cancelAnimationFrame(frame);
      if (document.hidden) return;
      if (auto && !calm && !battery) {
        frame = requestAnimationFrame(render);
        if (t - last < 46) return;
        yaw += Math.min(0.06, (t - last) * 0.00047);
        last = t;
      }
      piece.rotation.y = yaw;
      gl.render(scene, camera);
    }
    const resize = new ResizeObserver(() => {
      const w = target.clientWidth,
        h = target.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.position.z = Math.max(1.65, size.y + 0.33, 1.46 / camera.aspect) / 0.505;
      camera.lookAt(0, focus + 0.044, 0);
      camera.updateProjectionMatrix();
      gl.setPixelRatio(Math.min(devicePixelRatio, 1.7, 700 / w));
      gl.setSize(w, h, false);
      last = 0;
      render();
    });
    resize.observe(target);
    function rotate(degrees: number) {
      auto = false;
      yaw = (degrees * Math.PI) / 180;
      setTurn(Math.round(((degrees % 360) + 360) % 360) % 360);
      render();
    }
    script.current = rotate;
    target.onpointerdown = (e) => {
      if (!e.isPrimary) return;
      start = e.clientX;
      target.setPointerCapture(e.pointerId);
      auto = false;
    };
    target.onpointermove = (e) => {
      if (start === undefined || !e.isPrimary) return;
      rotate((yaw * 180) / Math.PI + (e.clientX - start) * 1.5);
      start = e.clientX;
    };
    target.onlostpointercapture = () => {
      start = undefined;
    };
    const resume = () => render();
    document.addEventListener('visibilitychange', resume);
    const stop = qualityListener(() => {
      battery = powerSaving();
      last = 0;
      render();
    });
    const lost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    target.addEventListener('webglcontextlost', lost);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', resume);
      resize.disconnect();
      stop();
      script.current = undefined;
      target.onpointerdown = target.onpointermove = target.onlostpointercapture = null;
      target.removeEventListener('webglcontextlost', lost);
      base.geometry.dispose();
      base.material.dispose();
      trim.geometry.dispose();
      trim.material.dispose();
      decor.dispose();
      set.dispose();
      gl.dispose();
    };
  }, [
    visible,
    unit.kind,
    unit.evo,
    unit.mutation,
    unit.enemy,
    unit.boss,
    unit.hidden,
    phase,
    finish,
    settings.reduceMotion,
  ]);
  return (
    <div className={s.turntable}>
      {visible ? (
        <canvas
          ref={canvas}
          role="slider"
          aria-label={'Rotate ' + name}
          tabIndex={0}
          aria-valuemin={0}
          aria-valuemax={359}
          aria-valuenow={turn}
          onKeyDown={(e) => {
            const next =
              e.key === 'ArrowRight'
                ? turn + 15
                : e.key === 'ArrowLeft'
                  ? turn - 15
                  : e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? 359
                      : null;
            if (next !== null) {
              e.preventDefault();
              script.current?.(next);
            }
          }}
        />
      ) : (
        <canvas
          key="stamp"
          ref={stamp}
          width={200}
          height={200}
          className={s.stamp}
          aria-label={name}
          role="img"
        />
      )}
      {visible && <small aria-hidden="true">↔ Rotate</small>}
    </div>
  );
}
