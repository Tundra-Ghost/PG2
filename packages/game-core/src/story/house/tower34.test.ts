import { describe, expect, it } from 'vitest';
import '../../modifiers/index';
import type { GameState, Move, Square } from '../../engine/types';
import { chessEngine } from '../../engine/ChessEngine';
import { hasAnyValidMove } from '../../engine/gameLoop';
import { isInCheck } from '../../engine/moveGenerator';
import { listBotMoves } from '../../engine/bot';
import { fromFen } from '../../vectors/perft';
import { modifierRegistry } from '../../modifiers/registry';
import { HOUSE_RULE_IDS } from '../shopIds';
import { getHouseState, houseRuleViews, saveHouseState, FULL_ROUND, type HouseActive } from './framework';
import { GRAFT_MAX, mirrorStepSquare, SAPLING_GROW_PLIES } from './tower34';
import { playHouseGame } from './playTest';
import { groundskeeperCards } from '../boss/groundskeeper';
import { diplomatCards } from '../boss/diplomat';
import { simulateStoryRun } from '../simulate';
import { verifyStoryRun } from '../verify';
import type { RunRecord } from '../session';

const H = HOUSE_RULE_IDS;

function position(fen: string, ids: string[]): GameState {
  return chessEngine.activateDraftModifiers(fromFen(fen), ids.map(id => ({ id, sourceColor: 'black' as const })));
}

function withActive(state: GameState, id: string, active: Partial<HouseActive>): GameState {
  const s = getHouseState(state, id)!;
  const next = { ...state, modifierState: { ...state.modifierState } };
  saveHouseState(next, id, { ...s, uses: 1, active: { announcedAt: 0, startsAt: 2, endsAt: 99, squares: [], pieceIds: [], ...active } });
  return next;
}

const move = (from: string, to: string, playerColor: 'white' | 'black' = 'white'): Move => ({ from: from as Square, to: to as Square, playerColor });
const valid = (s: GameState, m: Move) => chessEngine.validateMove(s, m).valid;
const near = (a: Square, b: Square) => Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) <= 1 && Math.abs(Number(a[1]) - Number(b[1])) <= 1;
const kings = (s: GameState) => [...s.pieces.values()].filter(p => p.type === 'king');
const noIds = (s: unknown) => JSON.stringify(s, (k, v) => (k === 'pieceIds' || k === 'homes' || k === 'id' ? undefined : k === 'envoy' ? 'set' : v));
const events = (s: GameState, id: string) => s.eventHistory.filter(e => e.modifierId === id);

/** Plays games with the rule on the enemy; checks the shared rulings every ply and same seed same game. Returns the rule's feed lines. */
function sweep(id: string, seeds: number[], extra: string[] = []): number {
  let lines = 0;
  for (const seed of seeds) {
    const log: string[] = [];
    const end = playHouseGame(seed, 120, [...extra, id], {
      check(before, after) {
        const b = getHouseState(before, id);
        const a = getHouseState(after, id)!;
        if (a.plan) expect(a.plan.startsAt - a.plan.announcedAt).toBeGreaterThanOrEqual(FULL_ROUND);
        // A new hedge is never next to a King.
        for (const [sq, tile] of after.tiles) {
          if (tile.barrier?.kind === 'hedge' && before.tiles.get(sq)?.barrier?.kind !== 'hedge') for (const k of kings(after)) expect(near(sq, k.square)).toBe(false);
        }
        if (after.status === 'active') expect(hasAnyValidMove(after)).toBe(true);
        expect(b?.uses ?? 0).toBeLessThanOrEqual(a.uses);
        log.push(noIds(a));
      },
    });
    lines += events(end, id).length;
    const again: string[] = [];
    playHouseGame(seed, 120, [...extra, id], { check: (_b, after) => again.push(noIds(getHouseState(after, id))) });
    expect(again).toEqual(log);
  }
  return lines;
}

