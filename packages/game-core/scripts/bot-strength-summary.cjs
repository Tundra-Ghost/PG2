// Sums up bot-strength.run.ts output: node scripts/bot-strength-summary.cjs file.jsonl [more.jsonl]
const fs = require('fs');
const rows = process.argv.slice(2).flatMap(f => fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)));
const one = rows.filter(r => r.mode === '1v1');
if (one.length) {
  const n = one.length, w = one.filter(r => r.result === 'new').length, l = one.filter(r => r.result === 'old').length, d = n - w - l;
  const score = (w + d / 2) / n;
  const elo = score > 0 && score < 1 ? Math.round(-400 * Math.log10(1 / score - 1)) : score >= 1 ? Infinity : -Infinity;
  const adj = one.filter(r => r.adjudicated).length;
  const ms = k => Math.round(one.reduce((s, r) => s + r.msPerMove[k], 0) / n);
  console.log(`1v1: ${n} games, new ${w} won, ${l} lost, ${d} drawn (${adj} scored at the cap). Score ${(score * 100).toFixed(1)}%, about ${elo} Elo. ms/move new ${ms('new')}, old ${ms('old')}`);
}
const two = rows.filter(r => r.mode === '2v1');
for (const bot of ['new', 'old']) {
  const r = two.filter(x => x.bot === bot);
  if (!r.length) continue;
  const c = k => r.filter(x => x.outcome === k).length;
  console.log(`2v1 ${bot} bot: ${r.length} games, bot ${c('bot')}, team ${c('team')}, draws ${c('draw')} (${r.filter(x => x.adjudicated).length} scored at the cap). ms/move ${Math.round(r.reduce((s, x) => s + x.msPerMove, 0) / r.length)}`);
}
