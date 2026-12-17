import * as T from 'three';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { webglAvailable } from '../Board3D/webgl';
import { prefersCalm } from '../../settings';
import { actor } from './CastModel';
import { cast } from './CastData';
import { chirp } from './CastVoice';

type Props = { id: number; speaking: boolean; still: ReactNode };
export default function Stage({ id, speaking, still }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [rendered, setRendered] = useState<number | null>(null);
  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    const rig = cast(id);
    let stopVoice: (() => void) | undefined;
    let spokenAt = -Infinity;
    function talk() {
      if (!speaking) return;
      spokenAt = performance.now();
      stopVoice = chirp(rig);
    }
    function fallback() {
      const timer = setTimeout(talk, 0);
      return () => {
        clearTimeout(timer);
        stopVoice?.();
      };
    }
    if (!webglAvailable()) return fallback();
    let gl: T.WebGLRenderer;
    try {
      gl = new T.WebGLRenderer({ canvas: target, alpha: true, antialias: true });
    } catch {
      return fallback();
    }

    const scene = new T.Scene();
    const key = new T.DirectionalLight(0xffe3be, 1.36);
    key.position.set(1.5, 3, 4);
    const rim = new T.DirectionalLight(rig.accent, 2.62);
    rim.position.set(-1, 1, -1);
    scene.add(key, rim, new T.HemisphereLight(0xfff3fc, 0x806f96, 0.68));
    const camera = new T.OrthographicCamera(-340, 340, 340, -340, 1, 3000);
    camera.position.z = 1450;
    const calm = prefersCalm();
    let frameId = 0,
      last = -100,
      look = 0,
      desired = 0,
      started = 0;
    let live = true,
      suspended = false;
    let model: ReturnType<typeof actor> | undefined;
    const move = (e: PointerEvent) => {
      const rect = target.getBoundingClientRect();
      desired =
        T.MathUtils.clamp(((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -1, 1) * (id >= 8 ? -1 : 1);
    };
    const animate = (now: number) => {
      if (!model || !live || suspended) return;
      if (!calm) frameId = requestAnimationFrame(animate);
      if (now - last < 41 || (document.hidden && !calm)) return;
      last = now;
      look += (desired - look) * 0.11;
      model.pose(calm ? 0 : (now - started) * 0.001, Math.max(0, now - spokenAt) * 0.001, look, calm);
      gl.render(scene, camera);
    };
    const resize = () => {
      if (!live || suspended) return;
      const size = Math.min(600, Math.max(280, target.clientWidth * devicePixelRatio));
      gl.setSize(size, size, false);
      if (!model) return;
      cancelAnimationFrame(frameId);
      last = -100;
      animate(performance.now());
      setRendered(id);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(target);
    resize();
    const restored = () => {
      suspended = false;
      resize();
    };
    const lost = (event: Event) => {
      event.preventDefault();
      suspended = true;
      cancelAnimationFrame(frameId);
      setRendered(null);
    };
    target.addEventListener('webglcontextlost', lost);
    target.addEventListener('webglcontextrestored', restored);
    const texture = new T.TextureLoader().load(
      rig.map,
      (map) => {
        if (!live) return;
        map.colorSpace = T.SRGBColorSpace;
        map.anisotropy = 4;
        model = actor(scene, rig, map);
        started = performance.now();
        talk();
        resize();
        if (!calm) window.addEventListener('pointermove', move);
      },
      undefined,
      () => {
        if (live) talk();
      },
    );
    return () => {
      live = false;
      window.removeEventListener('pointermove', move);
      observer.disconnect();
      target.removeEventListener('webglcontextlost', lost);
      target.removeEventListener('webglcontextrestored', restored);
      stopVoice?.();
      cancelAnimationFrame(frameId);
      model?.dispose();
      texture.dispose();
      gl.dispose();
      // Dialogue may swap the speaker dozens of times in a campaign. Release
      // detached canvases without disturbing a Strict Mode remount.
      queueMicrotask(() => {
        if (!target.isConnected) gl.forceContextLoss();
      });
    };
  }, [id, speaking]);
  return (
    <>
      {rendered !== id && still}
      <canvas
        ref={canvas}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: rendered === id ? 1 : 0,
          transform: id >= 8 ? 'scaleX(-1)' : undefined,
        }}
      />
    </>
  );
}
