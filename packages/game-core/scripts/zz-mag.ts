import '../src/modifiers/index';
import { chessEngine } from '../src/engine/ChessEngine';
import { getMagnusBotMove, magnusStats } from '../src/engine/magnus';
import { getPigeonBotMove } from '../src/engine/bot';
const nodes: number[] = []; const ms: number[] = [];
for (let g = 0; g < 6; g++) {
  let s = chessEngine.getInitialState(); s.prngSeed = g + 1; s.prngState = g + 1; s = chessEngine.beginTurn(s);
  for (let ply = 0; ply < 70 && s.status === 'active'; ply++) {
    let m;
    if (s.turn === 'black') { const t = Date.now(); m = getMagnusBotMove(s, 'black', { depth: 4, timeBudgetMs: Infinity }); ms.push(Date.now() - t); nodes.push(magnusStats.nodes); }
    else m = getPigeonBotMove(s, 'white', { depth: 2, timeBudgetMs: Infinity });
    if (!m) break; s = chessEngine.applyMove(s, m);
  }
}
nodes.sort((a, b) => a - b); ms.sort((a, b) => a - b);
const q = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
console.log(`magnus d4: moves ${nodes.length}, nodes p50 ${q(nodes, .5)} p90 ${q(nodes, .9)} p99 ${q(nodes, .99)} max ${nodes.at(-1)} | ms p50 ${q(ms, .5)} p90 ${q(ms, .9)} max ${ms.at(-1)} | ${(ms.reduce((a, b) => a + b) / nodes.reduce((a, b) => a + b) * 1000).toFixed(1)} µs/node`);
