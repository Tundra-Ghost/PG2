import { describe, expect, it } from 'vitest';
import '../../modifiers/index';
import type { GameState, Move } from '../../engine/types';
import { chessEngine } from '../../engine/ChessEngine';
import { getPigeonBotMove } from '../../engine/bot';
import { seededRandom } from '../../engine/prng';
import { applyBossChoice, pendingBossChoice, resolveBossChoice } from '../../engine/bossChoice';
import { applyReplayAction, startReplayState } from '../../replay/replay';
import type { ReplayAction } from '../../replay/record';
import { storyBotMove } from '../botMove';
import { ARCHIVIST_ID, archivistCards, getArchivistState, getArchivistView, writeScript, type ArchivistState } from './archivist';
import { CHAPTERS, SCRIPT_LENGTH } from './archivistData';
import { roundOf } from './prodigy';

const cards = (short = false) => archivistCards({ short }).map(p => p.id);
const start = (seed = 3, short = false) => startReplayState(`arch-${seed}`, seed, [], cards(short));

/** Plays a boss game with simple bots, recording every action. Viktor is Pigeon depth 1. */
function play(seed: number, plies: number, viktorPick?: (s: GameState) => Move | null): { state: GameState; actions: ReplayAction[] } {
  let state = start(seed);
  const actions: ReplayAction[] = [];
  const random = seededRandom(seed * 31 + 7);
  for (let i = 0; i < plies * 2 && state.status === 'active' && state.moveHistory.length < plies; i++) {
    const choice = resolveBossChoice(state);
    if (choice) {
      actions.push({ t: 'bossChoice', choice });
      state = applyReplayAction(state, { t: 'bossChoice', choice })!;
      continue;
    }
    const move = state.turn === 'white'
      ? (viktorPick?.(state) ?? getPigeonBotMove(state, 'white', { depth: 1, timeBudgetMs: Infinity, random }))
      : storyBotMove(state, 'black', { bot: 'pigeon', depth: 1 });
    if (!move) break;
    const next = applyReplayAction(state, { t: 'move', move });
    if (!next) throw new Error(`move refused at ply ${state.moveHistory.length}`);
    actions.push({ t: 'move', move });
    state = next;
  }
  return { state, actions };
}

