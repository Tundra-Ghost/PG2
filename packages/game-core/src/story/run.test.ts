import { describe, expect, it } from 'vitest';
import {
  addCard,
  addRelic,
  canAfford,
  changeFeathers,
  changeComposure,
  clearFloor,
  curseRating,
  endRun,
  finishMatch,
  isCurse,
  loadoutCurses,
  madness,
  madnessState,
  matchFeathers,
  MAX_RELICS,
  removeCard,
  replaceRelic,
  runPrestige,
  runRandom,
  startRun,
  type RunState,
} from './run';
import { TOWERS, TOWER_IDS } from './towers';

const BLESS_YOU = 'MOD-B012'; // -1, curse 1
const DISTRACTED = 'MOD-B002'; // -2, curse 2
const YOU_DIED = 'MOD-B001'; // -3, curse 3
const MONUMENT = 'MOD-A001'; // a positive card with a curse level, not a curse

function t1(seed = 42): RunState {
  return startRun({ tower: 1, seed });
}

describe('towers', () => {
  it('Tower 1 drafts 8 points, up to 3 cards, 2 per category, over 8 floors', () => {
    expect(TOWERS[1].limits).toEqual({ budget: 8, count: 3, perCategory: 2 });
    expect(TOWERS[1].floors).toBe(8);
  });

  it('every Tower starts with 3 Composure; Feathers and floors follow each spec', () => {
    for (const id of TOWER_IDS) expect(TOWERS[id].startComposure).toBe(3);
    expect(TOWER_IDS.map(id => TOWERS[id].startFeathers)).toEqual([10, 15, 15, 20, 25]);
    expect(TOWER_IDS.map(id => TOWERS[id].floors)).toEqual([8, 12, 13, 14, 15]);
  });
});

