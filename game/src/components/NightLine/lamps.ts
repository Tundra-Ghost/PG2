import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// A pair of working signal lamps. Both fit entirely in front of the
// folded wings. Unfinished adventures pay no geometry or draw-call cost.
export function platformLamp(scene: T.Scene, side: -1 | 1) {
  const lantern = new T.Group();
  const frame: T.BufferGeometry[] = [];
  const cylinder = (hi: number, lo: number, y: number, h: number) => {
    frame.push(new T.CylinderGeometry(hi, lo, h, 8).translate(0, y, 0));
  };
  cylinder(0.31, 0.37, 0.055, 0.11);
  cylinder(0.21, 0.27, 0.134, 0.072);
  cylinder(0.28, 0.21, 0.192, 0.078);
  cylinder(0.26, 0.25, 0.747, 0.052);
  cylinder(0.32, 0.33, 0.788, 0.04);
  cylinder(0.105, 0.31, 0.912, 0.207);
  cylinder(0.055, 0.106, 1.056, 0.094);
  frame.push(new T.TorusGeometry(0.098, 0.023, 5, 16).translate(0, 1.187, 0));
  for (let i = 0; i < 8; i++) {
    const angle = ((i + 0.5) * Math.PI) / 4;
    frame.push(new T.BoxGeometry(0.025, 0.538, 0.042).translate(0, 0.475, 0.248).rotateY(angle));
  }
  const mesh = mergeGeometries(frame);
  frame.forEach((geo) => geo.dispose());
  lantern.add(
    new T.Mesh(
      mesh,
      new T.MeshPhongMaterial({ color: 0xa56d28, emissive: 0x341820, shininess: 80, specular: 0xffcc76 }),
    ),
  );
  const glass = new T.Mesh(
    new T.CylinderGeometry(0.24, 0.225, 0.51, 8),
    new T.MeshBasicMaterial({ color: side < 0 ? 0xffac3d : 0x37ecff }),
  );
  glass.position.y = 0.476;
  lantern.add(glass);
  const trim = new T.Mesh(
    new T.OctahedronGeometry(0.148),
    new T.MeshBasicMaterial({ color: side < 0 ? 0xfff6b0 : 0xf1ffff }),
  );
  trim.scale.set(0.54, 1, 0.54);
  trim.position.set(0, 0.47, 0.224);
  lantern.add(trim);
  lantern.position.set(side * 3.94, 0.015, 2.54);
  scene.add(lantern);
  return (t: number) => {
    const shimmer = 0.86 + 0.09 * Math.cos(t * 4.5 + side) + 0.046 * Math.sin(t * 9);
    glass.material.color.setHex(side < 0 ? 0xffac3d : 0x37ecff).multiplyScalar(shimmer);
  };
}
