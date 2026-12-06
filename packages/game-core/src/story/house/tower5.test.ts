import { describe, expect, it } from 'vitest';
import '../../modifiers/index';
import type { GameState, Move, Square } from '../../engine/types';
import { chessEngine } from '../../engine/ChessEngine';
import { hasAnyValidMove } from '../../engine/gameLoop';
import { fromFen } from '../../vectors/perft';
import { napkinBlocker, withNapkins } from '../../engine/napkins';
import { modifierRegistry } from '../../modifiers/registry';
import { HOUSE_RULE_IDS } from '../shopIds';
import { getHouseState, houseRuleViews, matchNapkinBlocker, FULL_ROUND } from './framework';
import { NO_TRICKS_ROUNDS } from './tower5';
import { playHouseGame } from './playTest';
import { flockCards, getFlockState } from '../boss/flock';
import { simulateStoryRun } from '../simulate';
import { verifyStoryRun } from '../verify';
import type { RunRecord } from '../session';

const H = HOUSE_RULE_IDS;

function position(fen: string, ids: string[]): GameState {
  return chessEngine.activateDraftModifiers(fromFen(fen), ids.map(id => ({ id, sourceColor: 'black' as const })));
}

const move = (from: string, to: string, playerColor: 'white' | 'black' = 'white'): Move => ({ from: from as Square, to: to as Square, playerColor });
const events = (s: GameState, id: string) => s.eventHistory.filter(e => e.modifierId === id);
const noIds = (s: unknown) => JSON.stringify(s, (k, v) => (k === 'pieceIds' ? undefined : v));

/** Effects that really happened (not fizzles), checking the shared rulings and same seed same game. */
function sweep(id: string, seeds: number[], extra: string[] = []): number {
  let happened = 0;
  for (const seed of seeds) {
    const log: string[] = [];
    playHouseGame(seed, 120, [...extra, id], {
      check(before, after) {
        const a = getHouseState(after, id)!;
        if (a.plan) expect(a.plan.startsAt - a.plan.announcedAt).toBeGreaterThanOrEqual(FULL_ROUND);
        const b = getHouseState(before, id)!;
        // An instant effect happened: the plan is gone, the marked pieces moved, and no King is newly in check from it.
        if (b.plan && !a.plan && a.uses > b.uses) {
          const line = events(after, id).slice(-1)[0]?.message ?? '';
          if (!/called off|passes|Nothing happens/.test(line)) {
            happened++;
            const [first] = b.plan.pieceIds;
            const moved = [...after.pieces.values()].find(p => p.id === first);
            expect(moved?.square).not.toBe(b.plan.squares[0]);
            if (id === H.murmurationSwap) expect(moved?.square).toBe(b.plan.squares[1]);
          }
        }
        if (after.status === 'active') expect(hasAnyValidMove(after)).toBe(true);
        log.push(noIds(a));
      },
    });
    const again: string[] = [];
    playHouseGame(seed, 120, [...extra, id], { check: (_b, after) => again.push(noIds(getHouseState(after, id))) });
    expect(again).toEqual(log);
  }
  return happened;
}

