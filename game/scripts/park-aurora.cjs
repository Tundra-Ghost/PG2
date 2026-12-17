// Run node scripts/park-aurora.cjs to bake the sky for both the panorama and
// the static park. Never spend hundreds of brush strokes on the first frame.
const { chromium } = require('playwright');
const { writeFileSync } = require('node:fs');
const { resolve } = require('node:path');

function paint() {
  const canvas = document.createElement('canvas');
  canvas.width = 1152;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 1152, 384);
  ctx.globalCompositeOperation = 'lighter';
  let seed = 7221;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const { sin, cos } = Math;
  // Trace the lower edge of each curtain. Knots that double back across
  // the previous segment give narrower, more luminous folds in perspective.
  function drape(knots, far) {
    for (let k = 0; k < knots.length - 1; k++) {
      const a = knots[Math.max(0, k - 1)],
        b = knots[k],
        c = knots[k + 1],
        d = knots[Math.min(k + 2, knots.length - 1)];
      const steps = Math.ceil(Math.hypot(b[0] - c[0], b[1] - c[1]) * 1.85);
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const at = (j) =>
          b[j] +
          0.5 *
            t *
            (c[j] -
              a[j] +
              t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * b[j] - a[j] - 3 * c[j] + d[j])));
        const x = at(0),
          y = at(1),
          u = k + t;
        const height = (far ? 92 : 130) + 34 * sin(u * 1.36) + 25 * rnd() + 40 * cos(0.67 * u) ** 2;
        const curl = 44 * sin(u * 1.5) + 32 * cos(u * 0.64);
        const intensity = (0.115 + 0.09 * rnd() ** 3 + 0.036 * sin(u * 20)) * (0.74 + 0.22 * sin(u * 0.92));
        const grad = ctx.createLinearGradient(x, y + 38, x, y - height);
        grad.addColorStop(0, '#000000');
        grad.addColorStop(19 / (height + 38), far ? '#230b3f' : '#005435');
        grad.addColorStop(36 / (height + 38), far ? '#9960f4' : '#8cffc3');
        grad.addColorStop(46 / (height + 38), far ? '#9d19ff' : '#15ffae');
        grad.addColorStop(0.63, far ? '#480a8a' : '#00b1dc');
        grad.addColorStop(0.84, far ? '#051763' : '#0a56ab');
        grad.addColorStop(1, '#000000');
        ctx.globalAlpha = intensity * (far ? 0.69 : 1) * sin((Math.PI * x) / 1152) ** 2;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.15;
        ctx.beginPath();
        ctx.moveTo(x - 0.17 * curl, y + 38);
        ctx.bezierCurveTo(x - 0.05 * curl, y, x + 0.28 * curl, y - 0.27 * height, x + curl, y - height);
        ctx.stroke();
      }
    }
  }
  drape(
    [
      [0, 204],
      [193, 170],
      [239, 184],
      [310, 137],
      [415, 99],
      [421, 122],
      [387, 153],
      [540, 129],
      [719, 206],
      [786, 226],
      [960, 117],
      [1152, 177],
    ],
    true,
  );
  drape(
    [
      [0, 180],
      [148, 135],
      [225, 178],
      [303, 229],
      [396, 249],
      [371, 227],
      [420, 201],
      [540, 170],
      [621, 184],
      [668, 237],
      [743, 241],
      [825, 195],
      [920, 209],
      [875, 183],
      [975, 134],
      [1152, 195],
    ],
    false,
  );

  const glow = document.createElement('canvas');
  glow.width = 1152;
  glow.height = 384;
  const soft = glow.getContext('2d');
  soft.drawImage(canvas, 0, 0);
  ctx.globalAlpha = 0.68;
  ctx.filter = 'blur(7px)';
  ctx.drawImage(glow, 0, 0);
  ctx.globalAlpha = 0.42;
  ctx.filter = 'blur(19px)';
  ctx.drawImage(glow, 0, 0);
  ctx.filter = 'none';
  ctx.globalAlpha = 1;
  for (let i = 0; i < 320; i++) {
    const x = 60 + 1032 * rnd(),
      y = 32 + 259 * rnd();
    const s = 0.35 + 1.45 * rnd() ** 3;
    ctx.fillStyle = i % 5 === 0 ? '#ffe9a4' : '#c4eaff';
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
  }

  // A little constellation above the fountain. The clapper hangs free.
  ctx.translate(576, 285);
  ctx.scale(0.76, 0.69);
  ctx.translate(-576, -258);
  const bell = [
    [576, 237],
    [559, 249],
    [555, 270],
    [546, 280],
    [606, 280],
    [597, 270],
    [593, 249],
  ];
  ctx.strokeStyle = '#ffdb90cd';
  ctx.lineWidth = 1.75;
  ctx.beginPath();
  for (const [x, y] of bell) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.stroke();
  for (const [x, y] of [...bell, [576, 288], [576, 228]]) {
    ctx.fillStyle = '#fffde8';
    ctx.shadowColor = '#ffb137';
    ctx.shadowBlur = 9;
    ctx.fillRect(x - 1, y - 5, 2, 10);
    ctx.fillRect(x - 5, y - 1, 10, 2);
    ctx.beginPath();
    ctx.arc(x, y, 2.45, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas.toDataURL('image/webp', 0.91).split(',')[1];
}

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const image = Buffer.from(await page.evaluate(paint), 'base64');
    if (image.toString('ascii', 8, 12) !== 'WEBP') throw Error('WebP unavailable');
    writeFileSync(resolve(__dirname, '../src/components/ParkMenu/aurora.webp'), image);
    console.log(image.length, 'bytes');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
