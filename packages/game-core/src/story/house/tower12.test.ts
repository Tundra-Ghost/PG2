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
import { getHouseState, saveHouseState, FULL_ROUND, type HouseActive } from './framework';
import { secondGuessSquare } from './tower12';
import { playHouseGame } from './playTest';
import { archivistCards } from '../boss/archivist';
import { prodigyCards } from '../boss/prodigy';
import { simulateStoryRun } from '../simulate';
import { verifyStoryRun } from '../verify';
import type { RunRecord } from '../session';

const H = HOUSE_RULE_IDS;

/** A FEN position with `ids` on Black (the enemy), White to move unless the FEN says otherwise. */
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

/** A rule's state for comparing two games: piece ids are random per game, so they are left out. */
const noIds = (s: unknown) => JSON.stringify(s, (k, v) => (k === 'pieceIds' ? undefined : v));

/** Plays games with one rule on the enemy and checks the framework rulings every ply. Returns how many effects really started (not fizzles). */
function sweep(id: string, seeds: number[], extra: string[] = [], viktorColor: 'white' | 'black' = 'white'): number {
  let fired = 0;
  for (const seed of seeds) {
    const log: string[] = [];
    const end = playHouseGame(seed, 120, [...extra, id], {
      viktorColor,
      check(before, after) {
        const b = getHouseState(before, id);
        const a = getHouseState(after, id)!;
        if (a.plan) expect(a.plan.startsAt - a.plan.announcedAt).toBeGreaterThanOrEqual(FULL_ROUND);
        if (a.active && !b?.active) {
          expect(a.active.startsAt - a.active.announcedAt).toBeGreaterThanOrEqual(FULL_ROUND);
          fired++;
        }
        // An ability rule (Second Guess) has no timed effect: count its uses.
        if (id === H.secondGuess && a.uses > (b?.uses ?? 0)) fired++;
        // No King marked; a crayon wall is never drawn or put up next to a King.
        for (const k of [...after.pieces.values()].filter(p => p.type === 'king')) {
          expect(a.plan?.pieceIds.includes(k.id) ?? false).toBe(false);
          expect(a.active?.pieceIds.includes(k.id) ?? false).toBe(false);
          const fresh = (a.plan && !b?.plan) ? a.plan.squares : (a.active && !b?.active && id === H.crayonWall) ? a.active.squares : [];
          if (id === H.crayonWall) for (const sq of fresh) expect(near(sq, k.square)).toBe(false);
        }
        if (after.status === 'active') expect(hasAnyValidMove(after)).toBe(true);
        log.push(noIds(a));
      },
    });
    expect(end.moveHistory.length).toBeGreaterThan(0);
    const again: string[] = [];
    playHouseGame(seed, 120, [...extra, id], { viktorColor, check: (_b, after) => again.push(noIds(getHouseState(after, id))) });
    expect(again).toEqual(log);
  }
  return fired;
}

