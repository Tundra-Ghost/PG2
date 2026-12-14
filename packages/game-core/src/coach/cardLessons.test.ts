import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { chessEngine } from '../engine/ChessEngine';
import { modifierRegistry } from '../modifiers/registry';
import { ALL_MODIFIERS } from '../modifiers/data';
import { latestRulesVersion } from '../engine/rulesVersions';
import { CARD_LESSON_IDS, CARD_LESSON_SPECS, cardLesson } from './cardLessons';
import { buildStageState, judgeAction, parseAction, startStage, unseenEnemies, type LessonStage, type StageRun } from './lesson';
import { emptyCoach, markLesson, normalizeCoach } from './save';

/**
 * Built cards still waiting for their lesson. Lessons come in batches; this
 * list only ever shrinks, and is empty when every built card has one.
 */
const WAITING = [
  // Held: tied to an unannounced feature. Do not add a lesson until the owner says so.
  'MOD-B021',
];

const built = ALL_MODIFIERS.filter(card => modifierRegistry.get(card.id));
const stages = CARD_LESSON_SPECS.flatMap(spec => spec.stages.map((stage, i) => ({ name: `${spec.card} stage ${i + 1}`, card: spec.card, stage })));

function solve(stage: LessonStage): StageRun {
  let run = startStage(stage);
  stage.solution.forEach((text, i) => {
    const action = parseAction(run.state, text);
    expect(action, text).not.toBeNull();
    const verdict = judgeAction(stage, run, action!);
    expect(verdict.kind, `${text} should be taken`).toBe('ok');
    if (verdict.kind !== 'ok') return;
    expect(verdict.done, `done only after the last move (${text})`).toBe(i === stage.solution.length - 1);
    run = verdict.run;
  });
  return run;
}