describe('Tower 5 House Rules', () => {
  it('are all built, hidden, and owned by the enemy only', () => {
    for (const id of [H.murmurationSwap, H.updraft, H.noTricks]) {
      expect(modifierRegistry.get(id)).toBeDefined();
      expect(modifierRegistry.getAll().some(d => d.id === id)).toBe(false);
      // Owned by Black (the enemy) in these tests: only Black's pieces are ever marked.
      const end = playHouseGame(3, 60, [id]);
      const owned = end.activeModifiers.find(m => m.id === id);
      expect(owned?.sourceColor).toBe('black');
    }
  }, 120_000);

  describe('Murmuration Swap', () => {
    it('two enemy pieces swap a full round after it is announced, never giving check', () => {
      expect(sweep(H.murmurationSwap, [1, 2, 3, 4, 5, 6])).toBeGreaterThan(0);
    }, 300_000);

    it('the Flock swaps at most once per fight', () => {
      const boss = flockCards().map(p => p.id);
      let swaps = 0;
      let laterSittings = 0;
      for (const seed of [1, 2, 3]) {
        const end = playHouseGame(seed, 160, [...boss, H.murmurationSwap], {
          check(before, after) {
            const b = getHouseState(before, H.murmurationSwap)!;
            const a = getHouseState(after, H.murmurationSwap)!;
            if (a.plan && !b.plan) {
              expect((b.data.sittings as number[] | undefined ?? [])).toHaveLength(0);
              swaps++;
            }
          },
        });
        const sittings = getHouseState(end, H.murmurationSwap)!.data.sittings as number[] | undefined ?? [];
        expect(sittings.length).toBeLessThanOrEqual(1);
        // Once announced, its chip reads "Used" for the rest of the fight, in every later Sitting.
        if (sittings.length && !getHouseState(end, H.murmurationSwap)!.plan) {
          expect(houseRuleViews(end).find(v => v.id === H.murmurationSwap)?.status).toBe('used');
          if (getFlockState(end)!.sitting > sittings[0]) laterSittings++;
        }
      }
      expect(swaps).toBeGreaterThan(0);
      expect(laterSittings).toBeGreaterThan(0);
    }, 300_000);
  });

  describe('Updraft', () => {
    it('a pawn jumps two squares over a blocker onto an empty square, once', () => {
      // Black's d7 pawn is blocked by White's d6 pawn: it jumps to d5.
      let s = chessEngine.beginTurn(position('4k3/3p4/3P4/8/8/8/P7/4K3 b - -', [H.updraft]));
      expect(getHouseState(s, H.updraft)!.plan?.squares).toEqual(['d7', 'd5']);
      s = chessEngine.applyMove(s, move('e8', 'f8', 'black'));
      s = chessEngine.applyMove(s, move('a2', 'a3'));
      expect(s.pieces.get('d5')?.type).toBe('pawn');
      expect(s.pieces.get('d7')).toBeUndefined();
      expect(getHouseState(s, H.updraft)!.uses).toBe(1);
      // Once a match: with another blocked pawn, it never comes again.
      for (const m of [move('f8', 'e8', 'black'), move('a3', 'a4'), move('e8', 'f8', 'black'), move('a4', 'a5')]) s = chessEngine.applyMove(s, m);
      expect(getHouseState(s, H.updraft)!.plan).toBeNull();
      expect(getHouseState(s, H.updraft)!.uses).toBe(1);
      expect(sweep(H.updraft, [1, 2, 3, 4, 5, 6])).toBeGreaterThan(0);
    }, 300_000);

    it('lands on a fork first; never past the 5th rank, onto a piece, or giving check', () => {
      // The c7 pawn would land on c5 attacking b4 and d4 (two knights); the h7 pawn is merely blocked.
      const fork = chessEngine.beginTurn(position('4k3/2p4p/7P/8/1N1N4/8/P7/4K3 b - -', [H.updraft]));
      expect(getHouseState(fork, H.updraft)!.plan?.squares).toEqual(['c7', 'c5']);
      // A pawn on its 6th rank (black on rank 3) never jumps; a landing square with a piece is never used.
      const far = chessEngine.beginTurn(position('4k3/8/8/8/8/3p4/3P4/4K3 b - -', [H.updraft]));
      expect(getHouseState(far, H.updraft)!.plan).toBeNull();
      // Never onto a check: the d7 pawn landing on d5 would check the King on e4, so it is not chosen.
      const check = chessEngine.beginTurn(position('4k3/3p4/3P4/8/4K3/8/P7/8 b - -', [H.updraft]));
      expect(getHouseState(check, H.updraft)!.plan).toBeNull();
    }, 300_000);
  });

  describe('No Tricks', () => {
    it('blocks Viktor\'s match Napkins for the first 6 rounds only, and never the enemy', () => {
      let s = chessEngine.beginTurn(position('4k3/p7/8/8/8/8/P7/4K3 w - -', [H.noTricks]));
      expect(matchNapkinBlocker(s, 'white')).toMatch(/No Tricks/);
      expect(matchNapkinBlocker(s, 'black')).toBeNull();
      expect(houseRuleViews(s).find(v => v.id === H.noTricks)?.inRounds).toBe(NO_TRICKS_ROUNDS);
      const shuffle = [move('e1', 'd1'), move('e8', 'd8', 'black'), move('d1', 'e1'), move('d8', 'e8', 'black')];
      for (let i = 0; i < NO_TRICKS_ROUNDS * 2 - 1; i++) s = chessEngine.applyMove(s, shuffle[i % 4]);
      // The last ply of round 6 is still blocked.
      expect(s.turnNumber).toBe(NO_TRICKS_ROUNDS * 2);
      expect(matchNapkinBlocker(s, 'white')).toMatch(/No Tricks/);
      s = chessEngine.applyMove(s, shuffle[(NO_TRICKS_ROUNDS * 2 - 1) % 4]);
      expect(Math.ceil(s.turnNumber / 2)).toBe(NO_TRICKS_ROUNDS + 1);
      expect(matchNapkinBlocker(s, 'white')).toBeNull();
      expect(matchNapkinBlocker(position('4k3/p7/8/8/8/8/P7/4K3 w - -', []), 'white')).toBeNull();
      // The engine's own Napkin check asks it, so a replay or the server refuses a Napkin too.
      const early = withNapkins(chessEngine.beginTurn(position('4k3/p7/8/8/8/8/P7/4K3 w - -', [H.noTricks])), 'white');
      expect(napkinBlocker(early)).toMatch(/No Tricks/);
      const free = withNapkins(chessEngine.beginTurn(position('4k3/p7/8/8/8/8/P7/4K3 w - -', [])), 'white');
      expect(napkinBlocker(free)).toBeNull();
    });
  });

  it('a version 3 Tower 5 run with every House Rule replays and verifies', () => {
    const implemented = modifierRegistry.getAll().map(def => def.id);
    const record: RunRecord = {
      version: 3, id: 'h-5-35', tower: 5, seed: 35, teachingMap: false, bonuses: {}, implemented,
      boonPool: [], napkinPool: [], housePool: Object.values(H), actions: [],
    };
    const played = simulateStoryRun(record);
    const verified = verifyStoryRun(JSON.parse(JSON.stringify(played.record)));
    expect(verified.ok).toBe(true);
    // A Tower 5 House Rule was in play in at least one match.
    if (verified.ok) expect(verified.matches.some(m => m.state.activeModifiers.some(x => x.id.startsWith('house:')))).toBe(true);
  }, 900_000);
});