describe('Tower 3 and 4 House Rules', () => {
  it('are all built, hidden, and owned by the enemy only', () => {
    for (const id of [H.graft, H.mossCreep, H.perennial, H.diplomaticImmunity, H.mirrorStep, H.pointOfOrder]) {
      expect(modifierRegistry.get(id)).toBeDefined();
      expect(modifierRegistry.getAll().some(d => d.id === id)).toBe(false);
    }
  });

  describe('Graft', () => {
    const sprouts = (s: GameState) => events(s, H.graft).filter(e => /sprouts on/.test(e.message));
    const graft = (s: GameState) => getHouseState(s, H.graft)!.data as { buds: { square: Square }[]; seedlings: { square: Square }[]; grafts: number };

    it('the bud waits for the piece that took the pawn to leave, then sprouts and grows into a hedge', () => {
      let s = chessEngine.beginTurn(position('4k3/p7/8/3p4/4P3/8/P7/4K3 w - -', [H.graft]));
      s = chessEngine.applyMove(s, move('e4', 'd5'));
      expect(graft(s).grafts).toBe(1);
      expect(graft(s).buds).toHaveLength(1);
      // The capture line never promises a seedling outright.
      expect(events(s, H.graft).some(e => /leaves a graft/.test(e.message) && /If the square is empty/.test(e.message))).toBe(true);
      // The pawn that took stands on d5: the bud waits, and nobody is told it sprouted.
      s = chessEngine.applyMove(s, move('e8', 'f8', 'black'));
      s = chessEngine.applyMove(s, move('e1', 'e2'));
      s = chessEngine.applyMove(s, move('f8', 'g8', 'black'));
      expect(sprouts(s)).toHaveLength(0);
      expect(graft(s).buds).toHaveLength(1);
      expect(s.tiles.get('d5' as Square)?.barrier).toBeFalsy();
      // It leaves: the seedling sprouts at the next turn start.
      s = chessEngine.applyMove(s, move('d5', 'd6'));
      expect(sprouts(s)).toHaveLength(1);
      expect(graft(s).seedlings.map(x => x.square)).toEqual(['d5']);
      // A round later, with nothing on it, it grows into a hedge.
      s = chessEngine.applyMove(s, move('g8', 'h8', 'black'));
      s = chessEngine.applyMove(s, move('e2', 'e3'));
      expect(s.tiles.get('d5' as Square)?.barrier?.kind).toBe('hedge');
      expect(events(s, H.graft).some(e => /grows into a hedge/.test(e.message))).toBe(true);
      // A hedge that grows counts as a use (the balance harness reads it).
      expect(getHouseState(s, H.graft)!.uses).toBe(1);
    });

    it('a bud whose square never empties dries up, says so, and does not count toward the 3', () => {
      let s = chessEngine.beginTurn(position('4k3/p7/8/3p4/4P3/8/P7/4K3 w - -', [H.graft]));
      s = chessEngine.applyMove(s, move('e4', 'd5'));
      const shuffle: [string, string, 'white' | 'black'][] = [['e8', 'f8', 'black'], ['e1', 'e2', 'white'], ['f8', 'e8', 'black'], ['e2', 'e1', 'white']];
      for (let i = 0; i < 12 && graft(s).buds.length; i++) {
        const [from, to, c] = shuffle[i % 4];
        s = chessEngine.applyMove(s, move(from, to, c));
      }
      expect(graft(s).buds).toHaveLength(0);
      expect(graft(s).grafts).toBe(0);
      expect(sprouts(s)).toHaveLength(0);
      expect(events(s, H.graft).some(e => /dries up/.test(e.message))).toBe(true);
    });

    it('one graft a square: a pawn trade on one square leaves one bud, not two', () => {
      // White takes on d5, Black takes back, White takes again: two enemy pawns fall on d5.
      let s = chessEngine.beginTurn(position('4k3/8/2p5/3p4/4P3/2P5/8/4K3 w - -', [H.graft]));
      s = chessEngine.applyMove(s, move('e4', 'd5'));
      s = chessEngine.applyMove(s, move('c6', 'd5', 'black'));
      s = chessEngine.applyMove(s, move('c3', 'c4'));
      s = chessEngine.applyMove(s, move('e8', 'f8', 'black'));
      s = chessEngine.applyMove(s, move('c4', 'd5'));
      expect(graft(s).buds).toHaveLength(1);
      expect(graft(s).grafts).toBe(1);
    });

    it('a bud never sprouts under a hedge', () => {
      let s = chessEngine.beginTurn(position('4k3/p7/8/3p4/4P3/8/P7/4K3 w - -', [H.graft]));
      s = chessEngine.applyMove(s, move('e4', 'd5'));
      s = chessEngine.applyMove(s, move('e8', 'f8', 'black'));
      // Another rule's hedge stands on d5 (set by hand), and the capturer leaves.
      s.tiles.set('d5' as Square, { ...(s.tiles.get('d5' as Square) ?? { effects: [] }), barrier: { kind: 'hedge', until: Infinity } } as never);
      s = chessEngine.applyMove(s, move('d5', 'd6'));
      expect(s.pieces.has('d5' as Square)).toBe(false);
      for (const m of [move('f8', 'g8', 'black'), move('e1', 'e2'), move('g8', 'h8', 'black'), move('e2', 'e3'), move('h8', 'g8', 'black'), move('e3', 'e4')]) s = chessEngine.applyMove(s, m);
      expect(sprouts(s)).toHaveLength(0);
      expect(events(s, H.graft).some(e => /dries up/.test(e.message))).toBe(true);
    });

    it('in real games grafts grow, at most 3 a match, and a sprout line always means a real seedling', () => {
      expect(sweep(H.graft, [1, 2, 3])).toBeGreaterThan(0);
      let grown = 0;
      let left = 0;
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        playHouseGame(seed, 120, [H.graft], {
          check(before, after) {
            const a = graft(after);
            expect(a.grafts).toBeLessThanOrEqual(3);
            left += a.buds.length > graft(before).buds.length ? 1 : 0;
            const fresh = sprouts(after).slice(sprouts(before).length);
            for (const e of fresh) {
              const square = /sprouts on (\w\d)/.exec(e.message)![1] as Square;
              expect(a.seedlings.map(x => x.square)).toContain(square);
              expect(after.pieces.has(square)).toBe(false);
            }
            grown += fresh.length;
          },
        });
        expect(sprouts(playHouseGame(seed, 120, [H.graft])).length).toBeLessThanOrEqual(GRAFT_MAX);
      }
      // Most grafts take now (before the fix, about 1 in 20 did).
      expect(left).toBeGreaterThan(0);
      expect(grown / left).toBeGreaterThan(0.4);
    }, 300_000);

    it('its chip reads "Not used yet" before Hazel\'s phase 2, never "Used"', () => {
      const boss = groundskeeperCards({ notebook: false }).map(p => p.id);
      const s = chessEngine.beginTurn(position('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -', [...boss, H.graft]));
      expect((s.modifierState['BOSS-groundskeeper'] as { season: number }).season).toBe(1);
      expect(houseRuleViews(s).find(v => v.id === H.graft)?.status).toBe('ready');
      const plain = chessEngine.beginTurn(position('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -', [H.graft]));
      expect(houseRuleViews(plain).find(v => v.id === H.graft)?.status).toBe('passive');
    });

    it('in Hazel\'s fight it is live in her phase 2 only', () => {
      const boss = groundskeeperCards({ notebook: false }).map(p => p.id);
      let grafts = 0;
      for (const seed of [1, 2, 3, 4]) {
        playHouseGame(seed, 120, [...boss, H.graft], {
          check(before, after) {
            const b = getHouseState(before, H.graft)!.data as { grafts: number };
            const a = getHouseState(after, H.graft)!.data as { grafts: number };
            if (a.grafts > b.grafts) {
              expect((before.modifierState['BOSS-groundskeeper'] as { season: number }).season).toBe(2);
              grafts++;
            }
          },
        });
      }
      expect(grafts).toBeGreaterThan(0);
    }, 300_000);
  });

  describe('Moss Creep', () => {
    it('a hedge grows next to a Viktor pawn every 6 rounds, never next to a King', () => {
      expect(sweep(H.mossCreep, [1, 2, 3, 4])).toBeGreaterThan(0);
      // Hedges grow in round 6 or later, 6 rounds apart (3 up, 3 at rest).
      for (const seed of [2, 3]) {
        const grown: number[] = [];
        playHouseGame(seed, 120, [H.mossCreep], {
          check(before, after) {
            const a = getHouseState(after, H.mossCreep)!;
            if (a.active && !getHouseState(before, H.mossCreep)!.active) grown.push(Math.ceil(after.turnNumber / 2));
          },
        });
        expect(grown.length).toBeGreaterThan(1);
        expect(grown[0]).toBeGreaterThanOrEqual(6);
        for (let i = 1; i < grown.length; i++) expect(grown[i] - grown[i - 1]).toBeGreaterThanOrEqual(6);
        expect(grown.slice(1).some((r, i) => r - grown[i] === 6)).toBe(true);
      }
    }, 240_000);
  });

  describe('Perennial', () => {
    it('the first lost knight or bishop regrows as a pawn on its home square 5 rounds later; it cannot move for 2 rounds', () => {
      let s = chessEngine.beginTurn(position('rn2k3/p7/8/8/8/8/P7/2R1K3 b - -', [H.perennial]));
      s = chessEngine.applyMove(s, move('b8', 'c6', 'black'));
      s = chessEngine.applyMove(s, move('c1', 'c6'));
      const at = s.turnNumber;
      expect(events(s, H.perennial).some(e => /b8/.test(e.message))).toBe(true);
      // King walks that never repeat a position (a repetition would draw the game).
      const walk: Move[] = [['e8', 'f8'], ['e1', 'f1'], ['f8', 'g8'], ['f1', 'g1'], ['g8', 'h8'], ['g1', 'h1'], ['h8', 'h7'], ['h1', 'h2'], ['h7', 'g7'], ['h2', 'g2'], ['g7', 'f7'], ['g2', 'f2']]
        .map(([f, t], i) => move(f, t, i % 2 ? 'white' : 'black'));
      // It is due 5 rounds after the capture (the ply before `at`), and nothing grows before.
      const due = (getHouseState(s, H.perennial)!.data as { sprout: { at: number } }).sprout.at;
      expect(due - (at - 1)).toBe(SAPLING_GROW_PLIES);
      for (let i = 0; s.turnNumber < due; i++) {
        expect(s.pieces.get('b8')).toBeUndefined();
        s = chessEngine.applyMove(s, walk[i]);
      }
      expect(s.status).toBe('active');
      expect(SAPLING_GROW_PLIES).toBe(5 * FULL_ROUND);
      const sapling = s.pieces.get('b8');
      expect(sapling?.type).toBe('pawn');
      expect(sapling?.color).toBe('black');
      expect(valid(s, move('b8', 'b7', 'black'))).toBe(false);
      expect(getHouseState(s, H.perennial)!.uses).toBe(1);
      // A taken home square: the sapling does not grow, and it does not wait forever.
      let busy = chessEngine.beginTurn(position('rn2k3/p7/8/8/8/8/P7/2R1K3 b - -', [H.perennial]));
      busy = chessEngine.applyMove(busy, move('b8', 'c6', 'black'));
      busy = chessEngine.applyMove(busy, move('c1', 'c6'));
      busy = chessEngine.applyMove(busy, move('a8', 'b8', 'black'));
      const busyAt = busy.turnNumber;
      const busyWalk: Move[] = [['e1', 'f1'], ['e8', 'f8'], ['f1', 'g1'], ['f8', 'g8'], ['g1', 'h1'], ['g8', 'h8'], ['h1', 'h2'], ['h8', 'h7'], ['h2', 'g2'], ['h7', 'g7'], ['g2', 'f2'], ['g7', 'f7']]
        .map(([f, t], i) => move(f, t, i % 2 ? 'black' : 'white'));
      for (let i = 0; busy.turnNumber - busyAt < SAPLING_GROW_PLIES; i++) busy = chessEngine.applyMove(busy, busyWalk[i]);
      expect(busy.status).toBe('active');
      expect(busy.pieces.get('b8')?.type).toBe('rook');
      expect(events(busy, H.perennial).some(e => /No room on b8/.test(e.message))).toBe(true);
      expect((getHouseState(busy, H.perennial)!.data as { done: boolean }).done).toBe(true);
      expect(getHouseState(busy, H.perennial)!.uses).toBe(0);
      // In real games the bud is set when a knight or bishop falls.
      expect(sweep(H.perennial, [1, 2, 3])).toBeGreaterThan(0);
    }, 240_000);
  });

  describe('Diplomatic Immunity', () => {
    it('the marked piece falls only to a pawn or a piece worth no more; never when Viktor is in check', () => {
      // The black bishop on d5 is the only minor piece, so it is marked.
      const s = position('4k3/p7/2P5/3b4/8/3Q4/P7/4K3 w - -', [H.diplomaticImmunity]);
      expect(getHouseState(s, H.diplomaticImmunity)!.data.envoy).toBe('black-bishop-d5');
      expect(valid(s, move('d3', 'd5'))).toBe(false);
      const pawn = position('4k3/p7/8/3b4/4P3/8/P7/4K3 w - -', [H.diplomaticImmunity]);
      expect(valid(pawn, move('e4', 'd5'))).toBe(true);
      // A knight and a bishop are equal: Viktor's bishop may take a marked knight.
      const knight = position('4k3/p7/8/3n4/8/8/P4B2/4K3 w - -', [H.diplomaticImmunity]);
      expect(getHouseState(knight, H.diplomaticImmunity)!.data.envoy).toBe('black-knight-d5');
      const bishopTakes = position('4k3/p7/8/3n4/8/1B6/P7/4K3 w - -', [H.diplomaticImmunity]);
      expect(valid(bishopTakes, move('b3', 'd5'))).toBe(true);
      // In check from the bishop, the Queen may take it.
      const checked = position('4k3/p7/8/8/8/8/P2b4/3QK3 w - -', [H.diplomaticImmunity]);
      expect(isInCheck(checked, 'white')).toBe(true);
      expect(valid(checked, move('d1', 'd2'))).toBe(true);
    });

    it('marks a piece from move 1 in real games', () => {
      const end = playHouseGame(1, 4, [H.diplomaticImmunity]);
      expect(getHouseState(end, H.diplomaticImmunity)!.data.envoy).toEqual(expect.any(String));
      sweep(H.diplomaticImmunity, [1, 2]);
    }, 240_000);
  });

  describe('Mirror Step', () => {
    it('copies Viktor\'s last move, mirrored, once; Viktor can never use it', () => {
      let s = chessEngine.beginTurn(position('4k3/4p3/8/8/8/8/4P3/4K3 w - -', [H.mirrorStep]));
      s = chessEngine.applyMove(s, move('e2', 'e4'));
      const pawn = s.pieces.get('e7')!;
      expect(mirrorStepSquare(s, pawn)).toBe('e5');
      const ability: Move = { from: 'e7', to: 'e5', playerColor: 'black', ability: H.mirrorStep };
      expect(listBotMoves(s, 'black').some(m => m.ability === H.mirrorStep)).toBe(true);
      const after = chessEngine.applyMove(s, ability);
      expect(after.pieces.get('e5')?.id).toBe(pawn.id);
      expect(getHouseState(after, H.mirrorStep)!.uses).toBe(1);
    });

    it('is spent after one use, and Viktor can never use it', () => {
      // Spent: a black knight could mirror White's knight move, but the use is gone.
      let s = chessEngine.beginTurn(position('1n2k3/4p3/8/8/8/8/4P3/1N2K3 w - -', [H.mirrorStep]));
      s = chessEngine.applyMove(s, move('e2', 'e4'));
      s = chessEngine.applyMove(s, { from: 'e7', to: 'e5', playerColor: 'black', ability: H.mirrorStep });
      s = chessEngine.applyMove(s, move('b1', 'c3'));
      expect(mirrorStepSquare(s, s.pieces.get('b8')!)).toBeNull();
      expect(listBotMoves(s, 'black').some(m => m.ability === H.mirrorStep)).toBe(false);
      // Unused, Black has just moved, White to move with a piece on the mirrored square: no ability for White.
      let v = chessEngine.beginTurn(position('1n2k3/p7/8/8/8/8/P7/1N2K3 b - -', [H.mirrorStep]));
      v = chessEngine.applyMove(v, move('b8', 'c6', 'black'));
      expect(v.turn).toBe('white');
      expect(getHouseState(v, H.mirrorStep)!.uses).toBe(0);
      expect(mirrorStepSquare(v, v.pieces.get('b1')!)).toBeNull();
      expect(listBotMoves(v, 'white').some(m => m.ability === H.mirrorStep)).toBe(false);
      expect(valid(v, { from: 'b1', to: 'c3', playerColor: 'white', ability: H.mirrorStep })).toBe(false);
    });

    it('the bot uses it when its search likes it', () => {
      let used = 0;
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) used += getHouseState(playHouseGame(seed, 100, [H.mirrorStep]), H.mirrorStep)!.uses;
      expect(used).toBeGreaterThan(0);
      sweep(H.mirrorStep, [1, 2]);
    }, 300_000);
  });

  describe('Point of Order', () => {
    it('Viktor\'s Queen cannot capture while it runs, but still moves', () => {
      const base = position('4k3/p7/8/3n4/8/8/P7/3QK3 w - -', [H.pointOfOrder]);
      const s = withActive(base, H.pointOfOrder, { pieceIds: ['white-queen-d1'], squares: ['d1'] });
      expect(valid(base, move('d1', 'd5'))).toBe(true);
      expect(valid(s, move('d1', 'd5'))).toBe(false);
      expect(valid(s, move('d1', 'd4'))).toBe(true);
    });

    it('the Diplomat calls it in Session 2 only; elsewhere when the Queen has a capture worth 3', () => {
      const boss = diplomatCards({ gossip: false, dossier: false }).map(p => p.id);
      let called = 0;
      for (const seed of [1, 2, 3, 4]) {
        playHouseGame(seed, 120, [...boss, H.pointOfOrder], {
          check(before, after) {
            const a = getHouseState(after, H.pointOfOrder)!;
            if (a.plan && !getHouseState(before, H.pointOfOrder)!.plan) {
              expect((after.modifierState['BOSS-diplomat'] as { session: number }).session).toBe(2);
              called++;
            }
          },
        });
      }
      expect(called).toBeGreaterThan(0);
      expect(sweep(H.pointOfOrder, [1, 2, 3, 4])).toBeGreaterThan(0);
    }, 300_000);
  });

  it('a version 3 run with every House Rule replays and verifies (Towers 3 and 4)', () => {
    const implemented = modifierRegistry.getAll().map(def => def.id);
    for (const [tower, seed] of [[3, 33], [4, 34]] as const) {
      const record: RunRecord = {
        version: 3, id: `h-${tower}-${seed}`, tower, seed, teachingMap: false, bonuses: {}, implemented,
        boonPool: [], napkinPool: [], housePool: Object.values(H), actions: [],
      };
      const played = simulateStoryRun(record);
      expect(verifyStoryRun(JSON.parse(JSON.stringify(played.record))).ok).toBe(true);
    }
  }, 900_000);
});