describe('card lessons (the Modifiers section)', () => {
  it('every built card has a lesson spec, or is still waiting for its batch', () => {
    for (const card of built) expect(CARD_LESSON_IDS.includes(card.id) || WAITING.includes(card.id), card.id).toBe(true);
    // A card with a lesson leaves the waiting list.
    for (const id of WAITING) expect(CARD_LESSON_IDS.includes(id), `${id} has a lesson: take it off WAITING`).toBe(false);
    for (const id of WAITING) expect(modifierRegistry.get(id), id).toBeDefined();
  });

  it("every lesson was written for its card's current rules version", () => {
    // A card with a new rules version needs its lesson read again: then raise `rules` in card-lessons.json.
    for (const spec of CARD_LESSON_SPECS) {
      expect(spec.rules ?? 1, `${spec.card}: check the lesson against rules version ${latestRulesVersion(spec.card)}, then set "rules"`).toBe(latestRulesVersion(spec.card));
    }
  });

  it('one lesson per card, each for a built card, titled with its name', () => {
    expect(new Set(CARD_LESSON_IDS).size).toBe(CARD_LESSON_IDS.length);
    for (const id of CARD_LESSON_IDS) {
      expect(modifierRegistry.get(id), id).toBeDefined();
      expect(cardLesson(id)?.title).toBe(ALL_MODIFIERS.find(card => card.id === id)?.name);
    }
    expect(cardLesson('MOD-NOPE')).toBeUndefined();
  });

  it('every stage has its card on and only built cards', () => {
    for (const { name, card, stage } of stages) {
      expect(stage.cards?.some(item => item.id === card), name).toBe(true);
      for (const item of stage.cards ?? []) expect(modifierRegistry.get(item.id), `${name}: ${item.id}`).toBeDefined();
    }
  });

  it('every position is legal: both kings, the player to move and not in check, Chick not in check', () => {
    for (const { name, stage } of stages) {
      const { state } = startStage(stage);
      const kings = [...state.pieces.values()].filter(piece => piece.type === 'king');
      expect(kings.filter(king => king.color === 'white').length, name).toBe(1);
      expect(kings.filter(king => king.color === 'black').length, name).toBe(1);
      expect(state.turn, name).toBe('white');
      for (const piece of state.pieces.values()) {
        if (piece.type === 'pawn') expect(['1', '8'].includes(piece.square[1]), `${name}: pawn on ${piece.square}`).toBe(false);
      }
      expect(state.status, name).toBe('active');
      if (!stage.goals.some(goal => goal.type === 'escape-check')) expect(chessEngine.isInCheck(state, 'white'), name).toBe(false);
      expect(chessEngine.isInCheck(state, 'black'), name).toBe(false);
      expect(state.pieces.get(stage.hint)?.color, `${name}: hint ${stage.hint}`).toBe('white');
    }
  });

  it('every expected action is accepted by the engine and meets the goal', () => {
    for (const { name, stage } of stages) {
      expect(stage.solution.length, name).toBeGreaterThan(0);
      solve(stage);
    }
  });

  it('a lesson about finding a hidden piece starts with one hidden', () => {
    for (const { name, stage } of stages) {
      if (!stage.goals.some(goal => goal.type === 'reveal' || goal.type === 'bump')) continue;
      expect(unseenEnemies(startStage(stage).state).size, name).toBeGreaterThan(0);
    }
  });

  it('a card ability lesson is solved by using that ability', () => {
    for (const { name, card, stage } of stages) {
      if (!stage.goals.some(goal => goal.type === 'use-ability')) continue;
      expect(stage.solution.some(text => text.startsWith(`!${card}:`)), name).toBe(true);
    }
  });

  it('a strict lesson turns down another legal move', () => {
    for (const { name, stage } of stages) {
      if (!stage.strict) continue;
      const run = startStage(stage);
      const other = [...run.state.pieces.values()]
        .filter(piece => piece.color === 'white')
        .flatMap(piece => [...chessEngine.getLegalMoves(run.state, piece.square)].map(to => `${piece.square}${to}`))
        .filter(text => text !== stage.solution[0])
        .find(text => {
          const action = parseAction(run.state, text);
          return action?.t === 'move' && chessEngine.validateMove(run.state, action.move).valid;
        });
      if (!other) continue;
      expect(judgeAction(stage, run, parseAction(run.state, other)!).kind, `${name}: ${other}`).toBe('wrong');
    }
  });

  it('keeps lines short and plain', () => {
    for (const { name, stage } of stages) {
      expect(stage.lines.length, name).toBeLessThanOrEqual(3);
      for (const line of [...stage.lines, stage.praise ?? '', stage.wrongLine ?? '']) expect(line.length, `${name}: ${line}`).toBeLessThanOrEqual(130);
      expect(stage.goalText.length, name).toBeLessThanOrEqual(64);
    }
    const text = JSON.stringify(CARD_LESSON_SPECS);
    expect(text).not.toMatch(/—/);
    // "Pick" reads right on phones and desktops alike.
    expect(text).not.toMatch(/\{tap\}|\bclick/i);
    expect(text).not.toMatch(/github|pull request|\bPR\b|#\d/i);
    expect(text).not.toMatch(/\bstreak|\bnuke|\bshop\b/i);
    // Unannounced features never appear in player text.
    expect(text).not.toMatch(/nuke|tactical|kill streak|capture streak/i);
  });

  it('a finished card lesson is kept in the save', () => {
    const save = markLesson(emptyCoach(), CARD_LESSON_IDS[0], 'done');
    expect(normalizeCoach(JSON.parse(JSON.stringify(save))).lessons[CARD_LESSON_IDS[0]]?.state).toBe('done');
  });

  it('Ctrl+Z takes the undone moves off the run, so Chick replies stay in step', () => {
    const spec = CARD_LESSON_SPECS.find(item => item.card === 'MOD-C015')!.stages[0];
    let run = startStage(spec);
    for (const text of ['a1a5', 'undo']) {
      const verdict = judgeAction(spec, run, parseAction(run.state, text)!);
      expect(verdict.kind, text).toBe('ok');
      if (verdict.kind === 'ok') run = verdict.run;
    }
    expect(run.played).toEqual(['undo']);
    expect(run.replies).toBe(0);
    expect(run.state.pieces.get('a1')?.type).toBe('rook');
  });

  it('a preset that names an empty square, or changes a piece square, is refused', () => {
    const stage = { fen: '7k/8/8/8/8/8/8/R6K w - -', lines: [], goalText: '', goals: [], solution: [], hint: 'a1' as const };
    expect(() => buildStageState({ ...stage, cards: [{ id: 'MOD-D005', owner: 'black' }], cardState: { 'MOD-D005': { state: { black: { pieceId: '@d5', shownAs: 'pawn' } } } } })).toThrow(/d5/);
    expect(() => buildStageState({ ...stage, cards: [{ id: 'MOD-B006', owner: 'black' }], cardState: { 'MOD-B006': { pieces: { a1: { square: 'b1' } } } } })).toThrow();
  });

  it('Shell Game starts with every cup down, and attacking one lifts it', () => {
    const spec = CARD_LESSON_SPECS.find(item => item.card === 'MOD-D014')!.stages[0];
    const run = startStage(spec);
    expect((run.state.modifierState['MOD-D014'] as { black: unknown[] }).black).toHaveLength(3);
    const verdict = judgeAction(spec, run, parseAction(run.state, 'a1a6')!);
    expect(verdict.kind).toBe('ok');
    if (verdict.kind !== 'ok') return;
    expect((verdict.run.state.modifierState['MOD-D014'] as { black: { square: string }[] }).black.map(cup => cup.square)).toEqual(['d6', 'f6']);
  });

  it('Spoiler Alert can be finished the way the board sends moves: each move may carry a mark', () => {
    const spec = CARD_LESSON_SPECS.find(item => item.card === 'MOD-D019')!.stages[0];
    let run = startStage(spec);
    for (const text of ['e2e4>g1', 'g1f3>e4']) {
      const verdict = judgeAction(spec, run, parseAction(run.state, text)!);
      expect(verdict.kind, text).toBe('ok');
      if (verdict.kind === 'ok') run = verdict.run;
    }
    expect(run.state.pieces.get('f3')?.type).toBe('knight');
  });

  it('history played before a lesson does not count toward its goals, and does not mix with round', () => {
    const base = { fen: '4k3/p7/8/8/8/8/P7/4K3 w - -', lines: [], goalText: '', hint: 'a2' as const };
    const stage = { ...base, before: ['a2a3', 'a7a6'], goals: [{ type: 'collect' as const, squares: ['a3' as const], piece: 'pawn' as const }], solution: ['e1d1'] };
    const run = startStage(stage);
    const verdict = judgeAction(stage, run, parseAction(run.state, 'e1d1')!);
    expect(verdict.kind === 'ok' && verdict.done).toBe(false);
    expect(() => buildStageState({ ...stage, round: 5 })).toThrow(/round/);
  });

  it('Crystal Ball with lava marks where the lava lands next (and nowhere new besides)', async () => {
    const { getForecast } = await import('../modifiers/definitions/crystal-ball');
    const stage = CARD_LESSON_SPECS.find(item => item.card === 'MOD-D017')!.stages[1];
    const marks = [...getForecast(startStage(stage).state, 'white').keys()];
    for (const square of ['b4', 'd7', 'f3', 'g6']) expect(marks).toContain(square);
    // Any other mark is a burn on lava already there, never an empty square.
    for (const square of marks.filter(sq => !['b4', 'd7', 'f3', 'g6'].includes(sq))) expect(['c3', 'd2', 'g5', 'h3']).toContain(square);
  });
});
