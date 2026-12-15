import { describe, expect, it } from 'vitest';
import {
  chessEngine,
  judgeAction,
  MODIFIER_IDS,
  parseAction,
  startStage,
  type LessonStage,
  type StageRun,
} from '@pigeon-chess/game-core';
import { DEV_SCENARIOS, devScenarioFromUrl } from './devScenarios';
import { EDGE_B_SCENARIOS } from './devScenariosEdgeB';

function solve(stage: LessonStage): StageRun {
  let run = startStage(stage);
  stage.solution.forEach(text => {
    const action = parseAction(run.state, text);
    expect(action, text).not.toBeNull();
    const verdict = judgeAction(stage, run, action!);
    expect(verdict.kind, text).toBe('ok');
    if (verdict.kind === 'ok') run = verdict.run;
  });
  return run;
}

const messages = (run: StageRun, card: string) =>
  run.state.eventHistory.filter(event => event.modifierId === card).map(event => event.message ?? '');

describe('dev scenarios, rule edge cases part B', () => {
  it('opens from the address', () => {
    for (const id of Object.keys(EDGE_B_SCENARIOS)) expect(devScenarioFromUrl(`?devScenario=${id}`)?.id).toBe(`dev:${id}`);
    expect(Object.keys(EDGE_B_SCENARIOS).every(id => id in DEV_SCENARIOS)).toBe(true);
  });

  it('every stage starts legal: neither King in check (#1244)', () => {
    for (const [id, lesson] of Object.entries(EDGE_B_SCENARIOS)) {
      for (const [index, stage] of lesson.stages.entries()) {
        const start = startStage(stage).state;
        expect(chessEngine.isInCheck(start, 'black'), `${id} stage ${index + 1}`).toBe(false);
        expect(chessEngine.isInCheck(start, 'white'), `${id} stage ${index + 1}`).toBe(false);
      }
    }
  });

  it('traitor-check-twice: the first hesitation restarts the search, the second ends the curse', () => {
    const [first, second] = EDGE_B_SCENARIOS['traitor-check-twice'].stages;
    const one = solve(first!);
    expect(one.state.pieces.get('f3')).toMatchObject({ type: 'knight', color: 'white' });
    expect(messages(one, MODIFIER_IDS.traitor).some(m => /hesitates and stays loyal\. The search for a traitor starts again/.test(m))).toBe(true);
    // What the second hesitation depends on.
    expect((one.state.modifierState[MODIFIER_IDS.traitor] as { white?: object }).white).toMatchObject({ phase: 'waiting', hesitated: true });
    const two = solve(second!);
    expect(two.state.pieces.get('f3')).toMatchObject({ type: 'knight', color: 'white' });
    expect(messages(two, MODIFIER_IDS.traitor).some(m => /hesitates again and stays loyal\. The curse ends/.test(m))).toBe(true);
    expect((two.state.modifierState[MODIFIER_IDS.traitor] as { white?: { phase?: string } }).white?.phase).toBe('done');
  });

  it('objector-king: the King steps beside the pacifist pawn', () => {
    const stage = EDGE_B_SCENARIOS['objector-king'].stages[0]!;
    expect(startStage(stage).state.pieces.get('d3')?.isPacifist).toBe(true);
    const run = solve(stage);
    expect(run.state.pieces.get('e2')).toMatchObject({ type: 'king', color: 'white' });
  });

  it('vent-crop-circle: the jump into the circle jams, so the rook and the knight both stay', () => {
    const stage = EDGE_B_SCENARIOS['vent-crop-circle'].stages[0]!;
    const start = startStage(stage).state;
    // A legal start: neither King in check (#1244).
    expect(chessEngine.isInCheck(start, 'black')).toBe(false);
    expect(chessEngine.isInCheck(start, 'white')).toBe(false);
    expect(start.tiles.get('d3')?.ventOpen).toBe(true);
    expect(start.tiles.get('e6')?.cropCircle).toBe('active');
    const run = solve(stage);
    expect(run.state.pieces.get('d3')).toMatchObject({ type: 'rook', color: 'white' });
    expect(run.state.pieces.get('e6')).toMatchObject({ type: 'knight', color: 'black' });
  });

  it('declare-cannon: the shot across the closed rank is allowed and takes the knight', () => {
    const stage = EDGE_B_SCENARIOS['declare-cannon'].stages[0]!;
    // The line still binds the rook itself.
    const start = startStage(stage);
    for (const text of ['e1e6', 'e1e5']) expect(judgeAction(stage, start, parseAction(start.state, text)!).kind, text).not.toBe('ok');
    const run = solve(stage);
    expect(run.state.pieces.has('e7')).toBe(false);
    expect(run.state.pieces.get('e1')).toMatchObject({ type: 'rook', color: 'white' });
    expect(messages(run, MODIFIER_IDS.forTheEmperor).some(m => /destroys the black knight on e7/.test(m))).toBe(true);
  });
});
