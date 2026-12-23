// A simple bot that plays whole runs, to find crashes and check the difficulty.
// Usage: node roguelike/test/bot.cjs [runs] [bird] [level]
const E = require('../engine.js');

function scoreAction(b, a) {
  const p = E.preview(b, a);
  if (p.win) return 1000;
  let s = 0;
  for (const id of p.hits) s += E.VALUE[b.pieces.find(q => q.id === id).t] * 2 + 1;
  if (p.danger) s -= b.hp <= 1 ? 200 : 45;
  const c = p.after, m = E.threatMap(c), king = c.pieces.find(q => q.t === 'k');
  let safe = 0;
  for (const w of E.walkMoves(c)) if (!m[w.y * 8 + w.x]) safe++;
  s += Math.min(safe, 4) * 1.2;
  // does the new spot aim at the king?
  for (const q of E.legal(c)) if ((q.k === 'walk' || q.k === 'steal') && E.has(c, 'x') === false) {
    const hit = E.at(c, q.x, q.y) && E.chain(c, q.x, q.y, q.dx, q.dy);
    if (hit && hit.includes(king)) { s += 9; break; }
  }
  s -= Math.hypot(c.pig.x - king.x, c.pig.y - king.y) * 0.5;
  s += c.moves.length * 1.5 + (c.poop - b.poop) * 3;
  if (a.k === 'strut') s -= 0.5;
  return s;
}
function choose(b) {
  let best = null, top = -1e9;
  for (const a of E.legal(b)) {
    if (a.k === 'poop' && !E.at(b, a.x, a.y)) continue;
    let s = scoreAction(b, a);
    if (a.k === 'poop') { // value a poop by the best move it opens
      const c = E.preview(b, a).after; let t = -1e9;
      for (const q of E.legal(c)) if (q.k === 'walk' || q.k === 'steal') t = Math.max(t, scoreAction(c, q));
      s = t - 4;
    }
    if (s > top) { top = s; best = a; }
  }
  return best;
}
function battle(run, node) {
  const b = E.makeBattle(run, node);
  let n = 0;
  while (!b.over && n++ < 400) E.act(b, choose(b));
  if (!b.over) { b.over = 'lose'; b.stall = true; }
  return b;
}
function playRun(bird, seed, level, log) {
  const run = E.newRun(bird, seed, level);
  while (!run.over) {
    const c = E.choices(run);
    c.sort((i, j) => rate(run, run.map[run.depth][j]) - rate(run, run.map[run.depth][i]));
    const node = E.enter(run, c[0]);
    if (['fight', 'elite', 'boss'].includes(node.t)) {
      const hp = run.hp, b = battle(run, node);
      E.finishBattle(run, b, node);
      if (log) log(run, node, b, hp);
      if (run.over) break;
      const o = E.offer(run, 3, node.t === 'fight' ? 0 : 2);
      if (o.length) E.addTrinket(run, o[0]);
      if (node.t === 'boss') { E.nextAct(run); continue; }
    } else if (node.t === 'nest') run.hp = Math.min(run.maxHp, run.hp + 2);
    else if (node.t === 'shop') {
      const s = E.makeShop(run);
      if (run.hp < run.maxHp && run.crumbs >= 7) { run.hp++; run.crumbs -= 7; }
      for (const i of s.items) if (run.crumbs >= i.cost && E.canTake(run, i.id)) { run.crumbs -= i.cost; E.addTrinket(run, i.id); }
    } else {
      const ev = E.EVENTS.find(e => e.id === node.id);
      E.applyFx(run, ev.opts.find(o => E.optOpen(run, o)));
    }
    E.leave(run);
  }
  return run;
}
const rate = (run, n) => ({ nest: run.hp < run.maxHp ? 9 : 1, shop: run.crumbs > 15 ? 6 : 2, event: 5, fight: 4, elite: run.hp > 2 ? 4.5 : 0, boss: 1 })[n.t];

module.exports = { choose, battle, playRun };
if (require.main === module) {
  const N = +process.argv[2] || 60, birds = process.argv[3] && process.argv[3] !== 'all' ? [process.argv[3]] : Object.keys(E.BIRDS), level = +process.argv[4] || 0;
  for (const bird of birds) {
    const st = {}; let wins = 0, acts = [0, 0, 0], stall = 0;
    for (let i = 0; i < N; i++) {
      const r = playRun(bird, i * 7919 + 13, level, (run, node, b, hp) => {
        const k = run.act * 6 + run.depth; const s = st[k] = st[k] || { n: 0, win: 0, turns: 0, lost: 0 };
        s.n++; s.win += b.over === 'win'; s.turns += b.turn; s.lost += b.hits; stall += !!b.stall;
      });
      if (r.over === 'win') wins++;
      for (let a = 0; a < r.act; a++) acts[a]++;
    }
    console.log(`${bird}: beat act 1 ${(acts[0] / N * 100) | 0}%, act 2 ${(acts[1] / N * 100) | 0}%, whole run ${(wins / N * 100) | 0}%, stalls ${stall}`);
    console.log('  ' + Object.keys(st).map(k => `${(k / 6 | 0) + 1}.${k % 6 + 1}: ${(st[k].win / st[k].n * 100) | 0}% ${(st[k].turns / st[k].n).toFixed(0)}t -${(st[k].lost / st[k].n).toFixed(1)}`).join(' | '));
  }
}
