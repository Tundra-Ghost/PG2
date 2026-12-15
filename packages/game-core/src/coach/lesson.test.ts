import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { chessEngine } from '../engine/ChessEngine';
import { modifierRegistry } from '../modifiers/registry';
import { ALL_MODIFIERS } from '../modifiers/data';
import { getMineClues } from '../modifiers/definitions/minesweeper';
import {
  COACH_LESSONS,
  goalMarks,
  actionText,
  coachText,
  getLesson,
  judgeAction,
  linePoints,
  parseAction,
  showMe,
  startStage,
  taskLine,
  tickRead,
  type BoardLesson,
  type LessonStage,
  type StageRun,
  walkingState,
} from './lesson';
import { LESSON_SUMMARIES } from './save';

const boardLessons = COACH_LESSONS.filter((lesson): lesson is BoardLesson => lesson.kind === 'board');
const stages = boardLessons.flatMap(lesson => lesson.stages.map((stage, i) => ({ name: `${lesson.id} stage ${i + 1}`, stage })));

function play(stage: LessonStage, run: StageRun, text: string) {
  const action = parseAction(run.state, text);
  expect(action, text).not.toBeNull();
  return judgeAction(stage, run, action!);
}

/** Plays the solution and returns the run after its last move. */
function solve(stage: LessonStage): StageRun {
  let run = startStage(stage);
  stage.solution.forEach((text, i) => {
    const verdict = play(stage, run, text);
    expect(verdict.kind, `${text} should be taken`).toBe('ok');
    if (verdict.kind !== 'ok') return;
    expect(verdict.done, `done only after the last move (${text})`).toBe(i === stage.solution.length - 1);
    run = verdict.run;
  });
  return run;
}

describe('coach lessons file', () => {
  it('has unique ids, both tracks, in order', () => {
    const ids = COACH_LESSONS.map(lesson => lesson.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter(id => id.startsWith('M'))).toEqual(['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10']);
    expect(LESSON_SUMMARIES.map(lesson => lesson.id)).toEqual(ids);
  });

  it('uses only built cards', () => {
    const used = new Set<string>();
    for (const lesson of COACH_LESSONS) {
      if (lesson.kind === 'draft') lesson.cards.forEach(id => used.add(id));
      if (lesson.kind === 'board') lesson.stages.forEach(stage => stage.cards?.forEach(card => used.add(card.id)));
    }
    for (const id of used) expect(modifierRegistry.get(id), id).toBeDefined();
  });

  it('keeps coach lines short: one idea, at most about two phone lines', () => {
    for (const { name, stage } of stages) {
      expect(stage.lines.length, name).toBeLessThanOrEqual(3);
      for (const line of stage.lines) expect(line.length, `${name}: ${line}`).toBeLessThanOrEqual(130);
      expect(stage.goalText.length, name).toBeLessThanOrEqual(64);
    }
  });

  it('has no em dashes in player text', () => {
    expect(JSON.stringify(COACH_LESSONS)).not.toMatch(/—/);
  });

  it('M5 shows numbers before the first move, so it is not a blind guess (#566)', () => {
    const lesson = getLesson('M5') as BoardLesson;
    const run = startStage(lesson.stages[0]);
    const clues = getMineClues(run.state, 'white').map(c => `${c.square}:${c.count}`).sort();
    expect(clues).toEqual(['a1:0', 'a4:1', 'd1:0']);
  });

  it('never points at a Shoo Gerald button, which does not exist (#564)', () => {
    expect(JSON.stringify(COACH_LESSONS)).not.toMatch(/Shoo Gerald button|Shoo Gerald\.|button is under the board/);
  });

  it('M2 can be solved within its budget', () => {
    const lesson = getLesson('M2');
    expect(lesson?.kind).toBe('draft');
    if (lesson?.kind !== 'draft') return;
    const costs = lesson.cards.map(id => ALL_MODIFIERS.find(card => card.id === id)!.cost).sort((a, b) => a - b);
    expect(costs[0] + costs[1]).toBeLessThanOrEqual(lesson.budget);
    // And at least one pair does not fit, so the budget means something.
    expect(costs[costs.length - 1] + costs[costs.length - 2]).toBeGreaterThan(lesson.budget);
  });
});

