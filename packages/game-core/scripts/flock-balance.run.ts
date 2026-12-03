import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import '../src/modifiers/index';
import type { Color, GameState } from '../src/engine/types';
import { chessEngine } from '../src/engine/ChessEngine';
import { getPigeonBotMove, listBotMoves } from '../src/engine/bot';
import { seededRandom } from '../src/engine/prng';
import { MODIFIER_IDS as M } from '../src/modifiers/ids';
import { startReplayState } from '../src/replay/replay';
import { flockCards, flockLean, getFlockState, leadingBloc } from '../src/story/boss/flock';
import * as data from '../src/story/boss/flockData';
import { storyBotMove } from '../src/story/botMove';

/**
 * The Flock's boss balance run (tower-5.md section 14). Viktor is a
 * player-proxy bot: Pigeon at BOSS_VIKTOR_DEPTH that plays a random legal move
 * BOSS_SLIP of the time (decent player: depth 2, 5%). The Flock is Pigeon at
 * BOSS_ARCH_DEPTH with the bloc lean and its fixed cards.
 *
 * Run: BOSS=flock BOSS_OUT=/tmp/f.jsonl pnpm --filter @pigeon-chess/game-core balance:boss
 * Settings: BOSS_GAMES, BOSS_SEED, BOSS_PLIES, BOSS_ARCH_DEPTH, BOSS_VIKTOR_DEPTH,
 * BOSS_SLIP, BOSS_ARCH_SLIP, BOSS_RULES=0 (The Birds only: the Pillar 2 baseline),
 * BOSS_FIRST (capture this bloc first: doves, hawks or crumbs), BOSS_LEANCHECK=1
 * (also search without the lean, to count how often the lean changes the move),
 * BOSS_TUNE (JSON: { first, margin, every: [s1, s2, s3], s2: [lost, blocs, round], s3: [lost, blocs, round] }).
 */

const VALUE: Record<string, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };
const material = (s: GameState, c: Color) => [...s.pieces.values()].filter(p => p.color === c).reduce((n, p) => n + (VALUE[p.type] ?? 3), 0);

function applyTune(): void {
  const t = process.env.BOSS_TUNE ? JSON.parse(process.env.BOSS_TUNE) : null;
  if (!t) return;
  const d = data.FLOCK_TUNING;
  if (t.first !== undefined) d.firstStartRound = t.first;
  if (t.margin !== undefined) d.leanMargin = t.margin;
  if (t.slip !== undefined) d.slip = t.slip;
  const sittings = data.SITTINGS as Record<number, { every: number; lost: number; blocs: number; round: number }>;
  if (t.every) t.every.forEach((n: number, i: number) => (sittings[i + 1].every = n));
  if (t.s2) Object.assign(sittings[2], { lost: t.s2[0], blocs: t.s2[1], round: t.s2[2] });
  if (t.s3) Object.assign(sittings[3], { lost: t.s3[0], blocs: t.s3[1], round: t.s3[2] });
}

(process.env.BOSS === 'flock' ? it : it.skip)('runs the Flock balance harness', () => {
  const env = process.env;
  applyTune();
  const games = Number(env.BOSS_GAMES ?? 20);
  const seed0 = Number(env.BOSS_SEED ?? 1);
  const cap = Number(env.BOSS_PLIES ?? 200);
  const bossDepth = Number(env.BOSS_ARCH_DEPTH ?? 2);
  const viktorDepth = Number(env.BOSS_VIKTOR_DEPTH ?? 2);
  const slip = Number(env.BOSS_SLIP ?? 0.05);
  const bossSlip = Number(env.BOSS_ARCH_SLIP ?? data.FLOCK_TUNING.slip);
  const rules = env.BOSS_RULES !== '0';
  const first = env.BOSS_FIRST as data.Bloc | undefined;
  const leanCheck = env.BOSS_LEANCHECK === '1';
  const out = env.BOSS_OUT ?? 'flock-balance.jsonl';
  if (env.BOSS_FRESH === '1') writeFileSync(out, '');
  const boss = rules ? flockCards().map(p => p.id) : [M.theBirds];

  for (let g = 0; g < games; g++) {
    const seed = seed0 + g;
    let state = startReplayState(`flock-${seed}`, seed, [], boss, {});
    const slipRandom = seededRandom(seed * 7919 + 17);
    const started = Date.now();
    const lean = { checked: 0, changed: 0, cost: 0, byBloc: {} as Record<string, [number, number]> };
    let skipped = 0;
    while (state.status === 'active' && state.moveHistory.length < cap) {
      const color = state.turn;
      let move;
      if (color === 'white') {
        if (slip > 0 && slipRandom() < slip) {
          const moves = listBotMoves(state, color);
          move = moves.length ? moves[Math.floor(slipRandom() * moves.length)] : null;
        } else if (first && rules) {
          // A "capture this bloc first" plan: take a capture of that bloc when the search allows one.
          const s = getFlockState(state)!;
          const best = getPigeonBotMove(state, color, { depth: viktorDepth, timeBudgetMs: Infinity, lean: (st, m) => {
            const target = st.pieces.get(m.to);
            const index = target ? s.voters[target.id] : undefined;
            return index !== undefined && data.VOTERS[index].bloc === first ? 1 : 0;
          }, leanMargin: 100 });
          move = best;
        } else move = getPigeonBotMove(state, color, { depth: viktorDepth, timeBudgetMs: Infinity });
      } else {
        move = storyBotMove(state, color, { bot: 'pigeon', depth: bossDepth, slip: bossSlip, timeBudgetMs: Infinity });
        if (leanCheck && rules && move && flockLean(state)) {
          const plain = getPigeonBotMove(state, color, { depth: bossDepth, timeBudgetMs: Infinity });
          const bloc = leadingBloc(state, getFlockState(state)!);
          const entry = (lean.byBloc[bloc] ??= [0, 0]);
          lean.checked++;
          entry[0]++;
          if (plain && (plain.from !== move.from || plain.to !== move.to)) {
            lean.changed++;
            entry[1]++;
          }
        }
      }
      if (move) state = chessEngine.applyMove(state, move);
      else if (chessEngine.canShooGerald(state)) state = chessEngine.shooGerald(state);
      else {
        skipped++;
        state = chessEngine.passTurn(state);
      }
    }
    const winner = state.status === 'checkmate' ? (state.turn === 'white' ? 'black' : 'white') : null;
    const s = getFlockState(state);
    appendFileSync(out, JSON.stringify({
      seed, rules, first: first ?? null, bossDepth, viktorDepth, slip, bossSlip, tune: env.BOSS_TUNE ?? null,
      winner, status: state.status, plies: state.moveHistory.length, capped: state.status === 'active', skipped,
      sitting: s?.sitting ?? 0, sittingReason: s?.sittingReason ?? null, stats: s?.stats ?? null, lean: leanCheck ? lean : null,
      drawReason: state.drawReason ?? null, finalBalance: material(state, 'white') - material(state, 'black'), ms: Date.now() - started,
    }) + '\n');
  }
});
