import * as THREE from 'three';
import { FRAME_BAND, FRAME_DEPTH } from './look3d';
import { cameraDirection, screenUp, snapAzimuth, MIN_TAP_PX, type View3D } from './board3dMath';

export const NORMAL_LENS = 18;
const LONG_LENS = 2;
type Size = { w: number; h: number };
type Focus = { from: number; to: number };

// Frame the whole table and keep enough depth in the receding row for
// a fingertip. Use the actual perspective projection, including the rim
// and headroom. Wider displays retain the original room perspective.
export function tableCamera(camera: THREE.PerspectiveCamera, files: number, ranks: number) {
  /**
   * The part of the board the camera fits: all of it, or the focused files (2v1 on a phone).
   * Where the board really ends, the whole wooden frame stays in view (FRAME_BAND, look3d.ts):
   * its top corners, and its bottom corners, since a tilted board shows its near side whichever
   * way it is turned.
   */
  const fitPointsFor = (focus: { from: number; to: number } | undefined) => {
    const left = (focus ? focus.from : 0) - files / 2;
    const right = (focus ? focus.to : files) - files / 2;
    const ml = !focus || focus.from === 0 ? FRAME_BAND : 0;
    const mr = !focus || focus.to === files ? FRAME_BAND : 0;
    const far = -ranks / 2 - FRAME_BAND;
    const near = ranks / 2 + FRAME_BAND;
    return [
      new THREE.Vector3(left - ml, 0, far),
      new THREE.Vector3(right + mr, 0, far),
      new THREE.Vector3(left - ml, 0, near),
      new THREE.Vector3(right + mr, 0, near),
      new THREE.Vector3(left - ml, -FRAME_DEPTH, far),
      new THREE.Vector3(right + mr, -FRAME_DEPTH, far),
      new THREE.Vector3(left - ml, -FRAME_DEPTH, near),
      new THREE.Vector3(right + mr, -FRAME_DEPTH, near),
      // Far pieces' heads.
      new THREE.Vector3(left, 0.8, -ranks / 2),
      new THREE.Vector3(right, 0.8, -ranks / 2),
      new THREE.Vector3(left, 0.8, ranks / 2),
      new THREE.Vector3(right, 0.8, ranks / 2),
    ];
  };
  const ndc = new THREE.Vector3();
  const target = new THREE.Vector3();
  const fit = (size: Size, points: THREE.Vector3[], v: View3D, fov: number) => {
    camera.fov = fov;
    const dir = cameraDirection(v);
    const up = screenUp(v);
    camera.up.set(up.x, 0, up.z);
    camera.aspect = size.w / size.h;
    let dist = (22 * NORMAL_LENS) / fov;
    target.set(0, 0, 0);
    const right = new THREE.Vector3();
    const camUp = new THREE.Vector3();
    for (let i = 0; i < 6; i++) {
      camera.position.set(target.x + dir.x * dist, target.y + dir.y * dist, target.z + dir.z * dist);
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity;
      for (const p of points) {
        ndc.copy(p).project(camera);
        minX = Math.min(minX, ndc.x);
        maxX = Math.max(maxX, ndc.x);
        minY = Math.min(minY, ndc.y);
        maxY = Math.max(maxY, ndc.y);
      }
      const halfH = dist * Math.tan((fov * Math.PI) / 360);
      const halfW = halfH * camera.aspect;
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      camUp.setFromMatrixColumn(camera.matrixWorld, 1);
      target
        .addScaledVector(right, ((minX + maxX) / 2) * halfW)
        .addScaledVector(camUp, ((minY + maxY) / 2) * halfH);
      dist *= Math.max((maxX - minX) / 2, (maxY - minY) / 2) / 0.97;
    }
    camera.position.set(target.x + dir.x * dist, target.y + dir.y * dist, target.z + dir.z * dist);
    // A narrow lens puts the camera far away: keep near and far close around the board, or
    // the depth buffer runs out of precision and the table shows through the squares.
    const reach = Math.max(files, ranks) + 4;
    camera.near = Math.max(0.1, dist - reach);
    camera.far = dist + reach;
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    camera.updateMatrixWorld();
  };

  const top = new THREE.Vector3(),
    inside = new THREE.Vector3();
  function tapHeight(size: Size, focus: Focus | undefined, view: View3D) {
    const { x, z } = screenUp(view);
    const left = (focus?.from ?? 0) - files / 2;
    const right = (focus?.to ?? files) - files / 2;
    const column = Math.abs(x) > 0.5 ? (x < 0 ? left : right) : (left + right) / 2;
    const rank = Math.abs(z) > 0.5 ? (z < 0 ? -ranks / 2 : ranks / 2) : 0;
    top.set(column, 0, rank).project(camera);
    inside.set(column - x, 0, rank - z).project(camera);
    return (Math.abs(inside.y - top.y) * size.h) / 2;
  }

  let cachedKey = '';
  let lens = NORMAL_LENS;
  let frame: THREE.Vector3[] = [];
  return (view: View3D, size: Size, focus?: Focus) => {
    // The lens stays still during an orbit. Fit once per settled angle
    // and box size. The moving camera still follows the finger every frame.
    const azimuth = snapAzimuth(view.azimuth);
    const tilt = Math.round(view.tilt);
    const key = [size.w, size.h, focus?.from, focus?.to, tilt, azimuth].join('/');
    if (cachedKey !== key) {
      cachedKey = key;
      frame = fitPointsFor(focus);
      const fixed = { azimuth, tilt };
      let low = LONG_LENS,
        high = NORMAL_LENS;
      const room = (n: number) => {
        fit(size, frame, fixed, n);
        return tapHeight(size, focus, fixed) >= MIN_TAP_PX + 0.15;
      };
      if (room(high)) lens = high;
      else if (!room(low)) lens = low;
      else {
        for (let i = 0; i < 5; i++) {
          const mid = (low + high) / 2;
          if (room(mid)) low = mid;
          else high = mid;
        }
        lens = low;
      }
    }
    fit(size, frame, view, lens);
  };
}
