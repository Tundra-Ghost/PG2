// Keep this QA server and its dependency cache separate from regular dev sessions.
const path = require('node:path');
async function local(output) {
  const { createServer } = await import('vite');
  const root = path.resolve(__dirname, '../..');
  const cacheDir = path.join(output, 'cache');
  const server = await createServer({
    root,
    cacheDir,
    logLevel: 'warn',
    server: {
      host: '127.0.0.1',
      port: 0,
      watch: null,
      hmr: false,
      open: false,
      fs: { allow: [path.dirname(root), cacheDir] },
    },
  });
  try {
    await server.listen();
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    const game = {};
    for (const file of [
      'campaign',
      'battle',
      'lore',
      'hand',
      'Chapter',
      'archive',
      'getaway',
      'ArenaScout',
      'balancePlayer',
      'winterLights',
    ]) {
      const lib = await server.ssrLoadModule('/src/components/Roost/' + file + '.ts');
      Object.assign(game, lib);
    }
    return { game, origin, close: () => server.close() };
  } catch (e) {
    await server.close();
    throw e;
  }
}
module.exports = local;