describe.each(stages)('$name', ({ stage }) => {
  it('starts as a live game with the player to move', () => {
    const run = startStage(stage);
    expect(run.state.status).toBe('active');
    expect(run.state.turn).toBe('white');
    // Chick is never in check at the start: the lesson begins calm.
    expect(chessEngine.isInCheck(run.state, 'black')).toBe(false);
  });

  it('the solution reaches the goal, the same way every time', () => {
    if (stage.goals.some(goal => goal.type === 'read')) return;
    const first = solve(stage);
    const second = solve(stage);
    expect(second.state.moveHistory.map(r => r.notation)).toEqual(first.state.moveHistory.map(r => r.notation));
  });

  it('a wrong move is taken back exactly, with a line', () => {
    const run = startStage(stage);
    const right = stage.solution[0];
    const other = (['wrong' in stage && stage.wrong ? Object.keys(stage.wrong)[0] : undefined] as (string | undefined)[])
      .concat(allLegal(run).filter(text => text !== right))
      .find(text => {
        if (!text) return false;
        const verdict = judgeAction(stage, run, parseAction(run.state, text)!);
        return verdict.kind === 'wrong';
      });
    if (!other) return; // Every move is fine at the start (free stages); checked by the cases below.
    const verdict = play(stage, run, other);
    expect(verdict.kind).toBe('wrong');
    if (verdict.kind !== 'wrong') return;
    expect(verdict.line.length).toBeGreaterThan(5);
    // The same board, random state and card state as before.
    expect(verdict.run.state).toBe(run.state);
    expect(verdict.run.wrongTries).toBe(1);
  });

  it('Show me plays the next solution move', () => {
    if (stage.solution.length === 0) return;
    const run = startStage(stage);
    const shown = showMe(stage, run);
    expect(shown).not.toBeNull();
    expect(actionText(shown!.action)).toBe(stage.solution[0]);
  });
});

function allLegal(run: StageRun): string[] {
  const out: string[] = [];
  for (const piece of run.state.pieces.values()) {
    if (piece.color !== 'white') continue;
    for (const to of chessEngine.getLegalMoves(run.state, piece.square)) out.push(`${piece.square}${to}`);
  }
  return out.sort();
}

