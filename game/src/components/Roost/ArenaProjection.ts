import { PerspectiveCamera, Vector3 } from 'three';

/** World units are squares. The south (+Z) edge is the player's home rank. */
export const RAIL = 0.36;
export const DEPTH = 0.27;

export function squareAt(index: number, w: number, h: number) {
  return new Vector3((index % w) + (1 - w) / 2, 0, Math.floor(index / w) + (1 - h) / 2);
}

export function squareName(index: number, w: number, h: number) {
  return String.fromCharCode(97 + (index % w)) + (h - Math.floor(index / w));
}

/**
 * Fit both the front brass rim and the tops of pieces on the far rank.
 * Fit the frustum, not the viewport, so taps are in the same space as the
 * projected polygons even when the host is wider than the table.
 */
export function frameArena(
  camera: PerspectiveCamera,
  w: number,
  h: number,
  width: number,
  height: number,
  tilt: number,
) {
  const span = Math.max(w, h);
  const angle = (Math.max(0, Math.min(width / w < 60 ? tilt * 0.69 : tilt, 52)) * Math.PI) / 180;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const radius = span * 4.45;
  camera.position.set(0, c * radius, s * radius);
  camera.rotation.set(angle - Math.PI / 2, 0, 0);
  camera.aspect = width / height;
  let top = -Infinity,
    bottom = Infinity,
    right = 0;
  function include(x: number, y: number, z: number) {
    const depth = radius - y * c - z * s;
    right = Math.max(right, x / depth);
    top = Math.max(top, (y * s - z * c) / depth);
    bottom = Math.min(bottom, (y * s - z * c) / depth);
  }
  for (const sign of [-1, 1]) {
    const edge = sign * (h / 2 + RAIL);
    for (const y of [0, -DEPTH]) include(w / 2 + RAIL, y, edge);
    include(w / 2 - 0.13, 1.34, sign * (h / 2 - 0.44));
  }
  camera.fov = (Math.atan(Math.max(right / camera.aspect, (top - bottom) / 2) * 1.019) * 360) / Math.PI;
  camera.updateProjectionMatrix();
  // Shift the optical centre vertically so the extra headroom lies on the far edge.
  camera.projectionMatrix.elements[9] = ((top + bottom) * camera.projectionMatrix.elements[5]) / 2;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}

export function projectCell(
  camera: PerspectiveCamera,
  index: number,
  w: number,
  h: number,
  width: number,
  height: number,
) {
  const mid = squareAt(index, w, h);
  const corners = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ].map(([dx, dz]) => {
    const point = new Vector3(mid.x + dx, 0, mid.z + dz).project(camera);
    return { x: (point.x + 1) * width * 0.5, y: (1 - point.y) * height * 0.5 };
  });
  const left = corners[3].x < corners[0].x ? corners[3].x : corners[0].x;
  const top = corners[0].y;
  const cellWidth = Math.max(corners[1].x, corners[2].x) - left;
  const cellHeight = corners[2].y - top;
  return {
    left,
    top,
    width: cellWidth,
    height: cellHeight,
    clipPath:
      'polygon(' +
      corners
        .map((p) => (100 * (p.x - left)) / cellWidth + '% ' + (100 * (p.y - top)) / cellHeight + '%')
        .join(',') +
      ')',
  };
}
