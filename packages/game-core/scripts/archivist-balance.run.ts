import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import '../src/modifiers/index';
import type { Color, GameState } from '../src/engine/types';
import { chessEngine } from '../src/engine/ChessEngine';
import { getPigeonBotMove, listBotMoves } from '../src/engine/bot';
import { seededRandom } from '../src/engine/prng';
import { applyBossChoice, resolveBossChoice } from '../src/engine/bossChoice';
import { MODIFIER_IDS as M } from '../src/modifiers/ids';
import { startReplayState } from '../src/replay/replay';
import { archivistCards, getArchivistState } from '../src/story/boss/archivist';
import * as data from '../src/story/boss/archivistData';
import { storyBotMove } from '../src/story/botMove';
import { ARCHIVIST_SLIP } from '../src/story/tower2Npcs';

/**
 * The Archivist's boss balance run (tower-2.md section 14). Viktor is a
 * player-proxy bot: Pigeon at BOSS_VIKTOR_DEPTH that plays a random legal move
 * BOSS_SLIP of the time (decent player: depth 2, 5%). The Archivist is his
 * real self: Pigeon at BOSS_ARCH_DEPTH, his slips (none in Chapter 3), Scripts
 * written by writeScript as the app's worker writes them, his fixed cards.
 *
 * Run: BOSS=archivist BOSS_OUT=/tmp/a.jsonl pnpm --filter @pigeon-chess/game-core balance:boss
 * Settings (environment): BOSS_GAMES, BOSS_SEED, BOSS_PLIES, BOSS_ARCH_DEPTH,
 * BOSS_VIKTOR_DEPTH, BOSS_SLIP, BOSS_ARCH_SLIP, BOSS_LOADOUT, BOSS_RELICS,
 * BOSS_RULES=0 (his fixed cards only: no Scripts, the Pillar 2 baseline),
 * BOSS_TUNE (JSON: { first, length, ch2: [lost, broken, round], ch3: [lost, broken, round], every, rest: [r1, r2] }).
 */

export const LOADOUTS: Record<string, string[]> = {
  none: [],
  tempo: [M.bulletTime, M.gottaGoFast, M.retaliatorySwipe],
  board: [M.tideGoesIn, M.magicRoundabout, M.crystalBall],
  curse: [M.ctrlZ, M.runForrestRun, M.holdMyBread, M.lunchBreak],
};

const VALUE: Record<string, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };
const material = (s: GameState, c: Color) => [...s.pieces.values()].filter(p => p.color === c).reduce((n, p) => n + (VALUE[p.type] ?? 3), 0);
const balance = (s: GameState) => material(s, 'white') - material(s, 'black');

function applyTune(): void {
  const t = process.env.BOSS_TUNE ? JSON.parse(process.env.BOSS_TUNE) : null;
  if (!t) return;
  const d = data as Record<string, unknown>;
  if (t.first !== undefined) d.FIRST_SCRIPT_ROUND = t.first;
  if (t.length !== undefined) d.SCRIPT_LENGTH = t.length;
  if (t.every !== undefined) d.CHAPTER_3_EVERY = t.every;
  if (t.ch2) Object.assign(data.CHAPTER_2 as object, { lost: t.ch2[0], broken: t.ch2[1], round: t.ch2[2] });
  if (t.ch3) Object.assign(data.CHAPTER_3 as object, { lost: t.ch3[0], broken: t.ch3[1], round: t.ch3[2] });
  if (t.rest) { (data.CHAPTERS[1] as { rest: number }).rest = t.rest[0]; (data.CHAPTERS[2] as { rest: number }).rest = t.rest[1]; }
}

(process.env.BOSS === 'archivist' ? it : it.skip)('runs the Archivist balance harness', () => {
  const env = process.env;
  applyTune();
  const games = Number(env.BOSS_GAMES ?? 20);
  const seed0 = Number(env.BOSS_SEED ?? 1);
  const cap = Number(env.BOSS_PLIES ?? 200);
  const archDepth = Number(env.BOSS_ARCH_DEPTH ?? 2);
  const viktorDepth = Number(env.BOSS_VIKTOR_DEPTH ?? 2);
  const slip = Number(env.BOSS_SLIP ?? 0.05);
  const archSlip = Number(env.BOSS_ARCH_SLIP ?? ARCHIVIST_SLIP);
  const loadout = env.BOSS_LOADOUT ?? 'none';
  const relics = env.BOSS_RELICS ? env.BOSS_RELICS.split(',') : [];
  const rules = env.BOSS_RULES !== '0';
  const out = env.BOSS_OUT ?? 'archivist-balance.jsonl';
  if (env.BOSS_FRESH === '1') writeFileSync(out, '');
  const boss = rules ? archivistCards().map(p => p.id) : [M.forgiveMe, M.heavyIsTheCrown];

  for (let g = 0; g < games; g++) {
    const seed = seed0 + g;
    let state = startReplayState(`arch-${seed}`, seed, LOADOUTS[loadout], boss, { white: relics });
    const slipRandom = seededRandom(seed * 7919 + 17);
    const footnoteSwings: { id: string; swing: number }[] = [];
    let open: { id: string; bal: number; ply: number } | null = null;
    let seen = state.eventHistory.length;
    let steps = 0;
    const started = Date.now();
    while (state.status === 'active' && state.moveHistory.length < cap && steps < cap * 3) {
      steps++;
      const choice = resolveBossChoice(state);
      if (choice) {
        state = applyBossChoice(state, choice)!;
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
        move = storyBotMove(state, color, { bot: 'pigeon', depth: archDepth, slip: archSlip, timeBudgetMs: Infinity });
      }
      const before = balance(state);
      if (move) state = chessEngine.applyMove(state, move);
      else if (chessEngine.canShooGerald(state)) state = chessEngine.shooGerald(state);
      else state = chessEngine.passTurn(state);
      // A Footnote's swing: the material change over the 4 plies from when it happens.
      const fresh = state.eventHistory.slice(seen);
      seen = state.eventHistory.length;
      const fired = fresh.find(e => e.modifierId === 'BOSS-archivist' && Object.values(data.FOOTNOTES).some(f => e.title === f.name) && !e.message.startsWith('Footnote in') && !e.message.endsWith('is over.'));
      if (fired && !open) open = { id: fired.title, bal: before, ply: state.moveHistory.length };
      if (open && state.moveHistory.length - open.ply >= 4) {
        footnoteSwings.push({ id: open.id, swing: balance(state) - open.bal });
        open = null;
      }
    }
    const winner = state.status === 'checkmate' ? (state.turn === 'white' ? 'black' : 'white') : null;
    const s = getArchivistState(state);
    appendFileSync(out, JSON.stringify({
      seed, loadout, relics, archDepth, viktorDepth, slip, archSlip, rules, tune: env.BOSS_TUNE ?? null,
      winner, status: state.status, plies: state.moveHistory.length, capped: state.status === 'active',
      chapter: s?.chapter ?? 0, chapterReason: s?.chapterReason ?? null, stats: s?.stats ?? null, footnoteSwings,
      finalBalance: balance(state), ms: Date.now() - started,
    }) + '\n');
  }
});
