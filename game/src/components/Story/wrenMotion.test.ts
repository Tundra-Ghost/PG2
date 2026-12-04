import { describe, expect, it } from 'vitest';
import { newWrenMemory, wrenMotionStep } from './wrenMotion';

type View = Parameters<typeof wrenMotionStep>[3];
const plan = (rule: string, startRound: number) => ({ rule, startRound, squares: [], roundsLeft: 1 });
const view = (phase: 1 | 2 | 3, extra: Partial<NonNullable<View>> = {}): View => ({ phase, plan: null, active: null, ...extra }) as View;

describe("Wren's strip motion", () => {
  it('plays nothing when the match opens or is resumed', () => {
    const m = newWrenMemory();
    expect(wrenMotionStep(m, 'a', 12, view(2, { plan: plan('lava', 9) as never }))).toEqual({ bell: null, rule: null });
  });

  it('drops the card in on an announce, stamps it on the start, and keeps each until a newer one or a new rule', () => {
    const m = newWrenMemory();
    wrenMotionStep(m, 'a', 6, view(1));
    const announced = wrenMotionStep(m, 'a', 7, view(1, { plan: plan('lava', 5) as never }));
    expect(announced.rule).toEqual({ kind: 'announce', key: 'announce-lava-5' });
    expect(wrenMotionStep(m, 'a', 7, view(1, { plan: plan('lava', 5) as never }))).toBe(announced);
    // The player moves while Wren's line still covers the strip: the card keeps its motion.
    expect(wrenMotionStep(m, 'a', 8, view(1, { plan: plan('lava', 5) as never })).rule).toEqual(announced.rule);
    const started = wrenMotionStep(m, 'a', 9, view(1, { active: { ...plan('lava', 5), endsAt: 13 } as never }));
    expect(started.rule).toEqual({ kind: 'start', key: 'start-lava-5' });
    // The rule ends: the empty card does not replay a motion.
    expect(wrenMotionStep(m, 'a', 13, view(1)).rule).toBeNull();
  });

  it('rings the bell when the phase moves forward, never after an undo', () => {
    const m = newWrenMemory();
    wrenMotionStep(m, 'a', 10, view(1));
    expect(wrenMotionStep(m, 'a', 11, view(2)).bell).toBe('bell-2');
    expect(wrenMotionStep(m, 'a', 12, view(2)).bell).toBe('bell-2');
    expect(wrenMotionStep(m, 'a', 10, view(1)).bell).toBeNull();
    expect(wrenMotionStep(m, 'a', 9, view(1)).bell).toBeNull();
  });

  it('starts fresh for a new match', () => {
    const m = newWrenMemory();
    wrenMotionStep(m, 'a', 10, view(1));
    expect(wrenMotionStep(m, 'b', 11, view(2)).bell).toBeNull();
  });
});
