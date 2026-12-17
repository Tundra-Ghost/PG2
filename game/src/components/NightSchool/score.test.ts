import { describe, expect, it } from 'vitest';
import { buildPuzzleState, chessEngine, getPuzzleProgress, validatePuzzle } from '@pigeon-chess/game-core';
import { builtInPuzzleId } from '../../puzzles/starterPuzzles';
import { finale, parts, readSlip, slips } from './score';

describe('Night School', () => {
  it('only admits the five exact passwords, ignoring case and surrounding whitespace', () => {
    expect(parts.length).toBe(slips.length);
    slips.forEach((slip, i) => {
      expect(readSlip('  ' + slip.code.toLowerCase() + ' ')).toBe(parts[i]);
      expect(slip.code[0].toLowerCase()).toBe(parts[i].note[0]);
    });
    expect(readSlip('ÉTUDE')).toBe(parts[3]);
    for (const code of ['day school', 'FANFARES', 'coo', '', 'drum and bass'])
      expect(readSlip(code)).toBeUndefined();
  });

  it.each([...parts, finale])(
    'has exactly one winning move, the printed note, for $puzzle.title',
    (study) => {
      const { puzzle, note } = study;
      expect(validatePuzzle(puzzle)).toEqual([]);
      expect(builtInPuzzleId(puzzle)).toBeNull();
      const start = buildPuzzleState(puzzle);
      const winners = [];
      for (const piece of puzzle.pieces) {
        if (piece.color !== puzzle.toMove) continue;
        const from = piece.square;
        for (const to of chessEngine.getLegalMoves(start, from)) {
          const next = chessEngine.applyMove(start, { from, to, playerColor: start.turn });
          if (getPuzzleProgress(puzzle, start, next).status === 'solved') winners.push({ from, to });
        }
      }
      expect(winners).toEqual([{ from: study.move.match(/from (\w\d)/)?.[1], to: note }]);
      expect(study.move).toContain('to ' + note);
    },
  );
});
