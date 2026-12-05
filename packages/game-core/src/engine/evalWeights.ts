/**
 * Weights for engine/evalTable.ts, middlegame (mg) and endgame (eg).
 * Written by scripts/bot-texel-fit.cjs; do not edit by hand.
 * Starting table: material only.
 */
const N = 217;
const mg = new Array<number>(N).fill(0);
const eg = new Array<number>(N).fill(0);
[100, 310, 320, 500, 900].forEach((v, i) => { mg[i] = v; eg[i] = v; });

export const EVAL_WEIGHTS: { mg: readonly number[]; eg: readonly number[] } = { mg, eg };
