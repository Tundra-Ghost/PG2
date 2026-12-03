import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import '../src/modifiers/index';
import type { Color, GameState } from '../src/engine/types';
import { chessEngine } from '../src/engine/ChessEngine';
import { getPigeonBotMove, listBotMoves } from '../src/engine/bot';
import { seededRandom } from '../src/engine/prng';
import { applyBossChoice, pendingBossChoice, resolvePlayerChoice } from '../src/engine/bossChoice';
import { MODIFIER_IDS as M } from '../src/modifiers/ids';
import { startReplayState } from '../src/replay/replay';
import { diplomatCards, getDiplomatState } from '../src/story/boss/diplomat';
import * as data from '../src/story/boss/diplomatData';
import { storyBotMove } from '../src/story/botMove';
import { DIPLOMAT_SLIP } from '../src/story/tower4Npcs';

/**
 * The Diplomat's boss balance run (tower-4.md section 14). Viktor is a
 * player-proxy bot: Pigeon at BOSS_VIKTOR_DEPTH that plays a random legal move
 * BOSS_SLIP of the time (decent player: depth 2, 5%), and answers each Treaty
 * by the proxy rule (diplomatProxyAnswer). The Diplomat is Pigeon at
 * BOSS_ARCH_DEPTH with its slips and fixed cards. Bots under fog see only
 * what a player sees.
 *
 * Run: BOSS=diplomat BOSS_OUT=/tmp/d.jsonl pnpm --filter @pigeon-chess/game-core balance:boss
 * Settings (environment): BOSS_GAMES, BOSS_SEED, BOSS_PLIES, BOSS_ARCH_DEPTH,
 * BOSS_VIKTOR_DEPTH, BOSS_SLIP, BOSS_ARCH_SLIP, BOSS_LOADOUT, BOSS_RELICS,
 * BOSS_RULES=0 (Poker Face and Sus only: the Pillar 2 baseline), BOSS_ANSWER
 * (accept or refuse: always answer so), BOSS_TUNE (JSON: { first, refusals, every: [s1, s2], s2: [lost, round], s3: [lost, round] }).
 */

export const LOADOUTS: Record<string, string[]> = {
  none: [],
  fog: [M.footprints, M.holdMyBread],
  abilities: [M.getOverHere, M.retaliatorySwipe],
};


const VALUE: Record<string, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };
const material = (s: GameState, c: Color) => [...s.pieces.values()].filter(p => p.color === c).reduce((n, p) => n + (VALUE[p.type] ?? 3), 0);
const balance = (s: GameState) => material(s, 'white') - material(s, 'black');

function applyTune(): void {
  const t = process.env.BOSS_TUNE ? JSON.parse(process.env.BOSS_TUNE) : null;
  if (!t) return;
  const d = data.DIPLOMAT_TUNING;
  if (t.first !== undefined) d.firstAnswerRound = t.first;
  if (t.refusals !== undefined) d.refusals = t.refusals;
  const sessions = data.SESSIONS as Record<number, { every: number; lost: number; round: number }>;
  if (t.every) t.every.forEach((n: number, i: number) => (sessions[i + 1].every = n));
  if (t.s2) Object.assign(sessions[2], { lost: t.s2[0], round: t.s2[1] });
  if (t.s3) Object.assign(sessions[3], { lost: t.s3[0], round: t.s3[1] });
}

(process.env.BOSS === 'diplomat' ? it : it.skip)('runs the Diplomat balance harness', () => {
  const env = process.env;
  applyTune();
  const games = Number(env.BOSS_GAMES ?? 20);
  const seed0 = Number(env.BOSS_SEED ?? 1);
  const cap = Number(env.BOSS_PLIES ?? 200);
  const bossDepth = Number(env.BOSS_ARCH_DEPTH ?? 2);
  const viktorDepth = Number(env.BOSS_VIKTOR_DEPTH ?? 2);
  const slip = Number(env.BOSS_SLIP ?? 0.05);
  const bossSlip = Number(env.BOSS_ARCH_SLIP ?? DIPLOMAT_SLIP);
  const loadout = env.BOSS_LOADOUT ?? 'none';
  const relics = env.BOSS_RELICS ? env.BOSS_RELICS.split(',') : [];
  const rules = env.BOSS_RULES !== '0';
  const out = env.BOSS_OUT ?? 'diplomat-balance.jsonl';
  if (env.BOSS_FRESH === '1') writeFileSync(out, '');
  const boss = rules ? diplomatCards().map(p => p.id) : [M.pokerFace, M.sus];
  const always = env.BOSS_ANSWER;

  for (let g = 0; g < games; g++) {
    const seed = seed0 + g;
    let state = startReplayState(`dip-${seed}`, seed, LOADOUTS[loadout], boss, { white: relics });
    const slipRandom = seededRandom(seed * 7919 + 17);
    let steps = 0;
    const started = Date.now();
    const answers: { treaty: string; answer: string; round: number }[] = [];
    while (state.status === 'active' && state.moveHistory.length < cap && steps < cap * 3) {
      steps++;
      if (pendingBossChoice(state)) {
        const choice = always ? { id: pendingBossChoice(state)!.id, data: { answer: always } } : resolvePlayerChoice(state)!;
        const s = getDiplomatState(state)!;
        answers.push({ treaty: s.treaty!.id, answer: (choice.data as { answer: string }).answer, round: state.flags.fullMoveNumber });
        state = applyBossChoice(state, choice) ?? state;
        continue;
      }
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
    const s = getDiplomatState(state);
    appendFileSync(out, JSON.stringify({
      seed, loadout, relics, bossDepth, viktorDepth, slip, bossSlip, rules, tune: env.BOSS_TUNE ?? null,
      winner, status: state.status, plies: state.moveHistory.length, capped: state.status === 'active',
      session: s?.session ?? 0, sessionReason: s?.sessionReason ?? null, stats: s?.stats ?? null, answers, drawReason: state.drawReason ?? null,
      finalBalance: balance(state), ms: Date.now() - started,
    }) + '\n');
  }
});
