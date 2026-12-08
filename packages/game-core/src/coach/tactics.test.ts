import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { chessEngine } from '../engine/ChessEngine';
import { getWinner } from '../engine/result';
import type { GameState, Square } from '../engine/types';
import { COACH_LESSONS, judgeAction, parseAction, playAction, startStage, type BoardLesson, type LessonStage, type StageRun } from './lesson';
import { lessonsOf, nextLesson, emptyCoach, skipTrack } from './save';

/** The Tactics track: classic chess tactics on a plain board (no cards). */
const tactics = COACH_LESSONS.filter((lesson): lesson is BoardLesson => lesson.kind === 'board' && lesson.track === 'tactics');
const stages = tactics.flatMap(lesson => lesson.stages.map((stage, i) => ({ name: `${lesson.id} stage ${i + 1}`, stage })));

function play(stage: LessonStage, run: StageRun, text: string) {
  const action = parseAction(run.state, text);
  expect(action, text).not.toBeNull();
  return judgeAction(stage, run, action!);
}

const VALUE: Record<string, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };

/** White's material minus Black's. */
function material(state: GameState): number {
  let total = 0;
  for (const piece of state.pieces.values()) total += (piece.color === 'white' ? 1 : -1) * (VALUE[piece.type] ?? 0);
  return total;
}

/** Material after White's best recapture on the square Black just moved to (or none). */
function recaptured(state: GameState): number {
  const last = state.moveHistory[state.moveHistory.length - 1];
  let best = material(state);
  if (!last) return best;
  for (const text of sideMoves(state)) {
    if (text.slice(2) !== last.move.to) continue;
    const taken = playAction(state, parseAction(state, text)!);
    if (taken) best = Math.max(best, material(taken));
  }
  return best;
}

function sideMoves(state: GameState): string[] {
  const out: string[] = [];
  for (const piece of state.pieces.values()) {
    if (piece.color !== state.turn) continue;
    for (const to of chessEngine.getLegalMoves(state, piece.square)) out.push(`${piece.square}${to}`);
  }
  return out.sort();
}

describe('Tactics track', () => {
  it('has forks, pins, discoveries, skewers, double check, back-rank mate and the later tactics', () => {
    expect(lessonsOf('tactics').map(lesson => lesson.title)).toEqual([
      'Forks',
      'Pins',
      'Discovered attacks',
      'Practice: Forks',
      'Practice: Pins',
      'Practice: Discoveries',
      'Skewers',
      'Double check',
      'Back-rank mate',
      'Removing the defender',
      'In-between moves',
      'Deflection',
      'Decoy',
      'Smothered mate',
      'Overloading',
      'Interference',
      'X-ray',
      'Zugzwang',
      'Perpetual check',
    ]);
    for (const lesson of tactics) {
      expect(lesson.stages.length, lesson.id).toBeGreaterThanOrEqual(2);
      expect(lesson.stages.length, lesson.id).toBeLessThanOrEqual(4);
      // Plain chess: no cards in tactics lessons.
      for (const stage of lesson.stages) expect(stage.cards ?? [], lesson.id).toEqual([]);
    }
  });

  it('Continue walks the track and Skip skips it, like the other tracks', () => {
    let save = emptyCoach();
    expect(nextLesson(save, 'tactics')?.id).toBe('T1');
    save = skipTrack(save, 'tactics');
    expect(nextLesson(save, 'tactics')).toBeNull();
    // Skipping Tactics leaves Chess Basics alone.
    expect(nextLesson(save, 'basics')?.id).toBe('B1');
  });
});