describe('Tower 1 and 2 House Rules', () => {
  it('are all built, hidden, and owned by the enemy only', () => {
    for (const id of [H.blanketFort, H.crayonWall, H.imaginaryFriend, H.stopwatchFreeze, H.secondGuess, H.overtime]) {
      expect(modifierRegistry.get(id)).toBeDefined();
      expect(modifierRegistry.getAll().some(d => d.id === id)).toBe(false);
    }
  });

  describe('Blanket Fort', () => {
    // Black knight on d5 attacked by the e4 pawn; every knight square is attacked by White.
    const fen = '4k3/8/8/3n4/4P3/2Q5/8/4K3 w - -';
    it('the piece in the fort cannot be captured or move, and still gives check', () => {
      const base = position(fen, [H.blanketFort]);
      const knight = base.pieces.get('d5')!;
      const s = withActive(base, H.blanketFort, { pieceIds: [knight.id], squares: ['d5'] });
      expect(valid(base, move('e4', 'd5'))).toBe(true);
      expect(valid(s, move('e4', 'd5'))).toBe(false);
      expect(valid(s, move('c3', 'd5'))).toBe(false);
      const black = { ...s, turn: 'black' as const };
      expect(valid(black, move('d5', 'b4', 'black'))).toBe(false);
      expect(valid(black, move('e8', 'e7', 'black'))).toBe(true);
      // It still gives check: a King next to its attack is attacked.
      const check = withActive(position('4k3/8/8/3n4/8/4K3/8/8 w - -', [H.blanketFort]), H.blanketFort, { pieceIds: ['black-knight-d5'], squares: ['d5'] });
      expect(isInCheck(check, 'white')).toBe(true);
    });

    it('the bot uses it in real games, a full round ahead, and only in Wren\'s phase 2 in her fight', () => {
      expect(sweep(H.blanketFort, [1, 2, 3, 4, 5, 6])).toBeGreaterThan(0);
      const boss = prodigyCards({ margaretIgnored: false }).map(p => p.id);
      playHouseGame(3, 80, [...boss, H.blanketFort], {
        check(before, after) {
          const b = getHouseState(before, H.blanketFort)!;
          const a = getHouseState(after, H.blanketFort)!;
          if (a.plan && !b.plan) expect((after.modifierState['BOSS-prodigy'] as { phase: number }).phase).toBe(2);
        },
      });
    }, 240_000);
  });

  describe('Crayon Wall', () => {
    it('blocks both sides for its time and is never next to a King', () => {
      const base = position('4k3/8/8/8/8/8/3R4/4K3 w - -', [H.crayonWall]);
      const s = { ...base, tiles: new Map(base.tiles) };
      for (const q of ['c4', 'd4', 'e4'] as Square[]) s.tiles.set(q, { square: q, effects: [], barrier: { kind: 'crayon', until: 99 }, isVoid: true });
      expect(valid(base, move('d2', 'd6'))).toBe(true);
      expect(valid(s, move('d2', 'd6'))).toBe(false);
      expect(valid(s, move('d2', 'd4'))).toBe(false);
      expect(valid(s, move('d2', 'd3'))).toBe(true);
    });

    it('comes in Wren\'s phase 3 only, and the bot draws walls', () => {
      const boss = prodigyCards({ margaretIgnored: false }).map(p => p.id);
      let walls = 0;
      for (const seed of [2, 3, 4]) {
        playHouseGame(seed, 120, [...boss, H.crayonWall], {
          check(before, after) {
            const b = getHouseState(before, H.crayonWall)!;
            const a = getHouseState(after, H.crayonWall)!;
            if (a.plan && !b.plan) {
              expect((after.modifierState['BOSS-prodigy'] as { phase: number }).phase).toBe(3);
              walls++;
            }
          },
        });
      }
      expect(walls).toBeGreaterThan(0);
      expect(sweep(H.crayonWall, [7, 8])).toBeGreaterThan(0);
    }, 240_000);
  });

  describe('Imaginary Friend', () => {
    it('a ghost pawn blocks a square and cannot be taken, and the bot places one to guard its King', () => {
      const base = position('4k3/8/8/8/8/8/8/R3K3 w - -', [H.imaginaryFriend]);
      const s = { ...base, tiles: new Map(base.tiles) };
      s.tiles.set('a6', { square: 'a6', effects: [], barrier: { kind: 'ghost', until: 99 }, isVoid: true });
      expect(valid(base, move('a1', 'a8'))).toBe(true);
      expect(valid(s, move('a1', 'a8'))).toBe(false);
      expect(valid(s, move('a1', 'a6'))).toBe(false);
      expect(sweep(H.imaginaryFriend, [1, 2, 3, 4])).toBeGreaterThan(0);
    }, 240_000);
  });

  describe('Stopwatch Freeze', () => {
    it('the frozen piece cannot move, but not when that would leave Viktor no move', () => {
      const base = position('4k3/8/8/3p4/8/8/3R4/4K3 w - -', [H.stopwatchFreeze]);
      const s = withActive(base, H.stopwatchFreeze, { pieceIds: ['white-rook-d2'], squares: ['d2'] });
      expect(valid(s, move('d2', 'd5'))).toBe(false);
      expect(valid(s, move('e1', 'f1'))).toBe(true);
      // Only the rook can move (the King is boxed in): the freeze does not bind.
      const boxed = withActive(position('6rk/p7/8/8/8/7p/3R3P/7K w - -', [H.stopwatchFreeze]), H.stopwatchFreeze, { pieceIds: ['white-rook-d2'], squares: ['d2'] });
      expect(valid(boxed, move('d2', 'd5'))).toBe(true);
    });

    it('the bot freezes Viktor\'s best capturer, and never while he is in check', () => {
      expect(sweep(H.stopwatchFreeze, [1, 2, 3, 4, 5, 6])).toBeGreaterThan(0);
      playHouseGame(2, 100, [H.stopwatchFreeze], {
        check(before, after) {
          const a = getHouseState(after, H.stopwatchFreeze)!;
          if (a.active && !getHouseState(before, H.stopwatchFreeze)!.active) expect(isInCheck(after, 'white')).toBe(false);
        },
      });
      // Viktor as Black: the freeze still lands on his pieces.
      expect(sweep(H.stopwatchFreeze, [9, 10, 11], [], 'black')).toBeGreaterThan(0);
    }, 240_000);
  });

  describe('Second Guess', () => {
    it('puts a piece back after a quiet move, once, never after a capture or onto a check', () => {
      let s = position('4k3/p7/8/8/8/8/P7/4K1n1 b - -', [H.secondGuess]);
      s = chessEngine.beginTurn(s);
      s = chessEngine.applyMove(s, move('g1', 'f3', 'black'));
      s = chessEngine.applyMove(s, move('e1', 'd1'));
      const knight = s.pieces.get('f3')!;
      expect(secondGuessSquare(s, knight)).toBe('g1');
      const ability: Move = { from: 'f3', to: 'g1', playerColor: 'black', ability: H.secondGuess };
      expect(valid(s, ability)).toBe(true);
      expect(listBotMoves(s, 'black').some(m => m.ability === H.secondGuess)).toBe(true);
      const after = chessEngine.applyMove(s, ability);
      expect(after.pieces.get('g1')?.id).toBe(knight.id);
      // Once a match.
      const again = chessEngine.applyMove(chessEngine.applyMove(after, move('d1', 'e1')), move('g1', 'f3', 'black'));
      expect(secondGuessSquare(chessEngine.applyMove(again, move('e1', 'd1')), again.pieces.get('f3')!)).toBeNull();
      // Viktor can never use it, even after his own quiet knight move.
      let v = chessEngine.beginTurn(position('4k3/p7/8/8/8/8/P7/4K1N1 w - -', [H.secondGuess]));
      v = chessEngine.applyMove(chessEngine.applyMove(v, move('g1', 'f3')), move('e8', 'd8', 'black'));
      expect(secondGuessSquare(v, v.pieces.get('f3')!)).toBeNull();
      expect(valid(v, { from: 'f3', to: 'g1', playerColor: 'white', ability: H.secondGuess })).toBe(false);
      expect(listBotMoves(v, 'white').some(m => m.ability === H.secondGuess)).toBe(false);
      // Not after a capture.
      let c = chessEngine.beginTurn(position('4k3/p7/8/8/8/5P2/P7/4K1n1 b - -', [H.secondGuess]));
      c = chessEngine.applyMove(chessEngine.applyMove(c, move('g1', 'f3', 'black')), move('e1', 'd1'));
      expect(secondGuessSquare(c, c.pieces.get('f3')!)).toBeNull();
      // Not if going back would check Viktor: back on g3 the knight would check the King on h1.
      let k = chessEngine.beginTurn(position('4k3/p7/8/8/8/6n1/P7/7K b - -', [H.secondGuess]));
      k = chessEngine.applyMove(chessEngine.applyMove(k, move('g3', 'e4', 'black')), move('a2', 'a3'));
      expect(secondGuessSquare(k, k.pieces.get('e4')!)).toBeNull();
    });

    it('the bot uses it in real games when its search likes it', () => {
      expect(sweep(H.secondGuess, [1, 2, 3, 4, 5, 6, 7, 8])).toBeGreaterThan(0);
    }, 240_000);
  });

  describe('Overtime', () => {
    it('two pawn moves in a row, quiet, in Chapter 3 of the Archivist\'s fight', () => {
      const boss = archivistCards({ short: false }).map(p => p.id);
      let seen = 0;
      for (const seed of [1, 2, 3]) {
        playHouseGame(seed, 160, [...boss, H.overtime], {
          check(before, after) {
            const b = getHouseState(before, H.overtime)!;
            const a = getHouseState(after, H.overtime)!;
            if (a.plan && !b.plan) expect((after.modifierState['BOSS-archivist'] as { chapter: number }).chapter).toBe(3);
            // The move made while Overtime runs is the marked pawn's, quiet.
            if (b.active?.pieceIds.length && before.turn === 'black' && after.moveHistory.length > before.moveHistory.length) {
              const rec = after.moveHistory[after.moveHistory.length - 1];
              if (rec.pieceMoved.id === b.active.pieceIds[0]) {
                seen++;
                expect(rec.pieceMoved.type).toBe('pawn');
                expect(rec.pieceCaptured).toBeUndefined();
              }
            }
          },
        });
      }
      expect(sweep(H.overtime, [1, 2, 3])).toBeGreaterThan(0);
      expect(seen).toBeGreaterThan(0);
    }, 300_000);
  });

  it('a version 3 run with every House Rule replays and verifies (Towers 1 and 2)', () => {
    const implemented = modifierRegistry.getAll().map(def => def.id);
    for (const [tower, seed] of [[1, 31], [2, 32], [2, 45]] as const) {
      const record: RunRecord = {
        version: 3, id: `h-${tower}-${seed}`, tower, seed, teachingMap: false, bonuses: {}, implemented,
        boonPool: [], napkinPool: [], housePool: Object.values(H), actions: [],
      };
      const played = simulateStoryRun(record);
      expect(verifyStoryRun(JSON.parse(JSON.stringify(played.record))).ok).toBe(true);
    }
  }, 600_000);
});
