import { describe, expect, it } from 'vitest';
import { diplomatPortraitStep, type PortraitMemory } from './diplomatMotion';

const at = (fullMoveNumber: number, turn: 'white' | 'black', status = 'active', id = 'm1') => ({ id, status, turn, flags: { fullMoveNumber } }) as never;
const fresh = (): PortraitMemory => ({ matchId: null, masks: null, unmaskedAt: null });

describe("the Diplomat's portrait motion", () => {
  it('does nothing outside their fight', () => {
    expect(diplomatPortraitStep(fresh(), at(1, 'black'), 'black', null)).toBeNull();
  });

  it('bows on each of their turns with a new key, and rests on Viktor\'s turn', () => {
    const memory = fresh();
    const a = diplomatPortraitStep(memory, at(3, 'black'), 'black', { masks: 1 });
    const b = diplomatPortraitStep(memory, at(4, 'white'), 'black', { masks: 1 });
    const c = diplomatPortraitStep(memory, at(4, 'black'), 'black', { masks: 1 });
    expect(a?.motion?.kind).toBe('bow');
    expect(b?.motion).toBeNull();
    expect(c?.motion?.kind).toBe('bow');
    expect(c?.motion?.key).not.toBe(a?.motion?.key);
  });

  it('shows the reveal once, on the turn the silver mask comes off, then the gold mask stays', () => {
    const memory = fresh();
    const silver = diplomatPortraitStep(memory, at(30, 'white'), 'black', { masks: 1 });
    const off = diplomatPortraitStep(memory, at(30, 'white'), 'black', { masks: 2 });
    const again = diplomatPortraitStep(memory, at(30, 'white'), 'black', { masks: 2 });
    const later = diplomatPortraitStep(memory, at(31, 'white'), 'black', { masks: 2 });
    expect(off?.motion?.kind).toBe('unmask');
    expect(again?.motion?.key).toBe(off?.motion?.key);
    expect(later?.motion).toBeNull();
    expect(off?.src).toBeTruthy();
    expect(off?.src).not.toBe(silver?.src);
  });

  it('never replays the reveal when a saved match opens with the mask already off', () => {
    const memory = fresh();
    expect(diplomatPortraitStep(memory, at(40, 'white'), 'black', { masks: 2 })?.motion).toBeNull();
  });

  it('forgets between matches, so a new fight or a loaded save never replays the reveal', () => {
    const memory = fresh();
    diplomatPortraitStep(memory, at(30, 'white'), 'black', { masks: 1 });
    expect(diplomatPortraitStep(memory, at(30, 'white'), 'black', { masks: 2 })?.motion?.kind).toBe('unmask');
    // A later fight in the same session reaches the same move.
    diplomatPortraitStep(memory, at(1, 'white', 'active', 'm2'), 'black', { masks: 1 });
    expect(diplomatPortraitStep(memory, at(30, 'white', 'active', 'm2'), 'black', { masks: 1 })?.motion).toBeNull();
    // A fight left with the silver mask on, then a saved match with it off.
    const other = fresh();
    diplomatPortraitStep(other, at(5, 'white', 'active', 'm3'), 'black', { masks: 1 });
    expect(diplomatPortraitStep(other, at(40, 'white', 'active', 'm4'), 'black', { masks: 2 })?.motion).toBeNull();
  });
});
