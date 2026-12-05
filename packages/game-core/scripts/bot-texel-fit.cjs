// Texel tuning: fits the weights in src/engine/evalWeights.ts to self-play results.
// Data from scripts/bot-texel-data.run.ts (one JSON position per line).
//
//   node scripts/bot-texel-fit.cjs data1.jsonl [data2.jsonl ...]
//   TEXEL_WRITE=1 writes the weights file; without it the fit only reports.
//   TEXEL_L2, TEXEL_LR, TEXEL_EPOCHS tune the fit.
//
// Model: score = untuned + sum(count * (mg * phase + eg * (1 - phase))), White's side.
// Loss: mean squared error between the game result and sigmoid(K * score / 400),
// plus an optional pull back toward the prior (the hand-set score as a table). The default
// TEXEL_L2 is very weak under Adam's scaled steps; the fixed epochs and frozen squares and
// piece values are what keep the fit near the prior.
// The term layout below copies evalTable.ts: change both together (the data script
// writes FEATURE_COUNT into each row, and the fit stops if it differs).
// K is fitted first with the starting weights, then fixed. Games are split
// 90/10 by game id; the held-out error is reported so overfitting shows.
const fs = require('fs');
const path = require('path');

const FEATURES = 217;
const MATERIAL = [100, 310, 320, 500, 900];
const files = process.argv.slice(2);
if (!files.length) {
  console.error('usage: node scripts/bot-texel-fit.cjs data.jsonl [...]');
  process.exit(1);
}
// TEXEL_FOLD: which tenth of the games is held out (0 to 9), or -1 for none.
const FOLD = Number(process.env.TEXEL_FOLD ?? 0);
const train = [];
const test = [];
for (const file of files) {
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line) continue;
    const row = JSON.parse(line);
    if (row.n !== undefined && row.n !== FEATURES) throw new Error(`${file}: written with ${row.n} terms, this script knows ${FEATURES}`);
    const idx = Int32Array.from(row.f.map(x => x[0]));
    const cnt = Float64Array.from(row.f.map(x => x[1]));
    const pos = { idx, cnt, p: row.p, u: row.u, r: row.r };
    ((Math.imul(row.g, 0x9e3779b1) >>> 16) % 10 === FOLD ? test : train).push(pos);
  }
}
console.log(`positions: ${train.length} train, ${test.length} held out`);

// The prior: Magnus's hand-set score written as a table. The fit starts here and is pulled back toward it.
const F_SQUARE = 5;
const F_BISHOP_PAIR = F_SQUARE + 6 * 32;
const F_DOUBLED = F_BISHOP_PAIR + 1;
const F_PASSED = F_DOUBLED + 2;
const F_ROOK_OPEN = F_PASSED + 8;
const F_ROOK_HALF_OPEN = F_ROOK_OPEN + 1;
function prior() {
  const mg = new Float64Array(FEATURES);
  const eg = new Float64Array(FEATURES);
  MATERIAL.forEach((v, i) => { mg[i] = v; eg[i] = v; });
  const centre = { 1: [24, 12, -4, -28], 2: [14, 10, 2, -10], 4: [6, 4, 0, -6] };
  for (let r = 0; r < 8; r++) {
    for (let e = 0; e < 4; e++) {
      const cell = r * 4 + e;
      const d = Math.min(3, Math.floor(Math.max(3.5 - e, Math.abs(r - 3.5))));
      for (const t of [1, 2, 4]) {
        mg[F_SQUARE + t * 32 + cell] = centre[t][d];
        eg[F_SQUARE + t * 32 + cell] = centre[t][d];
      }
      const steps = r - 1;
      if (steps >= 0) {
        mg[F_SQUARE + cell] = steps * 6 + (e >= 2 && steps >= 2 ? 8 : 0);
        eg[F_SQUARE + cell] = steps * 14 + (e >= 2 && steps >= 2 ? 8 : 0);
      }
      // King: tucked on its home rank in the middlegame, central in the endgame.
      mg[F_SQUARE + 5 * 32 + cell] = r === 0 ? (e <= 1 ? 30 : e === 2 ? 15 : 0) : -20;
      eg[F_SQUARE + 5 * 32 + cell] = [20, 10, 0, -15][d];
    }
  }
  mg[F_BISHOP_PAIR] = eg[F_BISHOP_PAIR] = 30;
  mg[F_DOUBLED] = eg[F_DOUBLED] = -12;
  mg[F_ROOK_OPEN] = eg[F_ROOK_OPEN] = 20;
  mg[F_ROOK_HALF_OPEN] = eg[F_ROOK_HALF_OPEN] = 10;
  return { mg, eg };
}
const start = prior();
const mg = Float64Array.from(start.mg);
const eg = Float64Array.from(start.eg);

const score = pos => {
  let s = pos.u;
  for (let k = 0; k < pos.idx.length; k++) {
    const i = pos.idx[k];
    s += pos.cnt[k] * (mg[i] * pos.p + eg[i] * (1 - pos.p));
  }
  return s;
};
const sigmoid = (k, s) => 1 / (1 + Math.pow(10, (-k * s) / 400));
const error = (rows, k) => !rows.length ? NaN : rows.reduce((e, pos) => e + (pos.r - sigmoid(k, score(pos))) ** 2, 0) / rows.length;

