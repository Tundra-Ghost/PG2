import { bird } from './bird';
import * as T from 'three';
import { useEffect, useRef } from 'react';
import { webglAvailable } from '../Board3D/webgl';
import { prefersCalm } from '../../settings';

// The Regent and the courier share a skeleton. The head and bill rotate around independent pivots.
export default function Actor({ dark }: { dark: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !webglAvailable()) return;
    let gl: T.WebGLRenderer;
    try {
      gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return;
    }
    gl.setSize(384, 384, false);
    const world = new T.Scene(),
      camera = new T.PerspectiveCamera(32, 1, 0.05, 50);
    camera.position.set(dark ? -0.55 : 0.55, 1.48, 5.21);
    camera.lookAt(dark ? -0.55 : 0.55, 1.48, 0);
    let live = true;
    const model = bird(world, dark, () => {
      if (live) gl.render(world, camera);
    });
    const key = new T.DirectionalLight(0xffe3ac, 3.4),
      back = new T.DirectionalLight(dark ? 0xda4bff : 0x48ebff, 5);
    key.position.set(3, 4, 4);
    back.position.set(-3, 1, -2);
    world.add(key, back, new T.HemisphereLight(0xe8eaff, 0x9472bd, 1.5));
    let id = 0,
      last = -100;
    const start = performance.now(),
      calm = prefersCalm();
    function frame(now: number) {
      if (!calm) id = requestAnimationFrame(frame);
      if (now - last < 40 || (document.hidden && !calm)) return;
      last = now;
      model.animate((now - start) / 1000, calm);
      gl.render(world, camera);
    }
    frame(start);
    return () => {
      live = false;
      cancelAnimationFrame(id);
      model.dispose();
      gl.dispose();
    };
  }, [dark]);
  return <canvas ref={ref} aria-hidden="true" />;
}
