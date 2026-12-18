import {
  buildPuzzleState,
  chessEngine,
  createEmptyPuzzle,
  getBarriers,
  getFlockPreview,
  validatePuzzle,
  type GameState,
  type PieceType,
  type Puzzle,
  type Square,
} from '@pigeon-chess/game-core';
import { describe, expect, it } from 'vitest';
import { mateInOne } from '../../puzzles/mateInOne';
import { portalEncore, studies, studyIds, type Study, type StudyChoice } from './studies';

function fixture(study: Study, choice?: StudyChoice, seed = 1): Puzzle {
  const pieces = study.pieces.slice();
  for (const step of choice?.steps ?? []) if (step.kind === 'place') pieces.push(step.piece);
  const puzzle = {
    ...createEmptyPuzzle('proof'),
    pieces,
    modifiers: study.modifierId ? [{ id: study.modifierId, owner: null }] : [],
    seed,
  };
  expect(validatePuzzle(puzzle)).toEqual([]);
  return puzzle;
}

function play(state: GameState, from: Square, to: Square, promotion?: PieceType) {
  expect(chessEngine.getLegalMoves(state, from)).toContain(to);
  return chessEngine.applyMove(state, { playerColor: state.turn, from, to, promotion });
}

// Independently paint the animation beats. Every piece and statue must end up
// on the engine's square, including when a wrong answer gets an actual reply.
function expectDrawing(study: Study, choice: StudyChoice, state: GameState) {
  const paint = new Map<Square, string>();
  for (const man of study.pieces) paint.set(man.square, man.color + man.type);
  for (const tile of study.tiles) if (tile.kind === 'statue') paint.set(tile.square, tile.kind);
  for (const step of choice.steps) {
    if (step.kind === 'mark') continue;
    if (step.kind === 'place') {
      expect(paint.has(step.piece.square)).toBe(false);
      paint.set(step.piece.square, step.piece.color + step.piece.type);
      continue;
    }
    const actor = paint.get(step.from);
    expect(actor).toBeDefined();
    expect(actor === 'statue').toBe(step.kind === 'push');
    paint.delete(step.from);
    paint.set(step.to, step.promotion ? 'white' + step.promotion : actor!);
  }
  const actual = new Map<Square, string>();
  for (const [square, piece] of state.pieces) actual.set(square, piece.color + piece.type);
  for (const [square, tile] of state.tiles) if (tile.statue) actual.set(square, 'statue');
  expect(paint, study.title + ' · ' + choice.label).toEqual(actual);
}

