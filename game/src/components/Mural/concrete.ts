import * as T from 'three';

// A single plate shared by the retaining wall and its warm strip of
// lamplight. Reconstructible at any time after a lost WebGL context.
export function concrete() {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 768;
  const c = canvas.getContext('2d')!;
  let code = 3307;
  const rand = () => (code = (Math.imul(code, 1664525) + 1013904223) >>> 0) / 4294967296;
  const layer = c.createLinearGradient(0, 0, 0, 768);
  layer.addColorStop(0, '#0d0f1c');
  layer.addColorStop(0.26, '#34404f');
  layer.addColorStop(0.68, '#252e42');
  layer.addColorStop(1, '#0f1019');
  c.fillStyle = layer;
  c.fillRect(0, 0, 1536, 768);
  for (let row = 0; row < 12; row++)
    for (let i = -1; i < 12; i++) {
      const x = 128 * i + (row % 2) * 64,
        y = row * 64;
      c.fillStyle = rand() > 0.52 ? '#ffdeb00b' : '#30282016';
      c.fillRect(x, y, 128, 64);
      c.fillStyle = '#08081488';
      c.fillRect(x, y, 2, 64);
      c.fillRect(x, y, 128, 2);
      c.fillStyle = '#d1dbff36';
      c.fillRect(x + 2, y + 2, 125, 1.5);
      for (let z = 0; z < 30; z++) {
        c.fillStyle = z % 3 ? '#0309374f' : '#839ccb29';
        c.fillRect(x + rand() * 127, y + rand() * 62, rand() * 6, 1 + rand() * 2);
      }
      if (rand() > 0.7) {
        const spot = c.createLinearGradient(x, y, x, y + 105);
        spot.addColorStop(0, '#050c1640');
        spot.addColorStop(1, '#15132100');
        c.fillStyle = spot;
        c.fillRect(x + 1, y + 1, 4 + rand() * 10, 105);
      }
    }
  for (const side of [0, 1]) {
    const x = side ? 1450 : 86;
    const g = c.createRadialGradient(x, 200, 0, x, 200, 460);
    g.addColorStop(0, side ? '#77bcf4ab' : '#ffb466c5');
    g.addColorStop(0.5, side ? '#5e90dd3e' : '#f486372f');
    g.addColorStop(1, '#33122200');
    c.fillStyle = g;
    c.fillRect(0, 0, 1536, 768);
  }
  const pic = c.getImageData(0, 0, 1536, 768);
  for (let i = 0; i < pic.data.length; i += 4) {
    const fog = (rand() - 0.5) * 19;
    for (let j = 0; j < 3; j++) pic.data[i + j] += fog;
  }
  c.putImageData(pic, 0, 0);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function gleam() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const aura = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  aura.addColorStop(0, '#ffffffed');
  aura.addColorStop(0.19, '#fffffe62');
  aura.addColorStop(0.59, '#ffffff18');
  aura.addColorStop(1, '#ffffff00');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(canvas);
}
