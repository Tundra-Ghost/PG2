// BASE_URL=http://localhost:5173/ node scripts/render-ivory.cjs
const { chromium } = require('playwright');
const { writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage();
    await p.goto((process.env.BASE_URL ?? 'http://localhost:5173/') + 'src/main.tsx');
    const data = await p.evaluate(async () => (await import('/scripts/ivory-render.ts')).render());
    const buffer = Buffer.from(data, 'base64');
    if (buffer.toString('ascii', 8, 12) !== 'WEBP') throw Error('WebP unavailable');
    writeFileSync(resolve(__dirname, '../src/assets/roost/ivory.webp'), buffer);
    console.log(buffer.length, 'bytes');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
