import { afterEach, describe, expect, it, vi } from 'vitest';
import { IDLE_MS, nextIdle, startIdleLoop } from './idleLoop';

describe('park idle moves', () => {
  it('waits 3 to 6 s between moves at Normal speed, never on a fixed beat', () => {
    expect(nextIdle(() => 0, 1).gap).toBe(3000);
    expect(nextIdle(() => 0.999, 1).gap).toBeCloseTo(5997);
  });

  it('plays a glint or a bob, for its own length', () => {
    const seq = (a: number, b: number) => { const xs = [a, b]; return () => xs.shift()!; };
    expect(nextIdle(seq(0.5, 0.1), 1)).toMatchObject({ move: 'glint', ms: IDLE_MS.glint });
    expect(nextIdle(seq(0.5, 0.9), 1)).toMatchObject({ move: 'bob', ms: IDLE_MS.bob });
  });

  it('scales gaps and moves with Animation Speed', () => {
    const relaxed = nextIdle(() => 0.2, 1.4);
    const fast = nextIdle(() => 0.2, 0.6);
    expect(relaxed.gap).toBeCloseTo(nextIdle(() => 0.2, 1).gap * 1.4);
    expect(fast.ms).toBeCloseTo(IDLE_MS.glint * 0.6);
  });
});

describe('park idle loop', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  // The tests run in node: a stand-in element, window and document.
  const setup = (calm = false, hidden = false) => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { setTimeout, clearTimeout, matchMedia: () => ({ matches: false }) });
    vi.stubGlobal('document', { hidden, body: { classList: { contains: (c: string) => calm && c === 'reduce-motion' } } });
    const vars: Record<string, string> = {};
    const el = { dataset: {} as Record<string, string>, style: { setProperty: (k: string, v: string) => { vars[k] = v; } } };
    return { el, vars };
  };

  it('plays a move, then clears it, then waits for the next', () => {
    const { el, vars } = setup();
    const stop = startIdleLoop(el as unknown as HTMLElement, () => 0);
    vi.advanceTimersByTime(3000);
    expect(el.dataset.idle).toBe('glint');
    expect(vars['--idle-ms']).toBe(`${IDLE_MS.glint}ms`);
    // The right lens starts 15% late, so the glint holds until it has crossed too.
    vi.advanceTimersByTime(IDLE_MS.glint);
    expect(el.dataset.idle).toBe('glint');
    vi.advanceTimersByTime(Math.round(IDLE_MS.glint * 0.15));
    expect(el.dataset.idle).toBeUndefined();
    stop();
  });

  it('plays nothing under Reduce Motion or in a hidden tab', () => {
    for (const [calm, hidden] of [[true, false], [false, true]] as const) {
      const { el } = setup(calm, hidden);
      const stop = startIdleLoop(el as unknown as HTMLElement, () => 0);
      vi.advanceTimersByTime(20000);
      expect(el.dataset.idle).toBeUndefined();
      stop();
      vi.useRealTimers();
    }
  });

  it('stops cleanly: no move after stop, and a move in play is cleared', () => {
    const { el } = setup();
    const stop = startIdleLoop(el as unknown as HTMLElement, () => 0);
    vi.advanceTimersByTime(3000);
    stop();
    expect(el.dataset.idle).toBeUndefined();
    vi.advanceTimersByTime(20000);
    expect(el.dataset.idle).toBeUndefined();
  });
});
