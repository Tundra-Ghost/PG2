import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import '../src/modifiers/index';
import type { Color, GameState } from '../src/engine/types';
import { chessEngine } from '../src/engine/ChessEngine';
import { getPigeonBotMove, listBotMoves } from '../src/engine/bot';
import { seededRandom } from '../src/engine/prng';
import { MODIFIER_IDS as M } from '../src/modifiers/ids';
import { startReplayState } from '../src/replay/replay';
import { getGroundskeeperState, groundskeeperCards } from '../src/story/boss/groundskeeper';
import * as data from '../src/story/boss/groundskeeperData';
import { storyBotMove } from '../src/story/botMove';
import { GROUNDSKEEPER_SLIP } from '../src/story/tower3Npcs';

/**
 * The Groundskeeper's boss balance run (tower-3.md section 14). Viktor is a
 * player-proxy bot: Pigeon at BOSS_VIKTOR_DEPTH that plays a random legal move
 * BOSS_SLIP of the time (decent player: depth 2, 5%). The Groundskeeper is
 * Pigeon at BOSS_ARCH_DEPTH with her slips and her fixed cards.
 *
 * Run: BOSS=groundskeeper BOSS_OUT=/tmp/g.jsonl pnpm --filter @pigeon-chess/game-core balance:boss
 * Settings (environment): BOSS_GAMES, BOSS_SEED, BOSS_PLIES, BOSS_ARCH_DEPTH,
 * BOSS_VIKTOR_DEPTH, BOSS_SLIP, BOSS_ARCH_SLIP, BOSS_LOADOUT, BOSS_RELICS,
 * BOSS_RULES=0 (her mower only: the Pillar 2 baseline),
 * BOSS_TUNE (JSON: { first, every, hedge, compost, ring, trample, sizes: [s1, s2, s3], summer: [lost, round], mushroom: [lost, round] }).
 */

export const LOADOUTS: Record<string, string[]> = {
  none: [],
  armies: [M.zergRush, M.crabRave, M.holdMyBread],
  abilities: [M.yeet, M.getOffMyLawn, M.retaliatorySwipe],
};

const VALUE: Record<string, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };
const material = (s: GameState, c: Color) => [...s.pieces.values()].filter(p => p.color === c).reduce((n, p) => n + (VALUE[p.type] ?? 3), 0);
const balance = (s: GameState) => material(s, 'white') - material(s, 'black');

function applyTune(): void {
  const t = process.env.BOSS_TUNE ? JSON.parse(process.env.BOSS_TUNE) : null;
  if (!t) return;
  const d = data.GROUNDSKEEPER_TUNING;
  if (t.first !== undefined) d.firstPlantRound = t.first;
  if (t.every !== undefined) d.every = t.every;
  if (t.hedge !== undefined) d.hedgeRounds = t.hedge;
  if (t.compost !== undefined) d.compostRounds = t.compost;
  if (t.ring !== undefined) d.ringRounds = t.ring;
  if (t.trample !== undefined) d.trample = t.trample;
  const seasons = data.SEASONS as Record<number, { rowSize: number; lost: number; round: number }>;
  if (t.sizes) t.sizes.forEach((n: number, i: number) => (seasons[i + 1].rowSize = n));
  if (t.summer) Object.assign(seasons[2], { lost: t.summer[0], round: t.summer[1] });
  if (t.mushroom) Object.assign(seasons[3], { lost: t.mushroom[0], round: t.mushroom[1] });
}

(process.env.BOSS === 'groundskeeper' ? it : it.skip)('runs the Groundskeeper balance harness', () => {
  const env = process.env;
  applyTune();
  const games = Number(env.BOSS_GAMES ?? 20);
  const seed0 = Number(env.BOSS_SEED ?? 1);
  const cap = Number(env.BOSS_PLIES ?? 200);
  const bossDepth = Number(env.BOSS_ARCH_DEPTH ?? 2);
  const viktorDepth = Number(env.BOSS_VIKTOR_DEPTH ?? 2);
  const slip = Number(env.BOSS_SLIP ?? 0.05);
  const bossSlip = Number(env.BOSS_ARCH_SLIP ?? GROUNDSKEEPER_SLIP);
  const loadout = env.BOSS_LOADOUT ?? 'none';
  const relics = env.BOSS_RELICS ? env.BOSS_RELICS.split(',') : [];
  const rules = env.BOSS_RULES !== '0';
  const out = env.BOSS_OUT ?? 'groundskeeper-balance.jsonl';
  if (env.BOSS_FRESH === '1') writeFileSync(out, '');
  const boss = rules ? groundskeeperCards().map(p => p.id) : [M.theRoomba];

  for (let g = 0; g < games; g++) {
    const seed = seed0 + g;
    let state = startReplayState(`gk-${seed}`, seed, LOADOUTS[loadout], boss, { white: relics });
    const slipRandom = seededRandom(seed * 7919 + 17);
    let steps = 0;
    const started = Date.now();
    while (state.status === 'active' && state.moveHistory.length < cap && steps < cap * 3) {
      steps++;
      const color = state.turn;
      let move;
      if (color === 'white') {
        if (slip > 0 && slipRandom() < slip) {
          const moves = listBotMoves(state, color);
          move = moves.length ? moves[Math.floor(slipRandom() * moves.length)] : null;
        } else move = getPigeonBotMove(state, color, { depth: viktorDepth, timeBudgetMs: Infinity });
      } else {
        move = storyBotMove(state, color, { bot: 'pigeon', depth: bossDepth, slip: bossSlip, timeBudgetMs: Infinity });
      }
      if (move) state = chessEngine.applyMove(state, move);
      else if (chessEngine.canShooGerald(state)) state = chessEngine.shooGerald(state);
      else state = chessEngine.passTurn(state);
    }
    const winner = state.status === 'checkmate' ? (state.turn === 'white' ? 'black' : 'white') : null;
    const s = getGroundskeeperState(state);
    appendFileSync(out, JSON.stringify({
      seed, loadout, relics, bossDepth, viktorDepth, slip, bossSlip, rules, tune: env.BOSS_TUNE ?? null,
      winner, status: state.status, plies: state.moveHistory.length, capped: state.status === 'active',
      season: s?.season ?? 0, seasonReason: s?.seasonReason ?? null, stats: s?.stats ?? null,
      finalBalance: balance(state), ms: Date.now() - started,
    }) + '\n');
  }
});
