// Run via cinema-plates.cjs against the dev server. The same sets, camera,
// key light and hold poses supply the illustrated edition of each insert.
import * as T from 'three';
import { miniature } from '../src/components/Roost/Miniature';
import { belfry } from '../src/components/Roost/BelfryMiniatures';
import { stageProp } from '../src/components/Roost/CinemaSet';
import { frameShot, moveProp } from '../src/components/Roost/CinemaStage';

import { objects, tableaux } from '../src/components/Roost/PlateIndex';
export function plates(props) {
  const cells = props ? objects : tableaux;
  const ids = Object.keys(cells).sort((a, b) => cells[a] - cells[b]);
  if (ids.some((key, i) => cells[key] !== i)) throw new Error('Check plate numbering');
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  const [width, height, cols, rows] = props ? [276, 276, 5, 4] : [512, 384, 3, 4];
  renderer.setSize(width * 2, height * 2);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(24, width / height, 10, 13000);
  const key = new T.DirectionalLight(0xffe9cf, 1.45);
  key.position.set(0.36, 0.83, 1);
  const rim = new T.DirectionalLight(0xb2e6ff, 3.16);
  rim.position.set(-0.75, 0.6, -1);
  const glow = new T.PointLight(0xffb85c, props ? 71800 : 23500, 1170);
  glow.position.set(0, 65, 364);
  scene.add(key, rim, glow, new T.HemisphereLight(0xffecf9, 0x5d5687, 0.79));

  const art = document.createElement('canvas');
  art.width = width * cols;
  art.height = height * rows;
  const ctx = art.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  const sheets = [];
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i],
      cell = i % (cols * rows);
    const cut = {
      index: 0,
      shot: { camera: 'prop', action: 'speak', moment: props ? undefined : id, seconds: 5 },
      side: 0,
      marks: [],
      prop: props ? id : undefined,
      speaker: -2,
      start: 0,
    };
    const act = props ? null : miniature(id, belfry);
    const group = act ? act.group : stageProp(id);
    if (act) act.seek(act.tableau);
    else moveProp(group, cut, 0, true);
    scene.add(group);
    frameShot(camera, cut, 0, camera.aspect, true);
    renderer.render(scene, camera);
    ctx.drawImage(
      renderer.domElement,
      (cell % cols) * width,
      Math.floor(cell / cols) * height,
      width,
      height,
    );
    scene.remove(group);
    group.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) m?.dispose();
    });
    if (cell === cols * rows - 1 || i === ids.length - 1) {
      sheets.push(art.toDataURL('image/webp', 0.91).split(',')[1]);
      ctx.clearRect(0, 0, art.width, art.height);
    }
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return sheets;
}
