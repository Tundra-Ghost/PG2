import { describe, expect, it } from 'vitest';
import { diplomatPortraitStep, type PortraitMemory } from './diplomatMotion';

const at = (fullMoveNumber: number, turn: 'white' | 'black', status = 'active') => ({ status, turn, flags: { fullMoveNumber } }) as never;

describe("the Diplomat's portrait motion", () => {
  it('does nothing outside their fight', () => {
    expect(diplomatPortraitStep({ masks: null, unmaskedAt: null }, at(1, 'black'), 'black', null)).toBeNull();
  });

  it('bows on each of their turns with a new key, and rests on Viktor\'s turn', () => {
    const memory: PortraitMemory = { masks: null, unmaskedAt: null };
    const a = diplomatPortraitStep(memory, at(3, 'black'), 'black', { masks: 1 });
    const b = diplomatPortraitStep(memory, at(4, 'white'), 'black', { masks: 1 });
    const c = diplomatPortraitStep(memory, at(4, 'black'), 'black', { masks: 1 });
    expect(a?.motion?.kind).toBe('bow');
    expect(b?.motion).toBeNull();
    expect(c?.motion?.kind).toBe('bow');
    expect(c?.motion?.key).not.toBe(a?.motion?.key);
  });

  it('shows the reveal once, on the turn the silver mask comes off, then the gold mask stays', () => {
    const memory: PortraitMemory = { masks: null, unmaskedAt: null };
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
    const memory: PortraitMemory = { masks: null, unmaskedAt: null };
    expect(diplomatPortraitStep(memory, at(40, 'white'), 'black', { masks: 2 })?.motion).toBeNull();
  });
});