describe('the Archivist', () => {
  it('starts in Chapter 1 with no Script until round 4', () => {
    const s = getArchivistState(start())!;
    expect(s.chapter).toBe(1);
    expect(s.nextLength).toBe(SCRIPT_LENGTH);
    expect(pendingBossChoice(start())).toBeNull();
  });

  it('at round 4 the match waits for his Script; moves are refused until it is written', () => {
    const { state } = play(5, 6);
    expect(roundOf(state)).toBe(4);
    expect(pendingBossChoice(state)).toEqual({ id: ARCHIVIST_ID, kind: 'script', by: 'bot' });
    const move = getPigeonBotMove(state, 'white', { depth: 1 })!;
    expect(applyReplayAction(state, { t: 'move', move })).toBeNull();
    const data = writeScript(state);
    expect(data.line.length).toBe(SCRIPT_LENGTH);
    expect(writeScript(state)).toEqual(data);
    const written = applyBossChoice(state, { id: ARCHIVIST_ID, data })!;
    const view = getArchivistView(written)!;
    expect(view.script?.moves).toHaveLength(SCRIPT_LENGTH);
    expect(view.script?.labels).toHaveLength(SCRIPT_LENGTH);
    expect(view.footnote?.roundsLeft).toBeNull();
    expect(CHAPTERS[1].deck).toContain(view.footnote!.id);
    expect(written.eventHistory[written.eventHistory.length - 1]?.title).toBe('It Is Written');
  });

  it('refuses a made-up Script: wrong pieces, too long, or nothing waiting', () => {
    const { state } = play(5, 6);
    expect(applyBossChoice(state, { id: ARCHIVIST_ID, data: { line: [{ from: 'e2', to: 'e4' }] } })).toBeNull();
    expect(applyBossChoice(state, { id: ARCHIVIST_ID, data: { line: Array(4).fill({ from: 'g8', to: 'f6' }) } })).toBeNull();
    expect(applyBossChoice(state, { id: ARCHIVIST_ID, data: { line: 'nope' } })).toBeNull();
    expect(applyBossChoice(start(), { id: ARCHIVIST_ID, data: { line: [] } })).toBeNull();
  });

  it('plays his Script when legal: the bot follows it and other moves are refused', () => {
    const { state } = play(5, 6);
    const data = writeScript(state);
    let s = applyBossChoice(state, { id: ARCHIVIST_ID, data })!;
    // Viktor plays the move the Script expected, so the first scripted move stays legal.
    const predicted = writeScript(state);
    void predicted;
    s = chessEngine.applyMove(s, getPigeonBotMove(s, 'white', { depth: 2, timeBudgetMs: Infinity, random: seededRandom(Math.imul(s.prngSeed, 0x2c1b3c6d) ^ Math.imul(s.moveHistory.length + 1, 0x297a2d39)) })!);
    const scripted = getArchivistState(s)!.script!.moves[0];
    const bot = storyBotMove(s, 'black', { bot: 'pigeon', depth: 1, slip: 1 })!;
    expect([bot.from, bot.to]).toEqual([scripted.from, scripted.to]);
    const other = chessEngine.getLegalMoves(s, 'b8').find(to => to !== scripted.to);
    if (other && scripted.from !== 'b8') expect(chessEngine.validateMove(s, { from: 'b8', to: other, playerColor: 'black' }).valid).toBe(false);
  });

  it('whole fights replay exactly from their records, Scripts included, with no search', () => {
    for (const seed of [11, 12]) {
      const { state, actions } = play(seed, 70);
      const st = getArchivistState(state)!;
      expect(st.stats.completed + st.stats.broken).toBeGreaterThan(0);
      let replay = start(seed);
      for (const a of actions) replay = applyReplayAction(replay, a)!;
      expect(replay.moveHistory.length).toBe(state.moveHistory.length);
      // Piece ids are made fresh for each game, so compare everything but them.
      const noIds = (x: unknown) => JSON.stringify(x, (k, v) => (k === 'pieceIds' ? v.length : v));
      expect(noIds(getArchivistState(replay))).toBe(noIds(st));
      expect([...replay.pieces.keys()].sort()).toEqual([...state.pieces.keys()].sort());
    }
  }, 120_000);

  it('a completed Script fires its Footnote; a broken one strikes it and Rattles him', () => {
    let completed = false;
    let broken = false;
    for (const seed of [21, 22, 23, 24]) {
      const { state } = play(seed, 80);
      const st = getArchivistState(state)!;
      const titles = state.eventHistory.filter(e => e.modifierId === ARCHIVIST_ID).map(e => e.title);
      if (st.stats.completed > 0) {
        completed = true;
        expect(titles).toContain('As written');
        expect(st.stats.footnotes).toBeGreaterThan(0);
      }
      if (st.stats.broken > 0) {
        broken = true;
        const msg = state.eventHistory.find(e => e.title === 'Script broken')!.message;
        expect(msg).toMatch(/struck out|Underlined/);
      }
    }
    expect(completed).toBe(true);
    expect(broken).toBe(true);
  }, 120_000);

  it('a Footnote never leaves Viktor in check by happening, and never touches a King', () => {
    for (const seed of [31, 32, 33]) {
      let state = start(seed);
      const random = seededRandom(seed);
      for (let i = 0; i < 160 && state.status === 'active'; i++) {
        const choice = resolveBossChoice(state);
        if (choice) { state = applyBossChoice(state, choice)!; continue; }
        const before = state.eventHistory.length;
        const kings = [...state.pieces.values()].filter(p => p.type === 'king').map(p => p.id).sort();
        const move = state.turn === 'white' ? getPigeonBotMove(state, 'white', { depth: 1, timeBudgetMs: Infinity, random }) : storyBotMove(state, 'black', { bot: 'pigeon', depth: 1 });
        if (!move) break;
        state = chessEngine.applyMove(state, move);
        const fired = state.eventHistory.slice(before).some(e => e.modifierId === ARCHIVIST_ID && /Already Happened|Closing Time|Rewind|The Pendulum|Second Hand|Overdue/.test(e.title));
        expect([...state.pieces.values()].filter(p => p.type === 'king').map(p => p.id).sort()).toEqual(kings);
        if (fired && state.turn === 'white') {
          // The move that just happened was his; Viktor's check comes from that move, not the Footnote, unless the move gave it.
          const last = state.moveHistory[state.moveHistory.length - 1];
          if (!last?.notation?.includes('+')) expect(chessEngine.isInCheck?.(state, 'white') ?? false).toBe(false);
        }
      }
    }
  }, 120_000);

  it('Put it back: his first Script is one move shorter', () => {
    expect(getArchivistState(start(3, true))!.nextLength).toBe(SCRIPT_LENGTH - 1);
  });

  it('Chapter 2 by material: Scripts come with a Prophecy; playing it Underlines the Footnote', () => {
    let state = play(41, 6).state;
    // Take the Archivist's queen off: 9 points lost, Chapter 2 at the next turn.
    state = { ...state, pieces: new Map([...state.pieces].filter(([, p]) => !(p.color === 'black' && p.type === 'queen'))) };
    const s = getArchivistState(state)!;
    state.modifierState = { ...state.modifierState, [ARCHIVIST_ID]: { ...s, tick: 0, awaiting: false } satisfies ArchivistState };
    state = chessEngine.beginTurn(state);
    expect(getArchivistState(state)!.chapter).toBe(2);
    // The reveal comes at the start of next round.
    const next = getArchivistState(state)!;
    expect(next.nextReveal).toBe(roundOf(state) + 1);
    state.modifierState = { ...state.modifierState, [ARCHIVIST_ID]: { ...next, nextReveal: roundOf(state), tick: 0 } satisfies ArchivistState };
    state = chessEngine.beginTurn(state);
    expect(pendingBossChoice(state)).not.toBeNull();
    const data = writeScript(state);
    expect(data.prophecy).toBeTruthy();
    state = applyBossChoice(state, { id: ARCHIVIST_ID, data })!;
    const prophecy = getArchivistState(state)!.script!.prophecy!;
    const kept = chessEngine.applyMove(state, { ...prophecy, playerColor: 'white' } as Move);
    expect(getArchivistState(kept)!.script?.underlined ?? getArchivistState(kept)!.footnote !== null).toBe(true);
  });
});
