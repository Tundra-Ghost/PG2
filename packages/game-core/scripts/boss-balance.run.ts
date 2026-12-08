import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import '../src/modifiers/index';
import type { Color, GameState } from '../src/engine/types';
import { chessEngine } from '../src/engine/ChessEngine';
import { botSlipMove, getPigeonBotMove, listBotMoves } from '../src/engine/bot';
import { BOT_VALUE_OVERRIDES } from '../src/engine/pieceValue';
import { seededRandom } from '../src/engine/prng';
import { MODIFIER_IDS as M } from '../src/modifiers/ids';
import { startReplayState } from '../src/replay/replay';
import { getProdigyState, prodigyCards } from '../src/story/boss/prodigy';
import * as data from '../src/story/boss/prodigyData';
import { WREN_SLIP } from '../src/story/tower1Npcs';

/**
 * Wren's boss balance run (docs/story/README.md PR 12). Viktor is a
 * player-proxy bot: Pigeon at BOSS_VIKTOR_DEPTH that plays a random legal
 * move BOSS_SLIP of the time. Wren is Pigeon at BOSS_WREN_DEPTH with her
 * real cards. One JSON line per game goes to BOSS_OUT.
 *
 * Settings (environment): BOSS_GAMES, BOSS_SEED, BOSS_PLIES (cap, a draw),
 * BOSS_WREN_DEPTH, BOSS_VIKTOR_DEPTH, BOSS_SLIP, BOSS_WREN_SLIP (Wren's own slips, default WREN_SLIP), BOSS_LOADOUT (a name below),
 * BOSS_RELICS (comma-separated), BOSS_RULES=0 (Hatoful Gambit only, no
 * Pretend Rules), BOSS_DROP (a rule id taken out of every deck),
 * BOSS_TUNE (JSON: { every: [p1,p2,p3], first, phase2: [lost, round],
 * phase3: [lost, round], hops: [p1,p2,p3] plies, decks: [[...],[...],[...]] })
 * to try numbers without editing prodigyData.ts.
 * Diagnostics (off by default, existing runs unchanged): BOSS_CARDS (comma-separated
 * modifier ids, replaces the loadout's cards), BOSS_TRACE=1 (adds Viktor's card-use
 * counts and the draw reason to each line), BOSS_VIKTOR_GH (Grasshopper value in
 * centipawns for Viktor's search only).
 *
 * Run: BOSS_OUT=/tmp/x.jsonl pnpm --filter @pigeon-chess/game-core balance:boss
 */

export const LOADOUTS: Record<string, string[]> = {
  none: [],
  swipe: [M.retaliatorySwipe, M.holdMyBread, M.lawrenceOfArabia],
  armies: [M.crabRave, M.hopscotch, M.twinTelepathy],
  oops: [M.didIDoThat, M.bankedEnPassant, M.monumentToGerald],
  curse: [M.didIDoThat, M.crabRave, M.retaliatorySwipe, M.blessYou],
};

const VALUE: Record<string, number> = { pawn: 1, queen: 9, rook: 5, king: 0, egg: 0 };

function material(state: GameState, color: Color): number {
  let total = 0;
  for (const p of state.pieces.values()) if (p.color === color) total += VALUE[p.type] ?? 3;
  return total;
}

const balance = (s: GameState) => material(s, 'white') - material(s, 'black');

function applyTune(): void {
  const env = process.env;
  const phases = data.PRODIGY_PHASES as Record<1 | 2 | 3, { every: number; deck: string[] }>;
  if (env.BOSS_DROP) for (const p of [1, 2, 3] as const) phases[p].deck = phases[p].deck.filter(r => r !== env.BOSS_DROP);
  if (!env.BOSS_TUNE) return;
  const t = JSON.parse(env.BOSS_TUNE);
  if (t.every) ([1, 2, 3] as const).forEach((p, i) => { phases[p].every = t.every[i]; });
  // Plain module exports: overwrite them in place for this run only.
  if (t.first !== undefined) (data as { FIRST_ANNOUNCE_ROUND: number }).FIRST_ANNOUNCE_ROUND = t.first;
  if (t.phase2) Object.assign(data.PHASE_2 as object, { lost: t.phase2[0], round: t.phase2[1] });
  if (t.phase3) Object.assign(data.PHASE_3 as object, { lost: t.phase3[0], round: t.phase3[1] });
  if (t.hops) Object.assign(data.MARGARET_HOP_PLIES as object, { 1: t.hops[0], 2: t.hops[1], 3: t.hops[2] });
  if (t.decks) ([1, 2, 3] as const).forEach((p, i) => { if (t.decks[i]) phases[p].deck = t.decks[i]; });
}