describe('lesson rules', () => {
  const lesson = (id: string) => getLesson(id) as BoardLesson;

  it('M1: a plain bishop move is refused, the bread is taken, and Chick cannot take the bishop', () => {
    const stage = lesson('M1').stages[0];
    const run = startStage(stage);
    const wrong = play(stage, run, 'd3c4');
    expect(wrong.kind).toBe('wrong');
    const right = play(stage, run, '!MOD-C013:e3d3');
    expect(right.kind === 'ok' && right.done).toBe(true);
    if (right.kind !== 'ok') return;
    // The scripted capture was refused by the card, so Chick used the fallback.
    expect(right.run.state.pieces.get('d3')?.type).toBe('bishop');
  });

  it('M4: a move onto lava is a wrong move and the knight is back', () => {
    const stage = lesson('M4').stages[0];
    const run = startStage(stage);
    const verdict = play(stage, run, 'b1c3');
    expect(verdict.kind).toBe('wrong');
    if (verdict.kind === 'wrong') expect(verdict.run.state.pieces.get('b1')?.type).toBe('knight');
  });

  it('M5: stopping on a mine is a wrong move', () => {
    const stage = lesson('M5').stages[0];
    const run = startStage(stage);
    expect(play(stage, run, 'a1a5').kind).toBe('wrong');
  });

  it('M8: leaving the bishop on the marked square loses it, so it is a wrong move', () => {
    const stage = lesson('M8').stages[0];
    const run = startStage(stage);
    expect(play(stage, run, 'h1g1').kind).toBe('wrong');
  });

  it('M7: only a bump passes; a capture by luck or a King step is a wrong move', () => {
    const stage = lesson('M7').stages[0];
    const run = startStage(stage);
    expect(play(stage, run, 'd1d5').kind).toBe('wrong');
    expect(play(stage, run, 'a1a2').kind).toBe('wrong');
    const bump = play(stage, run, 'd1d7');
    expect(bump.kind === 'ok' && bump.done).toBe(true);
  });

  it('M7: a move that does not bump plays on, then too many moves start over', () => {
    const stage = lesson('M7').stages[0];
    let run = startStage(stage);
    for (let i = 0; i < 2; i++) {
      const verdict = play(stage, run, i === 0 ? 'a1b1' : 'b1a1');
      expect(verdict.kind).toBe('ok');
      if (verdict.kind === 'ok') run = verdict.run;
    }
    const last = play(stage, run, 'd1e1');
    expect(last.kind).toBe('wrong');
    if (last.kind === 'wrong') {
      expect(last.reset).toBe(true);
      expect(last.run.state).toBe(last.run.start);
    }
  });

  it('M9: the read tasks tick in any order', () => {
    const stage = lesson('M9').stages[0];
    let run = startStage(stage);
    for (const task of ['feed', 'square'] as const) {
      const ticked = tickRead(stage, run, task);
      expect(ticked.done).toBe(false);
      run = ticked.run;
    }
    expect(tickRead(stage, run, 'panel').done).toBe(true);
  });

  it('Show me after a wrong turn starts from the start', () => {
    const stage = lesson('M4').stages[0];
    let run = startStage(stage);
    const verdict = play(stage, run, 'b1d2');
    if (verdict.kind === 'ok') run = verdict.run;
    const off = play(stage, run, 'd2f1');
    if (off.kind === 'ok') run = off.run;
    const shown = showMe(stage, run)!;
    expect(shown.before.state).toBe(run.start);
    expect(actionText(shown.action)).toBe('b1d2');
  });

  it('marks breadcrumbs until they are collected, and the star until it is reached', () => {
    const stage = lesson('B2').stages[0];
    let run = startStage(stage);
    expect(goalMarks(stage, run).map(m => m.square)).toEqual(['a5', 'e5', 'e8']);
    const verdict = play(stage, run, 'a1a5');
    if (verdict.kind === 'ok') run = verdict.run;
    expect(goalMarks(stage, run).map(m => m.square)).toEqual(['e5', 'e8']);
    const bishop = lesson('B2').stages[1];
    expect(goalMarks(bishop, startStage(bishop)).map(m => m.square)).toEqual(['e3', 'b6', 'd8']);
    const knight = lesson('B4').stages[0];
    expect(goalMarks(knight, startStage(knight))).toEqual([{ square: 'f7', kind: 'star' }]);
  });

  it('B7: each way out is checked, and the other ways get their own line', () => {
    const block = lesson('B7').stages[1];
    const run = startStage(block);
    const moved = play(block, run, 'e1d1');
    expect(moved.kind === 'wrong' && moved.line).toBe('Moving works. This time, block.');
    const blocked = play(block, run, 'g1e2');
    expect(blocked.kind === 'ok' && blocked.done).toBe(true);
  });

  it('B8: a stalemate is a wrong move that starts over', () => {
    const stage = lesson('B8').stages[0];
    const run = startStage(stage);
    // Qd5 covers g8 and the King covers g7 and h7: Chick has no move and is not in check.
    const stalemate = play(stage, run, 'd1d5');
    expect(stalemate.kind).toBe('wrong');
    if (stalemate.kind === 'wrong') {
      expect(stalemate.reset).toBe(true);
      expect(stalemate.line).toMatch(/Stalemate/);
    }
  });

  it('B9: en passant only right after the jump', () => {
    const stage = lesson('B9').stages[1];
    let run = startStage(stage);
    const wait = play(stage, run, 'h2h3');
    expect(wait.kind).toBe('ok');
    if (wait.kind === 'ok') run = wait.run;
    expect(run.state.flags.enPassantSquare).toBe('d6');
    const ep = play(stage, run, 'e5d6');
    expect(ep.kind === 'ok' && ep.done).toBe(true);
  });

  it('coach text reads right on phones and with a mouse', () => {
    expect(coachText('{Tap} the pawn, then {hold} a square.', true)).toBe('Tap the pawn, then hold your finger on a square.');
    expect(coachText('{Tap} the pawn, then {hold} a square.', false)).toBe('Click the pawn, then hover over a square.');
  });
});