describe('Mural proofs', () => {
  it.each([...studyIds.map((id) => studies[id]), portalEncore])(
    '$title offers one answer and a legal setup',
    (study) => {
      fixture(study);
      expect(study.choices.filter((c) => c.correct)).toHaveLength(1);
      expect(new Set(study.choices.map((c) => c.label)).size).toBe(study.choices.length);
      expect(study.hints.every((line) => line.trim())).toBe(true);
      for (const choice of study.choices) {
        expect(choice.feedback.trim()).not.toBe('');
        expect(choice.steps.length).toBeGreaterThan(0);
      }
    },
  );

  it('lets the black king escape from every unpatched roof', () => {
    const { rivet } = studies;
    expect(mateInOne(fixture(rivet))).toBe(false);
    for (const choice of rivet.choices) {
      const puzzle = fixture(rivet, choice);
      expect(puzzle.pieces).toContainEqual({ type: 'pawn', color: 'black', square: choice.square });
      expect(mateInOne(puzzle)).toBe(choice.correct);
      const check = play(buildPuzzleState(puzzle), 'a1', 'a8');
      expect(chessEngine.isInCheck(check, 'black')).toBe(true);
      expect(check.status === 'checkmate').toBe(choice.correct);
      expectDrawing(rivet, choice, choice.correct ? check : play(check, 'g8', 'g7'));
    }
  });

  it('makes knight promotion the only mate, including moves by the supporting pieces', () => {
    const { knight } = studies;
    const base = buildPuzzleState(fixture(knight));
    const mates: string[] = [];
    for (const [from, piece] of base.pieces) {
      if (piece.color !== 'white') continue;
      for (const to of chessEngine.getLegalMoves(base, from)) {
        const promotions = chessEngine.isPromotionMove(base, from, to)
          ? (['queen', 'rook', 'bishop', 'knight'] as const)
          : [undefined];
        for (const promotion of promotions)
          if (play(base, from, to, promotion).status === 'checkmate') mates.push(from + to + promotion);
      }
    }
    expect(mates).toEqual(['f7f8knight']);
    for (const choice of knight.choices) {
      const after = play(base, 'f7', 'f8', choice.label.toLowerCase() as PieceType);
      expect(chessEngine.isInCheck(after, 'black')).toBe(choice.correct);
      expectDrawing(knight, choice, after);
    }
  });

  it('opens only on a full stop at c4 and leaves the parcel at the entry if the exit is occupied', () => {
    const { portal } = studies;
    for (const study of [portal, portalEncore]) {
      const start = buildPuzzleState(fixture(study));
      for (const { square, kind } of study.tiles) expect(start.tiles.get(square)?.portal).toBe(kind);
      for (const choice of study.choices) {
        const encore = study === portalEncore;
        const after = play(start, 'c1', encore ? 'c4' : choice.square);
        const target = encore ? choice.square : 'f5';
        expect(after.pieces.get(target)?.type === 'rook').toBe(choice.correct);
        if (encore) expect(after.pieces.get('f5')?.type).toBe('pawn');
        expectDrawing(study, choice, encore && !choice.correct ? start : after);
      }
    }
  });

  it('pushes Gerald from each side without moving the rook', () => {
    const { gerald } = studies;
    for (const choice of gerald.choices) {
      const start = buildPuzzleState(fixture(gerald, choice));
      expect(start.tiles.get('e4')?.statue).toBe(true);
      const after = play(start, choice.square, 'e4');
      expect(after.pieces.get(choice.square)?.type).toBe('rook');
      expect(!!after.tiles.get('f4')?.statue).toBe(choice.correct);
      expectDrawing(gerald, choice, after);
    }
  });

  it('sends the rook through b3, taking the pawn on the opposite side', () => {
    const { vent } = studies;
    const start = buildPuzzleState(fixture(vent, undefined, 8));
    expect(start.tiles.get('b3')?.isVent).toBe(true);
    expect(start.pieces.get('g6')?.type).toBe('pawn');
    expect(vent.tiles).toEqual([{ kind: 'vent', square: 'b3' }]);
    const after = play(start, 'b1', 'b3');
    expect(after.tiles.get('b3')?.ventOpen).toBe(true);
    expect(after.pieces.get('g6')?.type).toBe('rook');
    // A teaching diagram can show the entrance before the rook moves.
    // A vent revealed by a previous trip must give exactly the same result.
    const open = { ...start, tiles: new Map(start.tiles) };
    open.tiles.set('b3', { ...start.tiles.get('b3')!, isVent: false, ventOpen: true });
    expect(play(open, 'b1', 'b3').pieces).toEqual(after.pieces);
    for (const choice of vent.choices) {
      expect(after.pieces.get(choice.square)?.type === 'rook').toBe(choice.correct);
      expectDrawing(vent, choice, choice.correct ? after : start);
    }
  });

  it('lets the knight reach shelter while two sliding lines close at the landing', () => {
    const { birds } = studies;
    const initial = buildPuzzleState(fixture(birds, undefined, 12));
    // Advance only the turn counter. The live card chooses and places the block.
    const warning = chessEngine.beginTurn({ ...initial, turnNumber: 11 });
    const flock = birds.tiles
      .filter((t) => t.kind === 'flock')
      .map((t) => t.square)
      .sort();
    expect(getFlockPreview(warning).slice().sort()).toEqual(flock);
    const landed = chessEngine.beginTurn({ ...warning, turnNumber: 13 });
    expect(
      getBarriers(landed, 'flock')
        .map((b) => b.square)
        .sort(),
    ).toEqual(flock);
    for (const choice of birds.choices) {
      expect(chessEngine.getLegalMoves(warning, choice.square)).toContain('f5');
      expect(chessEngine.getLegalMoves(landed, choice.square).includes('f5')).toBe(choice.correct);
      if (!choice.correct) {
        for (const step of choice.steps) {
          if (step.kind !== 'mark') continue;
          expect(step.tone).toBe('blocked');
          for (const square of step.squares) expect(flock).toContain(square);
        }
      }
      expectDrawing(birds, choice, choice.correct ? play(landed, choice.square, 'f5') : landed);
    }
  });
});