describe.each(stages)('$name', ({ stage }) => {
  it('is a legal chess position', () => {
    const run = startStage(stage);
    const pieces = [...run.state.pieces.values()];
    expect(pieces.filter(p => p.type === 'king' && p.color === 'white')).toHaveLength(1);
    expect(pieces.filter(p => p.type === 'king' && p.color === 'black')).toHaveLength(1);
    for (const pawn of pieces.filter(p => p.type === 'pawn')) expect(['1', '8'], pawn.square).not.toContain(pawn.square[1]);
    expect(chessEngine.isInCheck(run.state, 'white')).toBe(false);
    expect(chessEngine.isInCheck(run.state, 'black')).toBe(false);
    // Kings never touch.
    const [wk, bk] = ['white', 'black'].map(c => pieces.find(p => p.type === 'king' && p.color === c)!.square);
    const gap = Math.max(Math.abs(wk.charCodeAt(0) - bk.charCodeAt(0)), Math.abs(Number(wk[1]) - Number(bk[1])));
    expect(gap).toBeGreaterThan(1);
  });

  it('every solution move is legal, and Chick plays the scripted reply (not a fallback)', () => {
    let run = startStage(stage);
    stage.solution.forEach((text, i) => {
      const action = parseAction(run.state, text)!;
      expect(playAction(run.state, action), `${text} is legal`).not.toBeNull();
      const verdict = judgeAction(stage, run, action);
      expect(verdict.kind, text).toBe('ok');
      if (verdict.kind !== 'ok') return;
      run = verdict.run;
      if (verdict.done) return;
      const reply = stage.replies?.[i];
      expect(reply, 'a reply for every move before the last').toBeDefined();
      const last = run.state.moveHistory[run.state.moveHistory.length - 1];
      expect(`${last.move.from}${last.move.to}`).toBe(reply);
    });
  });

  it('after the key move, Chick loses at least two pawns of material whatever Chick does (or gets mated)', () => {
    if (!stage.goals.some(goal => goal.type === 'capture')) return;
    let run = startStage(stage);
    const start = material(run.state);
    // The key move is the one before the final capture. A decoy first plays its lure (with Chick's scripted reply).
    const key = Math.max(0, stage.solution.length - 2);
    for (const text of stage.solution.slice(0, key)) {
      // A lure only counts if Chick must take it: exactly one legal answer.
      const lured = playAction(run.state, parseAction(run.state, text)!)!;
      expect(sideMoves(lured), `the lure ${text} must be forced`).toHaveLength(1);
      const verdict = play(stage, run, text);
      if (verdict.kind !== 'ok') throw new Error(`${text} was not taken`);
      run = verdict.run;
    }
    const after = playAction(run.state, parseAction(run.state, stage.solution[key])!)!;
    for (const reply of sideMoves(after)) {
      const next = playAction(after, parseAction(after, reply)!);
      if (!next) continue;
      // White has a move that keeps a net gain even after Chick's best answer to it.
      const wins = sideMoves(next).some(text => {
        const done = playAction(next, parseAction(next, text)!);
        if (!done) return false;
        if (getWinner(done) === 'white') return true;
        // A quiet move cannot gain material, so it only counts when White is already 2 ahead
        // (then it may keep the lead, e.g. by saving a piece). Skipping the rest keeps the search
        // fast, and it never lets a stage pass that would fail the full search.
        if (material(done) === material(next) && material(done) - start < 2) return false;
        const answers = sideMoves(done)
          .map(answer => playAction(done, parseAction(done, answer)!))
          .filter((state): state is GameState => state !== null);
        const worst = answers.length === 0 ? material(done) : Math.min(...answers.map(recaptured));
        return worst - start >= 2;
      });
      expect(wins, `after ${stage.solution[key]} ${reply}, White still wins material`).toBe(true);
    }
  });
});