// K: golden-section search on the starting weights.
let lo = 0.1;
let hi = 3;
for (let it = 0; it < 40; it++) {
  const a = hi - (hi - lo) / 1.618;
  const b = lo + (hi - lo) / 1.618;
  if (error(train, a) < error(train, b)) hi = b;
  else lo = a;
}
const K = (lo + hi) / 2;
console.log(`K = ${K.toFixed(3)}, start error train ${error(train, K).toFixed(5)}, held out ${error(test, K).toFixed(5)}`);

// Adam on mean squared error.
const LAMBDA = Number(process.env.TEXEL_L2 ?? 2e-7);
const LR = Number(process.env.TEXEL_LR ?? 2);
const EPOCHS = Number(process.env.TEXEL_EPOCHS ?? 300);
// TEXEL_EPOCHS=0 writes the prior itself.
// TEXEL_SQUARES=1 fits the square tables too (needs far more games); by default they stay at the prior.
const FREEZE_SQUARES = process.env.TEXEL_SQUARES !== '1';
// Piece values stay at the catalog's (pieceValue.ts) unless TEXEL_MATERIAL=1: card pieces use the catalog, so
// moving only the standard pieces' values makes trades between the two wrong.
const FREEZE_MATERIAL = process.env.TEXEL_MATERIAL !== '1';
const m1 = new Float64Array(2 * FEATURES);
const m2 = new Float64Array(2 * FEATURES);
const grad = new Float64Array(2 * FEATURES);
const ln10 = Math.log(10);
let best = { err: error(test, K), mg: Float64Array.from(mg), eg: Float64Array.from(eg), epoch: 0 };
for (let epoch = 1; epoch <= EPOCHS; epoch++) {
  grad.fill(0);
  for (const pos of train) {
    const s = score(pos);
    const q = sigmoid(K, s);
    // d/ds (r - q)^2 = -2 (r - q) q (1 - q) K ln10 / 400
    const d = (-2 * (pos.r - q) * q * (1 - q) * K * ln10) / 400;
    for (let k = 0; k < pos.idx.length; k++) {
      const i = pos.idx[k];
      grad[i] += d * pos.cnt[k] * pos.p;
      grad[FEATURES + i] += d * pos.cnt[k] * (1 - pos.p);
    }
  }
  for (let j = 0; j < 2 * FEATURES; j++) {
    const i = j % FEATURES;
    if (FREEZE_SQUARES && i >= F_SQUARE && i < F_BISHOP_PAIR) continue;
    if (FREEZE_MATERIAL && i < MATERIAL.length) continue;
    const w = j < FEATURES ? mg[i] : eg[i];
    let g = grad[j] / train.length;
    if (i >= MATERIAL.length) g += LAMBDA * (w - (j < FEATURES ? start.mg[i] : start.eg[i]));
    m1[j] = 0.9 * m1[j] + 0.1 * g;
    m2[j] = 0.999 * m2[j] + 0.001 * g * g;
    const step = (LR * (m1[j] / (1 - 0.9 ** epoch))) / (Math.sqrt(m2[j] / (1 - 0.999 ** epoch)) + 1e-12);
    if (j < FEATURES) mg[i] -= step;
    else eg[i] -= step;
  }
  if (epoch % 10 === 0 || epoch === EPOCHS) {
    const held = error(test, K);
    // With nothing held out (TEXEL_FOLD=-1), the last epoch is kept.
    if (!test.length || held < best.err) best = { err: held, mg: Float64Array.from(mg), eg: Float64Array.from(eg), epoch };
    if (epoch % 50 === 0) console.log(`epoch ${epoch}: train ${error(train, K).toFixed(5)}, held out ${held.toFixed(5)}`);
  }
}
console.log(`best held-out error ${best.err.toFixed(5)} at epoch ${best.epoch}`);

if (process.env.TEXEL_WRITE !== '1') {
  console.log('not written (set TEXEL_WRITE=1)');
  process.exit(0);
}
const round = a => Array.from(a, v => Math.round(v));
const out = path.resolve(__dirname, '../src/engine/evalWeights.ts');
const fmt = a => {
  const r = round(a);
  const lines = [];
  for (let i = 0; i < r.length; i += 16) lines.push('  ' + r.slice(i, i + 16).join(', ') + ',');
  return lines.join('\n');
};
fs.writeFileSync(out, `/**
 * Weights for engine/evalTable.ts, middlegame (mg) and endgame (eg), in
 * centipawns. Fitted by scripts/bot-texel-fit.cjs on ${train.length + test.length} self-play
 * positions (K ${K.toFixed(3)}, ${test.length ? `held-out error ${best.err.toFixed(5)}` : `${best.epoch} epochs, no games held out`}). Do not edit by hand:
 * rerun the fit. The order of the terms is in evalTable.ts (featureName).
 */
const mg: readonly number[] = [
${fmt(best.mg)}
];

const eg: readonly number[] = [
${fmt(best.eg)}
];

export const EVAL_WEIGHTS: { mg: readonly number[]; eg: readonly number[] } = { mg, eg };
`);
console.log(`wrote ${out}`);