describe('coach pointing (owner note 7)', () => {
  it('points lists one entry per line, all real squares', () => {
    for (const { name, stage } of stages) {
      if (!stage.points) continue;
      expect(stage.points.length, name).toBe(stage.lines.length);
      for (const squares of stage.points) for (const square of squares) expect(square, name).toMatch(/^[a-h][1-8]$/);
    }
  });

  it('a line about a piece points at it, and squares named in the text light up', () => {
    const b1 = (getLesson('B1') as BoardLesson).stages[0];
    expect(linePoints(b1, 1, startStage(b1))).toEqual(['e1']);
    const m8 = (getLesson('M8') as BoardLesson).stages[0];
    expect(linePoints(m8, 2, startStage(m8))).toEqual(['d4']);
  });

  it('a line that mentions the breadcrumbs points at the ones still to collect', () => {
    const b2 = (getLesson('B2') as BoardLesson).stages[0];
    expect(linePoints(b2, 1, startStage(b2)).sort()).toEqual(['a5', 'e5', 'e8']);
  });

  it('every pointed piece square holds a piece on the lesson board', () => {
    for (const { name, stage } of stages) {
      const run = startStage(stage);
      stage.points?.forEach((squares, line) => {
        const text = stage.lines[line];
        // Pointed squares that are not named in the text are pieces the line talks about.
        for (const square of squares) if (!text.includes(square) && !/number|showing/.test(text)) expect(run.state.pieces.has(square), `${name} line ${line + 1}: ${square}`).toBe(true);
      });
    }
  });
});

describe('B1 The board and the King (first-time audit)', () => {
  it('has only the two Kings, and nothing but your King moves while you walk', () => {
    const stage = (getLesson('B1') as BoardLesson).stages[0];
    const run = startStage(stage);
    expect([...run.state.pieces.values()].map(p => p.type).sort()).toEqual(['king', 'king']);
    const first = play(stage, run, 'e1e2');
    expect(first.kind).not.toBe('wrong');
    const after = (first as { run: typeof run }).run.state;
    expect(after.pieces.get('e8')?.type).toBe('king');
    expect(after.turn).toBe('white');
    const second = play(stage, (first as { run: typeof run }).run, 'e2e3');
    expect(second).toMatchObject({ kind: 'ok', done: true });
  });
});

describe('B1 wrong-path reset (first-time audit)', () => {
  it('a long walk resets to the start, still with two Kings and an active game', () => {
    const stage = (getLesson('B1') as BoardLesson).stages[0];
    let run = startStage(stage);
    let verdict = play(stage, run, 'e1d1');
    for (const text of ['d1d2', 'd2c3']) {
      if (verdict.kind === 'wrong') break;
      run = (verdict as { run: StageRun }).run;
      verdict = play(stage, run, text);
    }
    expect(verdict.kind).toBe('wrong');
    const back = (verdict as { run: StageRun }).run.state;
    expect(back.status).toBe('active');
    expect(back.pieces.get('e1')?.type).toBe('king');
    expect(back.pieces.get('e8')?.type).toBe('king');
  });

  it('the board shows a step without the Kings-only draw', () => {
    const stage = (getLesson('B1') as BoardLesson).stages[0];
    const run = startStage(stage);
    const action = parseAction(run.state, 'e1e2')!;
    const step = walkingState(stage, chessEngine.applyMove(run.state, { from: 'e1', to: 'e2', playerColor: 'white' }));
    expect(action).not.toBeNull();
    expect(step.status).toBe('active');
  });
});

describe('the task line after Start (first-time audit)', () => {
  it('B1 says the task in words for the hand; other stages keep their last talk line', () => {
    const b1 = (getLesson('B1') as BoardLesson).stages[0];
    expect(coachText(taskLine(b1), true)).toBe('Tap your King, then a square next to him.');
    expect(coachText(taskLine(b1), false)).toBe('Click your King, then a square next to him.');
    for (const { name, stage } of stages) if (!stage.task) expect(taskLine(stage), name).toBe(stage.lines[stage.lines.length - 1]);
    const m5 = (getLesson('M5') as BoardLesson).stages[0];
    expect(taskLine(m5)).toMatch(/\{Hold\}/);
  });
});