describe('Tactics: the key ideas hold', () => {
  const lesson = (id: string) => tactics.find(l => l.id === id)!;
  const square = (state: GameState, sq: string) => state.pieces.get(sq as Square);

  it('T2: the pinned knight on c6 has no legal move', () => {
    const run = startStage(lesson('T2').stages[1]);
    expect(square(run.state, 'c6')?.type).toBe('knight');
    const black = { ...run.state, turn: 'black' as const };
    expect([...chessEngine.getLegalMoves(black, 'c6')]).toEqual([]);
  });

  it('T2: trading the bishop for the pinned knight is a wrong move with its own line', () => {
    const stage = lesson('T2').stages[1];
    const verdict = play(stage, startStage(stage), 'b5c6');
    expect(verdict.kind).toBe('wrong');
  });

  it('T3: Bg5 gives check but lets the Queen take the rook, so it is called out', () => {
    const stage = lesson('T3').stages[1];
    const run = startStage(stage);
    const after = playAction(run.state, parseAction(run.state, 'e3g5')!)!;
    expect(chessEngine.isInCheck(after, 'black')).toBe(true);
    expect(chessEngine.getLegalMoves(after, 'h4').includes('e1' as Square)).toBe(true);
    expect(play(stage, run, 'e3g5').kind).toBe('wrong');
  });

  it('T3: any safe knight move is discovered checkmate; Nxg7 is not', () => {
    const stage = lesson('T3').stages[2];
    const run = startStage(stage);
    for (const to of ['f6', 'f4', 'g3']) {
      const verdict = play(stage, run, `h5${to}`);
      expect(verdict.kind === 'ok' && verdict.done, `h5${to}`).toBe(true);
    }
    expect(play(stage, run, 'h5g7').kind).toBe('wrong');
  });

  it('T6: only Bf7 mates; any other bishop move lets the rook block', () => {
    const stage = lesson('T6').stages[2];
    const run = startStage(stage);
    const mates = sideMoves(run.state).filter(text => {
      const after = playAction(run.state, parseAction(run.state, text)!);
      return after && getWinner(after) === 'white';
    });
    expect(mates).toEqual(['e8f7']);
  });

  it('T5: a rook grab on e5 loses the rook, so it is a wrong move', () => {
    const stage = lesson('T5').stages[1];
    expect(play(stage, startStage(stage), 'e1e5').kind).toBe('wrong');
  });

  it('T6: both knight discoveries that hit the Queen are accepted', () => {
    const stage = lesson('T6').stages[0];
    for (const first of ['e4c5', 'e4d6']) {
      const one = play(stage, startStage(stage), first);
      expect(one.kind, first).toBe('ok');
      if (one.kind !== 'ok') continue;
      const knight = first.slice(2);
      const two = play(stage, one.run, `${knight}b7`);
      expect(two.kind === 'ok' && two.done, first).toBe(true);
    }
  });

  const mates = (state: GameState) =>
    sideMoves(state).filter(text => {
      const after = playAction(state, parseAction(state, text)!);
      return after !== null && getWinner(after) === 'white';
    });

  it('T8: both knight double checks are accepted, and both mate in step 2', () => {
    const first = lesson('T8').stages[0];
    for (const move of ['e4f6', 'e4d6']) {
      const verdict = play(first, startStage(first), move);
      expect(verdict.kind === 'ok' && verdict.done, move).toBe(true);
    }
    expect(mates(startStage(lesson('T8').stages[1]).state)).toEqual(['e4d6', 'e4f6']);
  });

  it('T8 puzzle: only the double check mates; a single discovered check can be blocked', () => {
    const run = startStage(lesson('T8').stages[2]);
    expect(mates(run.state)).toEqual(['d4d8']);
  });

  it('T9: without air, Chick really mates with Re1', () => {
    const run = startStage(lesson('T9').stages[1]);
    const idle = playAction(run.state, parseAction(run.state, 'a2a3')!)!;
    const mate = playAction(idle, parseAction(idle, 'e8e1')!)!;
    expect(getWinner(mate)).toBe('black');
    const air = playAction(run.state, parseAction(run.state, 'h2h3')!)!;
    const check = playAction(air, parseAction(air, 'e8e1')!)!;
    expect(getWinner(check)).toBeNull();
  });

  it('T9 puzzle: after the Queen check, taking it is the only move, and no mate in one exists', () => {
    const stage = lesson('T9').stages[2];
    const run = startStage(stage);
    expect(mates(run.state)).toEqual([]);
    const check = playAction(run.state, parseAction(run.state, 'e2e8')!)!;
    expect(sideMoves(check)).toEqual(['a8e8']);
  });

  it('T9: every pawn push that makes a square is accepted; Kf1 and Bc4 also stop it and get a true line', () => {
    const stage = lesson('T9').stages[1];
    for (const move of ['h2h3', 'g2g3', 'f2f3', 'f2f4']) {
      const verdict = play(stage, startStage(stage), move);
      expect(verdict.kind === 'ok' && verdict.done, move).toBe(true);
    }
    for (const move of ['g1f1', 'b3c4']) {
      const verdict = play(stage, startStage(stage), move);
      expect(verdict.kind, move).toBe('wrong');
      if (verdict.kind === 'wrong') expect(verdict.line).toMatch(/stops it too/);
    }
  });

  it('T8: discovered checks that only win the Queen are told there is a mate', () => {
    const stage = lesson('T8').stages[2];
    for (const move of ['d4d6', 'd4a4']) {
      const verdict = play(stage, startStage(stage), move);
      expect(verdict.kind === 'wrong' && verdict.line, move).toMatch(/wins the Queen/);
    }
  });

  it('player text uses words, not chess notation like "Re1"', () => {
    const text = JSON.stringify(tactics.map(l => [l.done, l.stages.map(st => [st.lines, st.goalText, st.praise, st.wrongLine, st.wrong])]));
    expect(text).not.toMatch(/\b[KQRBN][a-h]?x?[a-h][1-8]\b/);
  });

  it('T10: with the knight gone, Queen takes h7 is mate; with it there, the knight takes the Queen', () => {
    const stage = lesson('T10').stages[1];
    const run = startStage(stage);
    const early = playAction(run.state, parseAction(run.state, 'h3h7')!)!;
    expect(sideMoves(early)).toContain('f6h7');
    expect(play(stage, run, 'h3h7').kind).toBe('wrong');
  });

  it('T11: taking back at once is a wrong move; the in-between check wins both', () => {
    const stage = lesson('T11').stages[0];
    for (const move of ['f3d1', 'e1d1']) expect(play(stage, startStage(stage), move).kind, move).toBe('wrong');
    const puzzle = lesson('T11').stages[1];
    expect(play(puzzle, startStage(puzzle), 'd5c3').kind).toBe('wrong');
    expect(play(puzzle, startStage(puzzle), 'b2c3').kind).toBe('wrong');
  });

  it('T10: a wrong move on the second step gets a line that is still true', () => {
    const stage = lesson('T10').stages[1];
    const one = play(stage, startStage(stage), 'g5f6');
    expect(one.kind).toBe('ok');
    if (one.kind !== 'ok') return;
    const two = play(stage, one.run, 'd3h7');
    expect(two.kind).toBe('wrong');
    if (two.kind === 'wrong') expect(two.line).not.toMatch(/gives away/);
  });

  it('T12: after taking, Chick either takes back and gets mated, or stays a piece down', () => {
    for (const stage of lesson('T12').stages) {
      const run = startStage(stage);
      const start = material(run.state);
      const after = playAction(run.state, parseAction(run.state, stage.solution[0])!)!;
      for (const reply of sideMoves(after)) {
        const next = playAction(after, parseAction(after, reply)!);
        if (!next) continue;
        const mate = mates(next).length > 0;
        // Not taking back leaves White clearly ahead (at least a piece), not just better than at the start.
        expect(mate || material(next) >= 3, `${stage.solution[0]} ${reply}`).toBe(true);
      }
    }
  });

  it('T13: the lure is forced, and the fork follows', () => {
    const stage = lesson('T13').stages[0];
    const run = startStage(stage);
    const lure = playAction(run.state, parseAction(run.state, 'f1f8')!)!;
    expect(sideMoves(lure)).toEqual(['g8f8']);
  });

  it('T15: the bishop on e7 is the only guard of both knights, and taking with the rook first is wrong', () => {
    const stage = lesson('T15').stages[0];
    const run = startStage(stage);
    // Each knight, if it were a White piece, could be taken back only by the bishop on e7.
    for (const sq of ['d6', 'f6']) {
      const lost = { ...run.state, turn: 'black' as const, pieces: new Map(run.state.pieces) };
      lost.pieces.set(sq as Square, { ...run.state.pieces.get(sq as Square)!, color: 'white' });
      expect(sideMoves(lost).filter(text => text.slice(2) === sq), sq).toEqual([`e7${sq}`]);
    }
    expect(play(stage, run, 'f1f6').kind).toBe('wrong');
  });

  it('T15 puzzle: the knight guards d8, so the rook check is not mate until the knight takes back', () => {
    const run = startStage(lesson('T15').stages[1]);
    expect(mates(run.state)).toEqual([]);
    const taken = playAction(run.state, parseAction(run.state, 'f4e5')!)!;
    const back = playAction(taken, parseAction(taken, 'c6e5')!)!;
    expect(mates(back)).toEqual(['d1d8']);
  });

  it('T16: taking at once loses the rook; after the knight check the rook on d8 no longer guards d4', () => {
    for (const [index, cut, target, rook] of [[0, 'c4d6', 'd4', 'd1d4'], [1, 'c3d5', 'f5', 'f1f5']] as const) {
      const stage = lesson('T16').stages[index];
      const run = startStage(stage);
      const grab = playAction(run.state, parseAction(run.state, rook)!)!;
      expect(sideMoves(grab).some(text => text.slice(2) === target), `${rook} is taken back`).toBe(true);
      expect(play(stage, run, rook).kind, rook).toBe('wrong');
      const check = playAction(run.state, parseAction(run.state, cut)!)!;
      expect(chessEngine.isInCheck(check, 'black'), cut).toBe(true);
      for (const reply of sideMoves(check)) {
        const next = playAction(check, parseAction(check, reply)!)!;
        if (reply.slice(2) === cut.slice(2)) {
          // The guard took the knight: the pawn takes the guard.
          expect(next.pieces.get(cut.slice(2) as Square)?.type, reply).toBe('rook');
          expect(sideMoves(next).filter(text => text.slice(2) === cut.slice(2) && next.pieces.get(text.slice(0, 2) as Square)?.type === 'pawn'), reply).toHaveLength(1);
          continue;
        }
        // Any other answer: the rook takes, and no Black rook can take back.
        const taken = playAction(next, parseAction(next, rook)!)!;
        expect(sideMoves(taken).some(text => text.slice(2) === target && taken.pieces.get(text.slice(0, 2) as Square)?.type === 'rook'), `${cut} ${reply} ${rook}`).toBe(false);
      }
    }
  });

  it('T16 puzzle: blocking on b5 is not check, so Chick saves the knight; it gets its own line', () => {
    const stage = lesson('T16').stages[1];
    const run = startStage(stage);
    const block = playAction(run.state, parseAction(run.state, 'c3b5')!)!;
    expect(chessEngine.isInCheck(block, 'black')).toBe(false);
    expect(sideMoves(block).some(text => text.startsWith('f5'))).toBe(true);
    const verdict = play(stage, run, 'c3b5');
    expect(verdict.kind === 'wrong' && verdict.line).toMatch(/not check/);
  });

  it('T17: taking the Queen with the rook only trades Queens, so it gets its own line', () => {
    const stage = lesson('T17').stages[0];
    const run = startStage(stage);
    const grab = playAction(run.state, parseAction(run.state, 'd1d7')!)!;
    expect(sideMoves(grab)).toContain('d8b8');
    const verdict = play(stage, run, 'd1d7');
    expect(verdict.kind === 'wrong' && verdict.line).toMatch(/trades Queens/);
  });

  it('every wrong-move line names a legal move', () => {
    for (const lesson of tactics) {
      for (const stage of lesson.stages) {
        const moves = sideMoves(startStage(stage).state);
        for (const move of Object.keys(stage.wrong ?? {})) expect(moves, `${lesson.id}: ${move}`).toContain(move);
      }
    }
  });

  it('T17: after the Queen takes with check, every answer loses to mate in one', () => {
    for (const [index, first, rook] of [[0, 'b8d8', 'd1d8'], [1, 'c6a8', 'a1a8']] as const) {
      const run = startStage(lesson('T17').stages[index]);
      expect(mates(run.state), 'no mate in one at the start').toEqual([]);
      const check = playAction(run.state, parseAction(run.state, first)!)!;
      const answers = sideMoves(check);
      expect(answers.length, first).toBeGreaterThan(0);
      for (const reply of answers) {
        const next = playAction(check, parseAction(check, reply)!)!;
        expect(mates(next).length, `${first} ${reply}`).toBeGreaterThan(0);
      }
      // The usual answer, taking back, is met by the rook that looked through the Queen.
      const back = playAction(check, parseAction(check, `${index === 0 ? 'd7d8' : 'a5a8'}`)!)!;
      expect(mates(back)).toContain(rook);
    }
  });

  it('T18: the pawn is safe at the start, but after a waiting move every Chick move gives it up', () => {
    for (const [index, wait, king, pawn] of [[0, 'h2h3', 'e5', 'd5'], [1, 'a2a3', 'd5', 'e5']] as const) {
      const run = startStage(lesson('T18').stages[index]);
      expect(sideMoves(run.state), 'the King cannot take yet').not.toContain(`${king}${pawn}`);
      const waited = playAction(run.state, parseAction(run.state, wait)!)!;
      for (const reply of sideMoves(waited)) {
        const next = playAction(waited, parseAction(waited, reply)!)!;
        // The pawn falls: on its square, or one step on if it was pushed.
        const pushed = reply.startsWith(pawn);
        const square = pushed ? reply.slice(2) : pawn;
        expect(sideMoves(next), `${wait} ${reply}`).toContain(`${king}${square}`);
      }
    }
  });

  it('T19: each check leaves Chick one move, and the checks end in a draw by repetition', () => {
    for (const stage of lesson('T19').stages) {
      let run = startStage(stage);
      stage.solution.forEach((text, i) => {
        const check = playAction(run.state, parseAction(run.state, text)!)!;
        expect(chessEngine.isInCheck(check, 'black'), text).toBe(true);
        expect(sideMoves(check), text).toEqual([stage.replies![i]]);
        const verdict = play(stage, run, text);
        if (verdict.kind !== 'ok') throw new Error(`${text} was not taken`);
        run = verdict.run;
      });
      expect(run.state.status).toBe('draw');
      expect(run.state.drawReason).toBe('threefold');
      // Chick really is ahead: a rook up.
      expect(material(startStage(stage).state)).toBeLessThanOrEqual(-5);
    }
  });

  it('T14: only the smothered knight move mates in the puzzle, and the Queen grab does not', () => {
    expect(mates(startStage(lesson('T14').stages[0]).state)).toEqual(['e5f7']);
    const puzzle = startStage(lesson('T14').stages[2]);
    expect(mates(puzzle.state)).toEqual(['d5c7']);
    const queen = startStage(lesson('T14').stages[1]);
    const sac = playAction(queen.state, parseAction(queen.state, 'd5g8')!)!;
    expect(sideMoves(sac)).toEqual(['e8g8']);
  });
});
