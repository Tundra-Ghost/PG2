import { describe, expect, it } from 'vitest';
import {
  judgeAction,
  MODIFIER_IDS,
  parseAction,
  startStage,
  type LessonStage,
  type StageRun,
} from '@pigeon-chess/game-core';
import { DEV_SCENARIOS, devScenarioFromUrl } from './devScenarios';

/** Moneyball's ledger for White, read from the game state (drops made so far). */
function whiteDrops(state: StageRun['state']): number {
  return ((state.modifierState[MODIFIER_IDS.moneyball] as { white?: { drops?: number } } | undefined)?.white?.drops) ?? 0;
}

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

describe('dev scenarios', () => {
  it('rubber-skip: the lag is skipped, the rook stays on a5, and the feed says LAG SKIPPED', () => {
    const run = solve(DEV_SCENARIOS['rubber-skip'].stages[0]);
    expect(run.state.pieces.get('a5')?.type).toBe('rook');
    expect(run.state.eventHistory.some(event => event.modifierId === MODIFIER_IDS.rubberBanding && event.title === 'LAG SKIPPED')).toBe(true);
  });

  it('moneyball-limit: the buy-back is the 2nd and last drop, with no drops left after', () => {
    const stage = DEV_SCENARIOS['moneyball-limit'].stages[0];
    expect(whiteDrops(startStage(stage).state)).toBe(1);
    const run = solve(stage);
    expect(run.state.pieces.get('a1')?.type).toBe('rook');
    expect(whiteDrops(run.state)).toBe(2);
    expect(run.state.eventHistory.some(event => event.modifierId === MODIFIER_IDS.moneyball && /last drop/.test(event.message ?? ''))).toBe(true);
  });

  it('storm-warning: the eight squares carry the storm warning, before and after the move', () => {
    const stage = DEV_SCENARIOS['storm-warning'].stages[0];
    const squares = ['a1', 'h1', 'a8', 'h8', 'b1', 'g8', 'a4', 'h5'] as const;
    const start = startStage(stage).state;
    for (const sq of squares) expect(start.tiles.get(sq)?.storm, sq).toBe('warning');
    const run = solve(stage);
    for (const sq of squares) expect(run.state.tiles.get(sq)?.storm, sq).toBe('warning');
  });

  it('board-markers: lost storm squares, open vents and lava are all on the board at the start', () => {
    const start = startStage(DEV_SCENARIOS['board-markers'].stages[0]).state;
    for (const sq of ['a1', 'h1', 'a8', 'h8', 'a4', 'h5'] as const) expect(start.tiles.get(sq)?.storm, sq).toBe('active');
    for (const sq of ['d5', 'e3', 'c6'] as const) expect(start.tiles.get(sq)?.ventOpen, sq).toBe(true);
    for (const sq of ['c4', 'f5', 'f3'] as const) expect(start.tiles.get(sq)?.effects.some(e => e.type === 'lava'), sq).toBe(true);
  });

  it('reads the scenario from the address', () => {
    expect(devScenarioFromUrl('?devScenario=rubber-skip')?.id).toBe('dev:rubber-skip');
    expect(devScenarioFromUrl('?devScenario=nope')).toBeNull();
    expect(devScenarioFromUrl('')).toBeNull();
  });
});
