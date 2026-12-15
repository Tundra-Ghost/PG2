import { describe, expect, it } from 'vitest';
import { chessEngine, judgeAction, MODIFIER_IDS, parseAction, startStage, type LessonStage, type StageRun } from '@pigeon-chess/game-core';
import { DEV_SCENARIOS, devScenarioFromUrl } from './devScenarios';
import { EDGE_A_SCENARIOS } from './devScenariosEdgeA';

/** Plays the solution, Chick's replies included; `upTo` stops after that many actions. */
function solve(stage: LessonStage, upTo = stage.solution.length): StageRun {
  let run = startStage(stage);
  stage.solution.slice(0, upTo).forEach(text => {
    const action = parseAction(run.state, text);
    expect(action, text).not.toBeNull();
    const verdict = judgeAction(stage, run, action!);
    expect(verdict.kind, text).toBe('ok');
    if (verdict.kind === 'ok') run = verdict.run;
  });
  return run;
}

const messages = (run: StageRun, id: string) => run.state.eventHistory.filter(event => event.modifierId === id).map(event => event.message ?? '');
const at = (run: StageRun, square: string) => run.state.pieces.get(square as never);

describe('dev scenarios: edge cases of the 14 Dec 2026 rule changes', () => {
  it('hatoful-check-hop: the Pigeon stays on e5 rather than check from f7', () => {
    const run = solve(DEV_SCENARIOS['hatoful-check-hop'].stages[0]);
    expect(at(run, 'e5')?.type).toBe('pigeon');
    expect(at(run, 'f7')).toBeUndefined();
    expect(messages(run, MODIFIER_IDS.hatofulGambit)).toContain('The white pigeon on e5 stays put.');
  });

  it('bandersnatch-winter: the frozen twin on f3 does not echo, and the feed says so', () => {
    const run = solve(DEV_SCENARIOS['bandersnatch-winter'].stages[0]);
    expect(at(run, 'b5')?.type).toBe('knight');
    expect(at(run, 'f3')?.type).toBe('knight');
    expect(at(run, 'g5')).toBeUndefined();
    expect(messages(run, MODIFIER_IDS.bandersnatch)).toContain('The white knight on f3 cannot echo that move.');
  });

  it("moneyball-vent: Chick's rook vents onto the knight, and White gets a Mercenary Token", () => {
    const stage = DEV_SCENARIOS['moneyball-vent'].stages[0];
    expect(startStage(stage).state.tiles.get('d5')?.ventOpen).toBe(true);
    const run = solve(stage, 1);
    expect(at(run, 'e4')).toMatchObject({ type: 'rook', color: 'black' });
    expect(messages(run, MODIFIER_IDS.ventTiles).join()).toMatch(/taking the white knight/);
    const ledger = run.state.modifierState[MODIFIER_IDS.moneyball] as { white?: { tokens?: number } } | undefined;
    expect(ledger?.white?.tokens).toBe(1);
    solve(stage);
  });

  it('spoiler-pass: the pass keeps the Spoiler owed, the next move marks, and the mark binds', () => {
    const stage = DEV_SCENARIOS['spoiler-pass'].stages[0];
    // Gerald starts on the a1 rook, as the scenario says.
    expect(startStage(stage).state.pieces.get('a1')?.cooldowns[MODIFIER_IDS.gerald] ?? 0).toBeGreaterThan(0);
    const passed = solve(stage, 1);
    const owed = (run: StageRun) => (run.state.modifierState[MODIFIER_IDS.spoilerAlert] as { roll?: { due?: { white?: boolean } } }).roll?.due?.white;
    expect(owed(passed)).toBe(true);
    const marked = solve(stage, 2);
    // The rook on e1 is marked: another piece (one Gerald is not on) is refused, by Spoiler Alert.
    expect((marked.state.modifierState[MODIFIER_IDS.spoilerAlert] as { white?: string }).white).toBe('white-rook-e1');
    const other = chessEngine.validateMove(marked.state, { from: 'a1', to: 'a2', playerColor: 'white' });
    expect(other.valid).toBe(false);
    expect(other.reason).toMatch(/Spoiler Alert/);
    const run = solve(stage);
    expect(at(run, 'e2')?.type).toBe('rook');
    // Only White's Spoiler shows in the feed.
    expect(run.state.eventHistory.filter(event => event.modifierId === MODIFIER_IDS.spoilerAlert && event.color === 'black')).toHaveLength(0);
  });

  it('reads each from the address', () => {
    for (const id of Object.keys(EDGE_A_SCENARIOS)) expect(devScenarioFromUrl(`?devScenario=${id}`)?.id).toBe(`dev:${id}`);
  });
});

describe('the card events shown in dev scenarios (#1244)', () => {
  it('lists each card line, naming the sides White and Black', async () => {
    const { cardEventLines } = await import('./matchFeed');
    const hop = solve(DEV_SCENARIOS['hatoful-check-hop'].stages[0]);
    expect(cardEventLines(hop.state)).toContain("Hatoful Gambit: White's pigeon on e5 stays put.");
    const vent = solve(DEV_SCENARIOS['moneyball-vent'].stages[0], 1);
    const lines = cardEventLines(vent.state);
    expect(lines.some(line => /vents from d5 to e4, taking White's knight/.test(line))).toBe(true);
    expect(lines.some(line => /Mercenary Token/.test(line))).toBe(true);
    expect(cardEventLines(startStage(DEV_SCENARIOS['bandersnatch-winter'].stages[0]).state)).toEqual([]);
  });
});
