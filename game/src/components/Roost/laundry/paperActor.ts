import { Group, Mesh, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { dove, wing } from './ManglePaper';
import { lightBox } from './MangleFoundry';
import { mouth, type Syllable } from '../CastVoice';

/** The ticket from the press, now on the other side of the counter. */
export function porter(canvas: HTMLCanvasElement, calm: boolean, notes: Syllable[], zero: number) {
  const gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  const scene = new Scene();
  const camera = new OrthographicCamera(-1.42, 1.42, 1.42, -1.42, 0.1, 30);
  camera.position.set(0.08, 0.2, 7);
  camera.lookAt(0, 0.2, 0);
  const rim = lightBox();
  rim.uniforms.life.value = 1;
  const stamp = new Group();
  const body = new Mesh(dove(), rim),
    fore = new Mesh(wing(false), rim),
    back = new Mesh(wing(true), rim);
  fore.position.set(-0.237, 0.042, 0.256);
  back.position.set(-0.174, 0.095, -0.231);
  back.scale.y = 0.876;
  stamp.add(body, fore, back);
  scene.add(stamp);
  let raf = 0,
    last = -100,
    dead = false;
  const length = Math.max(3.4, (notes.at(-1)?.at ?? 0) + 0.7);
  const draw = (now: number) => {
    raf = 0;
    if (dead || document.hidden) return;
    const sec = calm ? 0 : Math.max(0, (now - zero) * 0.001);
    if (!calm && sec < length) raf = requestAnimationFrame(draw);
    if (now - last < 40 && raf) return;
    last = now;
    const syllable = calm ? 0 : mouth(notes, sec);
    const t = Math.min(sec, length);
    const breath = calm ? 0 : Math.sin(3 * t);
    const lean = calm ? 0 : Math.sin(t * 1.7 + 0.5) * 0.16;
    const flap = calm ? 0 : Math.sin(t * 8) * Math.exp(-t * 2) * 0.6;
    stamp.position.set(-0.055, -0.03 + 0.028 * breath + 0.05 * syllable, 0);
    stamp.rotation.set(0.02 + 0.06 * breath, -0.15 + lean, -0.12 + 0.07 * syllable + 0.025 * breath);
    fore.rotation.set(0.21 + flap + 0.13 * breath, 0.05 + 0.08 * breath, -0.14 + 0.15 * syllable);
    back.rotation.set(-0.24 - flap - 0.24 * breath, 0.06, 0.04 - 0.07 * syllable);
    gl.render(scene, camera);
  };
  const refresh = () => {
    if (dead) return;
    cancelAnimationFrame(raf);
    const size = Math.max(210, Math.min(840, Math.ceil(canvas.clientWidth * Math.min(2, devicePixelRatio))));
    gl.setSize(size, size, false);
    last = -100;
    draw(performance.now());
  };
  const observer = new ResizeObserver(refresh);
  observer.observe(canvas);
  document.addEventListener('visibilitychange', refresh);
  refresh();
  return () => {
    dead = true;
    cancelAnimationFrame(raf);
    observer.disconnect();
    document.removeEventListener('visibilitychange', refresh);
    for (const mesh of [body, fore, back]) mesh.geometry.dispose();
    rim.dispose();
    gl.dispose();
  };
}