interface RuleLog { rule: string; start: number; end: number; swing: number }

// BOSS=archivist runs the Archivist's harness (archivist-balance.run.ts) instead.
(process.env.BOSS === 'archivist' ? it.skip : it)('runs the boss balance harness', () => {
  const env = process.env;
  applyTune();
  const games = Number(env.BOSS_GAMES ?? 20);
  const seed0 = Number(env.BOSS_SEED ?? 1);
  const cap = Number(env.BOSS_PLIES ?? 200);
  const wrenDepth = Number(env.BOSS_WREN_DEPTH ?? 2);
  const viktorDepth = Number(env.BOSS_VIKTOR_DEPTH ?? 2);
  const slip = Number(env.BOSS_SLIP ?? 0);
  // Wren's own small mistakes, as in the app (WREN_SLIP). BOSS_WREN_SLIP=0 turns them off.
  const wrenSlip = Number(env.BOSS_WREN_SLIP ?? WREN_SLIP);
  const loadout = env.BOSS_LOADOUT ?? 'none';
  // BOSS_CARDS (comma-separated modifier ids) replaces the named loadout, for one-card-out checks.
  if (env.BOSS_CARDS !== undefined) LOADOUTS[loadout] = env.BOSS_CARDS ? env.BOSS_CARDS.split(',') : [];
  const relics = env.BOSS_RELICS ? env.BOSS_RELICS.split(',') : [];
  const rules = env.BOSS_RULES !== '0';
  const out = env.BOSS_OUT ?? 'boss-balance.jsonl';
  if (env.BOSS_FRESH === '1') writeFileSync(out, '');
  const wren = rules ? prodigyCards().map(p => p.id) : [M.hatofulGambit];

  for (let g = 0; g < games; g++) {
    const seed = seed0 + g;
    let state = startReplayState(`boss-${seed}`, seed, LOADOUTS[loadout], wren, { white: relics });
    const slipRandom = seededRandom(seed * 7919 + 17);
    const phases: { phase: number; ply: number; reason: string }[] = [];
    const ruleLog: RuleLog[] = [];
    let open: { rule: string; start: number; bal: number } | null = null;
    let lastPhase = 1;
    let skipped = 0;
    let slips = 0;
    let steps = 0;
    let seenEvents = state.eventHistory.length;
    let hop: { start: number; bal: number } | null = null;
    let before = balance(state);
    const started = Date.now();
    // BOSS_TRACE=1: count how Viktor (White) uses the armies cards. Extra JSON fields only.
    const trace = env.BOSS_TRACE === '1';
    const tr = { vMoves: 0, crabSide: 0, crabUndo: 0, ghMoves: 0, ghCaps: 0, ghLostPly: -1, vBishop: 0, wTwin: 0, bTwin: 0, sideFirst20: 0 };
    let lastSide: { from: string; to: string } | null = null;
    while (state.status === 'active' && state.moveHistory.length < cap && steps < cap * 2) {
      steps++;
      const color = state.turn;
      let move;
      if (color === 'white' && slip > 0 && slipRandom() < slip) {
        const moves = listBotMoves(state, color);
        move = moves.length ? moves[Math.floor(slipRandom() * moves.length)] : null;
        if (move) slips++;
      } else {
        move = color === 'black' ? botSlipMove(state, color, wrenSlip) : null;
        // BOSS_VIKTOR_GH: the Grasshopper's bot value (centipawns) in Viktor's search only. Wren keeps the shared value; rules tables are untouched.
        const ghBase = BOT_VALUE_OVERRIDES.grasshopper;
        if (color === 'white' && env.BOSS_VIKTOR_GH) BOT_VALUE_OVERRIDES.grasshopper = Number(env.BOSS_VIKTOR_GH);
        try {
          move ??= getPigeonBotMove(state, color, { depth: color === 'white' ? viktorDepth : wrenDepth, timeBudgetMs: Infinity });
        } finally {
          BOT_VALUE_OVERRIDES.grasshopper = ghBase;
        }
      }
      if (trace && move && color === 'white') {
        const mover = state.pieces.get(move.from);
        tr.vMoves++;
        if (mover?.type === 'pawn' && move.from[1] === move.to[1] && !move.ability) {
          tr.crabSide++;
          if (state.moveHistory.length < 40) tr.sideFirst20++;
          if (lastSide && lastSide.to === move.from && lastSide.from === move.to) tr.crabUndo++;
          lastSide = { from: move.from, to: move.to };
        } else lastSide = null;
        if (mover?.type === 'grasshopper') { tr.ghMoves++; if (state.pieces.has(move.to)) tr.ghCaps++; }
        if (mover?.type === 'bishop') tr.vBishop++;
      }
      if (move) state = chessEngine.applyMove(state, move);
      else if (chessEngine.canShooGerald(state)) { state = chessEngine.shooGerald(state); skipped++; }
      else { state = chessEngine.passTurn(state); skipped++; }
      const s = getProdigyState(state);
      if (!s) continue;
      const ply = state.moveHistory.length;
      if (s.phase !== lastPhase) { phases.push({ phase: s.phase, ply, reason: s.phaseReason }); lastPhase = s.phase; }
      const activeRule = s.active?.rule ?? null;
      if (open && activeRule !== open.rule) {
        ruleLog.push({ rule: open.rule, start: open.start, end: ply, swing: balance(state) - open.bal });
        open = null;
      }
      if (!open && activeRule) open = { rule: activeRule, start: ply, bal: balance(state) };
      // Margaret's Turn is instant and shows only as an event: measure the 2 rounds after it.
      const fresh = state.eventHistory.slice(seenEvents);
      seenEvents = state.eventHistory.length;
      if (fresh.some(e => e.title === "Margaret's Turn" && !e.message.includes('Starts in'))) {
        hop = { start: ply, bal: before };
      }
      if (hop && ply - hop.start >= 4) {
        ruleLog.push({ rule: 'margaret', start: hop.start, end: ply, swing: balance(state) - hop.bal });
        hop = null;
      }
      before = balance(state);
      if (trace && tr.ghLostPly < 0 && ![...state.pieces.values()].some(p => p.type === 'grasshopper' && p.color === 'white') && LOADOUTS[loadout].includes(M.hopscotch)) tr.ghLostPly = ply;
    }
    if (trace) for (const e of state.eventHistory) if (e.title === 'Twin Telepathy') { if (e.message.includes('white')) tr.wTwin++; else tr.bTwin++; }
    if (hop) ruleLog.push({ rule: 'margaret', start: hop.start, end: state.moveHistory.length, swing: balance(state) - hop.bal });
    if (open) ruleLog.push({ rule: open.rule, start: open.start, end: state.moveHistory.length, swing: balance(state) - open.bal });
    // Every Pretend Rule announcement and start, read from the match's event log.
    const ruleEvents: Record<string, number> = {};
    for (const e of state.eventHistory) {
      if (e.modifierId !== 'BOSS-prodigy') continue;
      const key = `${e.title}${e.message.includes('Starts in') ? ' (announced)' : ''}`;
      ruleEvents[key] = (ruleEvents[key] ?? 0) + 1;
    }
    const winner = state.status === 'checkmate' ? (state.turn === 'white' ? 'black' : 'white') : null;
    const s = getProdigyState(state);
    appendFileSync(out, JSON.stringify({
      seed, loadout, relics, wrenDepth, viktorDepth, slip, wrenSlip, rules, drop: env.BOSS_DROP ?? null, tune: env.BOSS_TUNE ?? null,
      winner, status: state.status, plies: state.moveHistory.length, capped: state.status === 'active', skipped, slips,
      finalPhase: s?.phase ?? 0, ruleEvents, phases, ruleLog, finalBalance: balance(state), ms: Date.now() - started,
      ...(trace ? { trace: tr, drawReason: state.drawReason ?? null, viktorGh: env.BOSS_VIKTOR_GH ?? null } : {}),
    }) + '\n');
  }
});
