import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { seatToMove } from '../engine/seats';
import { COACH_LESSONS } from './lesson';
import { expandSquares, tourBoardMarks, type ScreenLesson } from './tour';
import { buildTourBoard } from './tourBoard';

const l3 = COACH_LESSONS.find((lesson): lesson is ScreenLesson => lesson.id === 'L3' && lesson.kind === 'screen')!;
const boards = COACH_LESSONS.filter((lesson): lesson is ScreenLesson => lesson.kind === 'screen').flatMap(lesson =>
  lesson.steps.flatMap((step, i) => (step.board ? [{ name: `${lesson.id} step ${i + 1}`, step, board: step.board }] : [])),
);

describe('screen lesson boards', () => {
  it('2v1 shows a real board on every step', () => {
    expect(l3.steps.every(step => step.board)).toBe(true);
  });

  it('every board builds into a real 12-wide 2v1 position, nobody in check', () => {
    for (const { name, board } of boards) {
      const state = buildTourBoard(board);
      expect(state, name).not.toBeNull();
      if (!state) continue;
      expect(state.board?.files, name).toBe(12);
      expect(state.status, name).toBe('active');
      expect(chessEngine.isInCheck(state, 'white'), name).toBe(false);
      const kings = [...state.pieces.values()].filter(piece => piece.type === 'king');
      expect(kings.filter(king => king.seat === 'bot').length, name).toBeGreaterThan(0);
      for (const seat of ['A', 'B'] as const) expect(kings.some(king => king.seat === seat), `${name}: ${seat} king`).toBe(true);
    }
  });

  it('never has more of a piece type than the start (no promotions are shown), and each board has a label', () => {
    const count = (state: NonNullable<ReturnType<typeof buildTourBoard>>, seat: string) => {
      const by: Record<string, number> = {};
      for (const piece of state.pieces.values()) if (piece.seat === seat) by[piece.type] = (by[piece.type] ?? 0) + 1;
      return by;
    };
    const start = buildTourBoard({})!;
    for (const { name, board } of boards) {
      expect(board.label, name).toBeTruthy();
      const state = buildTourBoard(board)!;
      for (const seat of ['A', 'B', 'bot']) {
        const have = count(state, seat);
        const max = count(start, seat);
        for (const [type, n] of Object.entries(have)) expect(n, `${name}: ${seat} ${type}`).toBeLessThanOrEqual(max[type] ?? 0);
      }
    }
  });

  it('every marked item is on the screen and marks real squares', () => {
    for (const { name, step, board } of boards) {
      const ids = new Set(step.scene.groups.flatMap(group => group.items.map(item => item.id)));
      for (const [id, specs] of Object.entries(board.marks ?? {})) {
        expect(ids.has(id), `${name}: ${id}`).toBe(true);
        for (const spec of specs) expect(expandSquares([spec]).length, `${name}: ${spec}`).toBeGreaterThan(0);
        expect(expandSquares(specs).length, `${name}: ${id}`).toBeGreaterThan(0);
      }
    }
  });

  it('shows what the step is about', () => {
    const [seats, order, hp, revive, yeet] = l3.steps.map(step => buildTourBoard(step.board!)!);
    // Friend A owns files a to f, B g to l; the bot has 23 pieces.
    expect([...seats.pieces.values()].filter(piece => piece.color === 'black')).toHaveLength(23);
    expect(seats.pieces.get('a1')?.seat).toBe('A');
    expect(seats.pieces.get('l1')?.seat).toBe('B');
    // A just moved: the bot is next.
    expect(seatToMove(order)).toBe('bot');
    expect(order.moveHistory[order.moveHistory.length - 1]?.move.to).toBe('c4');
    // B is down to one king.
    expect([...hp.pieces.values()].filter(piece => piece.seat === 'B' && piece.type === 'king')).toHaveLength(1);
    // B is out; A's pawn is one step from promoting.
    // B is out the way the rules allow: 0 HP, only a king left.
    expect(revive.seats?.out).toEqual(['B']);
    expect([...revive.pieces.values()].filter(piece => piece.seat === 'B').map(piece => piece.type)).toEqual(['king']);
    expect(revive.pieces.get('e7')?.seat).toBe('A');
    expect(chessEngine.isPromotionMove(revive, 'e7', 'e8')).toBe(true);
    // The rook has a bot bishop, a partner knight and its own pawn next to it.
    expect(yeet.pieces.get('d4')).toMatchObject({ type: 'rook', seat: 'A' });
    expect(yeet.pieces.get('d5')).toMatchObject({ seat: 'bot' });
    expect(yeet.pieces.get('e4')).toMatchObject({ type: 'knight', seat: 'B' });
    expect(yeet.pieces.get('d3')).toMatchObject({ type: 'pawn', seat: 'A' });
  });

  it('a box of squares expands, and items light their squares', () => {
    expect(expandSquares(['a1:b2'])).toEqual(['a1', 'b1', 'a2', 'b2']);
    expect(expandSquares(['l8', 'z9', 'f2:e1'])).toEqual(['l8', 'e1', 'f1', 'e2', 'f2']);
    expect(tourBoardMarks(l3.steps[0], ['b', null])).toHaveLength(12);
    expect(tourBoardMarks(l3.steps[0], [])).toEqual([]);
  });
});