describe('startRun', () => {
  it('starts at floor 1 with 3 Composure, 10 Feathers and an empty loadout', () => {
    const run = t1();
    expect(run).toMatchObject({ tower: 1, floor: 1, composure: 3, maxComposure: 3, feathers: 10, loadout: [], relics: [], status: 'active' });
  });

  it('the same seed gives the same state and the same random draws', () => {
    expect(t1(7)).toEqual(t1(7));
    const [a] = runRandom(t1(7));
    const [b] = runRandom(t1(7));
    const [c] = runRandom(t1(8));
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it('takes the starting card and tree bonuses', () => {
    const run = startRun({ tower: 1, seed: 1, startingCard: MONUMENT, bonuses: { composure: 4, feathers: 25 } });
    expect(run.loadout).toEqual([MONUMENT]);
    expect(run.composure).toBe(4);
    expect(run.maxComposure).toBe(4);
    expect(run.feathers).toBe(25);
  });
});

describe('finishMatch', () => {
  it('pays Feathers by kind and result', () => {
    expect(matchFeathers('match', 'win')).toBe(20);
    expect(matchFeathers('tough', 'win')).toBe(30);
    expect(matchFeathers('match', 'draw')).toBe(10);
    expect(matchFeathers('tough', 'draw')).toBe(15);
    expect(matchFeathers('match', 'loss')).toBe(5);
  });

  it('a win clears the floor and pays; a Tough win counts', () => {
    const run = finishMatch(t1(), 'tough', 'win');
    expect(run).toMatchObject({ floor: 2, floorsCleared: 1, feathers: 40, toughWins: 1, composure: 3 });
  });

  it('a loss or a draw costs 1 Composure (#341)', () => {
    expect(finishMatch(t1(), 'match', 'loss').composure).toBe(2);
    expect(finishMatch(t1(), 'match', 'draw').composure).toBe(2);
    expect(finishMatch(t1(), 'tough', 'draw').composure).toBe(2);
    expect(finishMatch({ ...t1(), composure: 1 }, 'match', 'draw')).toMatchObject({ status: 'lost', endReason: 'composure' });
  });

  it('three losses end the run at 0 Composure', () => {
    let run = t1();
    run = finishMatch(run, 'match', 'loss');
    run = finishMatch(run, 'match', 'loss');
    expect(run.status).toBe('active');
    run = finishMatch(run, 'match', 'loss');
    expect(run).toMatchObject({ composure: 0, status: 'lost', endReason: 'composure' });
  });

  it('a boss loss ends the run whatever Composure is left', () => {
    const run = finishMatch(t1(), 'boss', 'loss');
    expect(run).toMatchObject({ composure: 3, status: 'lost', endReason: 'bossLost' });
  });

  it('a boss win ends the run as won', () => {
    const run = finishMatch(t1(), 'boss', 'win');
    expect(run).toMatchObject({ status: 'won', endReason: 'bossWon' });
  });

  it('a boss draw costs 1 Composure and replays the fight while Composure remains', () => {
    let run = finishMatch(t1(), 'boss', 'draw');
    expect(run).toMatchObject({ composure: 2, bossDraws: 1, status: 'active' });
    expect(run.rngState).not.toBe(t1().rngState); // the replay gets a new seed
    run = finishMatch(run, 'boss', 'draw');
    expect(run).toMatchObject({ composure: 1, bossDraws: 2, status: 'active' });
    run = finishMatch(run, 'boss', 'draw');
    expect(run).toMatchObject({ composure: 0, status: 'lost', endReason: 'composure' });
  });

  it('old runs (rules-v1): a regular draw is free', () => {
    expect(finishMatch({ ...t1(), flags: ['rules-v1'] }, 'match', 'draw').composure).toBe(3);
  });

  it('a boss draw at 1 Composure ends the run', () => {
    const run = finishMatch({ ...t1(), composure: 1 }, 'boss', 'draw');
    expect(run).toMatchObject({ composure: 0, status: 'lost', endReason: 'composure' });
  });

  it('does nothing once the run has ended', () => {
    const ended = endRun(t1(), 'abandoned');
    expect(finishMatch(ended, 'match', 'win')).toBe(ended);
    expect(ended.status).toBe('abandoned');
  });

  it('never climbs past the boss floor', () => {
    let run = t1();
    for (let i = 0; i < 20; i++) run = clearFloor(run);
    expect(run.floor).toBe(8);
    expect(run.floorsCleared).toBe(7);
    expect(finishMatch(run, 'match', 'win').floorsCleared).toBe(7);
  });
});

describe('Composure, cards and relics', () => {
  it('a spend Viktor cannot afford changes nothing', () => {
    expect(canAfford(t1(), 10)).toBe(true);
    expect(changeFeathers(t1(), -11).feathers).toBe(10);
    expect(changeFeathers(t1(), -10).feathers).toBe(0);
  });

  it('an ended run takes no more cards, relics or Feathers', () => {
    const ended = endRun(t1(), 'abandoned');
    expect(addCard(ended, MONUMENT)).toBe(ended);
    expect(addRelic(ended, 'a')).toBe(ended);
    expect(changeFeathers(ended, 5)).toBe(ended);
  });

  it('Composure is clamped to max and 0 ends the run', () => {
    expect(changeComposure(t1(), 5).composure).toBe(3);
    expect(changeComposure(t1(), -3)).toMatchObject({ composure: 0, status: 'lost' });
  });

  it('owns at most one copy of each card', () => {
    const run = addCard(addCard(t1(), MONUMENT), MONUMENT);
    expect(run.loadout).toEqual([MONUMENT]);
    expect(removeCard(run, MONUMENT).loadout).toEqual([]);
  });

  it('holds at most 3 relics; a fourth must replace one', () => {
    let run = t1();
    for (const id of ['a', 'b', 'c', 'd']) run = addRelic(run, id);
    expect(run.relics).toEqual(['a', 'b', 'c']);
    expect(MAX_RELICS).toBe(3);
    run = replaceRelic(run, 'b', 'd');
    expect(run.relics).toEqual(['a', 'd', 'c']);
  });
});

describe('Madness', () => {
  it('only Category B cards with a curse level are curses', () => {
    expect(isCurse(BLESS_YOU)).toBe(true);
    expect(isCurse(MONUMENT)).toBe(false);
    expect(isCurse('MOD-E020')).toBe(false); // Elephant In The Room: negative cost, not a curse
    expect(isCurse('MOD-B008')).toBe(false); // Category B, curse level 0
    expect(curseRating(MONUMENT)).toBe(0);
    expect(loadoutCurses([MONUMENT, BLESS_YOU, DISTRACTED])).toEqual([BLESS_YOU, DISTRACTED]);
  });

  it('is total curse rating times 10, capped at 100', () => {
    expect(madness([])).toBe(0);
    expect(madness([MONUMENT])).toBe(0);
    expect(madness([BLESS_YOU])).toBe(10);
    expect(madness([BLESS_YOU, DISTRACTED, YOU_DIED])).toBe(60);
    expect(madness(['MOD-B001', 'MOD-B006', 'MOD-B013', 'MOD-B020'])).toBe(100);
  });

  it('names the five states', () => {
    expect(madnessState(0)).toBe('Composed');
    expect(madnessState(25)).toBe('Composed');
    expect(madnessState(26)).toBe('Unsettled');
    expect(madnessState(51)).toBe('Unravelling');
    expect(madnessState(76)).toBe('Lost');
    expect(madnessState(100)).toBe('Full Flock');
  });
});

describe('runPrestige', () => {
  it('pays per floor, per Tough win, and for the boss and a first clear', () => {
    let run = t1();
    run = finishMatch(run, 'match', 'win');
    run = finishMatch(run, 'tough', 'win');
    expect(runPrestige(endRun(run, 'abandoned'), false)).toBe(3);
    const won = finishMatch(run, 'boss', 'win');
    expect(runPrestige(won, false)).toBe(3 + 1 + 5);
    expect(runPrestige(won, true)).toBe(3 + 1 + 10);
  });
});
