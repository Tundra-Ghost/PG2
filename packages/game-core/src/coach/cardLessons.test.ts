import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { chessEngine } from '../engine/ChessEngine';
import { modifierRegistry } from '../modifiers/registry';
import { ALL_MODIFIERS } from '../modifiers/data';
import { CARD_LESSON_IDS, CARD_LESSON_SPECS, cardLesson } from './cardLessons';
import { judgeAction, parseAction, startStage, unseenEnemies, type LessonStage, type StageRun } from './lesson';
import { emptyCoach, markLesson, normalizeCoach } from './save';

/**
 * Built cards still waiting for their lesson. Lessons come in batches; this
 * list only ever shrinks, and is empty when every built card has one.
 */
const WAITING = [
  'MOD-A001', 'MOD-A003', 'MOD-A004', 'MOD-A005', 'MOD-A006', 'MOD-A007', 'MOD-A009', 'MOD-A015', 'MOD-A016', 'MOD-A018',
  'MOD-A019', 'MOD-B001', 'MOD-B005', 'MOD-B006', 'MOD-B008', 'MOD-B009', 'MOD-B010', 'MOD-B012', 'MOD-B015', 'MOD-B020',
  'MOD-B021', 'MOD-C015', 'MOD-D002', 'MOD-D003', 'MOD-D004', 'MOD-D005', 'MOD-D006', 'MOD-D007', 'MOD-D008', 'MOD-D011',
  'MOD-D012', 'MOD-D013', 'MOD-D014', 'MOD-D015', 'MOD-D016', 'MOD-D017', 'MOD-D018', 'MOD-D019', 'MOD-D020', 'MOD-E016',
  'MOD-E021',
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
  });

  it('a finished card lesson is kept in the save', () => {
    const save = markLesson(emptyCoach(), CARD_LESSON_IDS[0], 'done');
    expect(normalizeCoach(JSON.parse(JSON.stringify(save))).lessons[CARD_LESSON_IDS[0]]?.state).toBe('done');
  });
});
