import { describe, expect, it } from 'vitest';
import { TUTORIAL_STEPS, leaveOutcome, stepAfterMatchEnd, stepForScreen, tourCount } from './tutorial';

const indexOf = (id: string) => TUTORIAL_STEPS.findIndex(step => step.id === id);

describe('tutorial steps', () => {
  it('moves to the first draft step when the draft opens', () => {
    expect(stepForScreen(indexOf('welcome'), 'draft')).toBe(indexOf('draft-cards'));
  });

  it('moves to the first match step when the match starts', () => {
    expect(stepForScreen(indexOf('draft-start'), 'game')).toBe(indexOf('match-move'));
  });

  it('stays put while Settings is open', () => {
    expect(stepForScreen(indexOf('match-read'), 'settings')).toBe(indexOf('match-read'));
  });

  it('ends when the player leaves the tour', () => {
    expect(stepForScreen(indexOf('match-move'), 'menu')).toBeNull();
    expect(stepForScreen(indexOf('draft-cards'), 'online')).toBeNull();
  });
});

describe('the tutorial match ending', () => {
  const goal = TUTORIAL_STEPS.length - 1;
  const move = TUTORIAL_STEPS.findIndex(step => step.id === 'match-move');

  it('moves a match step to the last step, so Got it is still there', () => {
    expect(stepAfterMatchEnd(move)).toBe(goal);
    expect(stepAfterMatchEnd(goal)).toBe(goal);
    expect(stepAfterMatchEnd(0)).toBe(0);
  });

  it('counts leaving a finished tutorial match as done, and anything else as skipped', () => {
    expect(leaveOutcome(goal, true)).toBe('done');
    expect(leaveOutcome(move, false)).toBe('skipped');
    expect(leaveOutcome(0, true)).toBe('skipped');
  });
});

describe('tour count', () => {
  const draftSteps = TUTORIAL_STEPS.length - indexOf('draft-cards');

  it('starts at 1 on the first draft step', () => {
    expect(tourCount(indexOf('draft-cards'))).toEqual({ n: 1, of: draftSteps });
  });

  it('ends on the last step', () => {
    expect(tourCount(TUTORIAL_STEPS.length - 1)).toEqual({ n: draftSteps, of: draftSteps });
  });

  it('counts the welcome step when it is shown', () => {
    expect(tourCount(indexOf('welcome'))).toEqual({ n: 1, of: TUTORIAL_STEPS.length });
  });
});
