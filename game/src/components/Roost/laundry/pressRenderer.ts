import { OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { mangle } from './Mangle';

export function pressRenderer(canvas: HTMLCanvasElement) {
  const machine = mangle();
  const camera = new OrthographicCamera(-3.2, 3.2, 3.2 / 1.5, -3.2 / 1.5, 0.1, 60);
  camera.position.set(1, 1.6, 12);
  camera.lookAt(0, 0, 0.3);
  const scene = new Scene();
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  scene.add(machine.group);
  let previous = 0;
  return {
    paint(time: number, spin: number, progress: number, still: boolean, count: number) {
      const width = Math.max(
        252,
        Math.min(1050, Math.ceil(canvas.clientWidth * Math.min(window.devicePixelRatio, 2))),
      );
      if (previous !== width) {
        renderer.setSize(width, Math.round(width / 1.5), false);
        previous = width;
      }
      machine.setPins(count);
      machine.animate(time, spin, progress, still);
      renderer.render(scene, camera);
    },
    dispose() {
      machine.dispose();
      renderer.dispose();
    },
  };
}
