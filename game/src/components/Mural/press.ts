import { woodcut } from './woodcut';

const gold = '#e8b66a';
const script = '900 68px Cinzel,serif';
const face = '600 26px "Barlow Condensed",sans-serif';

function frame(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#060b19');
  sky.addColorStop(0.64, '#1b1a30');
  sky.addColorStop(1, '#090f1d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const halo = ctx.createRadialGradient(w / 2, h * 0.59, 20, w / 2, h * 0.59, w * 0.76);
  halo.addColorStop(0, '#825573cc');
  halo.addColorStop(0.55, '#16324491');
  halo.addColorStop(1, '#0f152000');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  let seed = 197;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    ctx.fillStyle = i % 4 === 0 ? '#ffd099' : '#92e9ec';
    ctx.globalAlpha = rnd() * 0.65;
    const r = rnd() ** 3 * 2 + 0.2;
    ctx.fillRect(x, y, r, 1.45 * r);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#e2b475aa';
  ctx.lineWidth = 2;
  ctx.strokeRect(27, 30, w - 54, h - 60);
  ctx.lineWidth = 1;
  ctx.strokeRect(36, 39, w - 72, h - 78);
  for (const side of [-1, 1])
    for (const up of [-1, 1]) {
      ctx.save();
      ctx.translate(side === 1 ? 36 : w - 36, up === 1 ? 39 : h - 39);
      ctx.scale(side, up);
      ctx.strokeStyle = gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-8, 159);
      ctx.lineTo(21, 114);
      ctx.lineTo(21, 59);
      ctx.lineTo(59, 21);
      ctx.lineTo(114, 21);
      ctx.lineTo(159, -8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(17, 17);
      ctx.lineTo(21, 41);
      ctx.lineTo(53, 53);
      ctx.lineTo(41, 21);
      ctx.fillStyle = gold;
      ctx.fill();
      ctx.restore();
    }
}

function skyline(ctx: CanvasRenderingContext2D, base: number, w: number) {
  ctx.save();
  ctx.translate(w / 2, base);
  for (let i = -11; i <= 11; i++) {
    const x = i * 54;
    const y = -Math.round(36 + Math.abs(i) ** 1.65 * 7 + Math.sin(i * 3.4) * 53);
    ctx.fillStyle = '#19233d';
    ctx.strokeStyle = '#476a8499';
    ctx.lineWidth = 1.5;
    ctx.fillRect(x - 23, y, 52, -y);
    ctx.strokeRect(x - 23, y, 52, -y);
    ctx.beginPath();
    ctx.moveTo(x + 7, y);
    ctx.lineTo(x + 7, y - 28);
    ctx.stroke();
    for (let n = y + 11; n < -12; n += 20)
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = (i * j + n) % 9 === 0 ? '#ffd07188' : '#85c7cb2b';
        ctx.fillRect(x - 19 + j * 12, n, 5, 8);
      }
  }
  ctx.restore();
}

// A local print. No player name, camera capture or online service.
export async function proofPrint(indices: number[], long: boolean, portrait: boolean) {
  const art = new Image();
  art.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(woodcut(indices, true, long));
  await Promise.all([art.decode(), document.fonts?.load(script), document.fonts?.load(face)]);
  const canvas = document.createElement('canvas');
  canvas.width = portrait ? 1170 : 1690;
  canvas.height = portrait ? 2532 : 1120;
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('The printer could not open a canvas.');
  frame(ctx, w, h);
  const mid = portrait ? 1390 : 537;
  if (portrait) {
    skyline(ctx, mid + 55, w);
    ctx.save();
    ctx.translate(w / 2, mid - 108);
    ctx.strokeStyle = '#c79a6b50';
    for (const r of [496, 520, 531, 539]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 72; i++) {
      ctx.rotate(Math.PI / 36);
      ctx.beginPath();
      ctx.moveTo(0, -539);
      ctx.lineTo(0, i % 6 ? -570 : -639);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.textAlign = 'center';
  const width = portrait ? w - 108 : 1500;
  const height = (width * 850) / 1500;
  ctx.save();
  ctx.shadowColor = '#030711';
  ctx.shadowBlur = 23;
  ctx.shadowOffsetY = 14;
  ctx.drawImage(art, (w - width) / 2, mid - height / 2, width, height);
  ctx.restore();
  ctx.fillStyle = gold;
  ctx.font = script;
  ctx.fillText('Pigeon Chess', w / 2, portrait ? 1908 : 1021);
  ctx.font = face;
  ctx.fillStyle = '#aadbd8';
  ctx.fillText(
    'T H E   N I G H T   P A I N T E R S     ◆     ' +
      (indices.length === 12 ? 'F I N A L   P R I N T' : 'A R T I S T ’ S   P R O O F'),
    w / 2,
    portrait ? 1976 : 1062,
  );
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No print'))), 'image/png'),
  );
}
