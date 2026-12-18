// With a local Vite dev server running, refresh the optional still frames
// used when WebGL is unavailable, interrupted, or still loading.
const { chromium } = require('playwright'),
  fs = require('node:fs');
const art = 'src/assets/roost/';
(async () => {
  const web = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  try {
    const page = await web.newPage();
    await page.route('**/proof.html', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Projection</title>' }),
    );
    await page.goto(new URL('proof.html', process.env.BASE_URL || 'http://127.0.0.1:5173/').href);
    for (const name of ['props', 'plates']) {
      const sheets = await page.evaluate(
        async (props) => (await import('/scripts/plates.mjs')).plates(props),
        name === 'props',
      );
      for (const [i, data] of sheets.entries()) {
        const file = art + name + i + '.webp';
        fs.writeFileSync(file, Buffer.from(data, 'base64'));
        console.log(file, fs.statSync(file).size);
      }
    }
  } finally {
    await web.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
