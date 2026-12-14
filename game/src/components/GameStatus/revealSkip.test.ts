import { afterEach, describe, expect, it, vi } from 'vitest';
import { swallowNextClick } from './reveal';

function click(target: EventTarget): boolean {
  const event = new Event('click', { bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

/**
 * Window, with the guard (which listens in the capture phase, ahead of everything) and then an
 * ordinary click handler standing in for the New game button.
 */
function pressable(maxMs?: number) {
  const target = new EventTarget();
  swallowNextClick(target, maxMs);
  const pressed = vi.fn();
  target.addEventListener('click', pressed);
  return { target, pressed };
}

describe('the tap that skips the result card entrance', () => {
  afterEach(() => vi.useRealTimers());

  it('presses nothing: its click is eaten', () => {
    const { target, pressed } = pressable();
    expect(click(target)).toBe(true);
    expect(pressed).not.toHaveBeenCalled();
  });

  it('eats only that one click; the next tap presses normally', () => {
    const { target, pressed } = pressable();
    click(target);
    expect(click(target)).toBe(false);
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  it('ends at the next tap, so a skip whose click never came does not eat a real one', () => {
    const { target, pressed } = pressable();
    target.dispatchEvent(new Event('pointerdown'));
    click(target);
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  it('waits out a long press, then ends a moment after the finger lifts', () => {
    vi.useFakeTimers();
    const { target, pressed } = pressable(500);
    vi.advanceTimersByTime(3000);
    target.dispatchEvent(new Event('pointerup'));
    expect(click(target)).toBe(true);
    expect(pressed).not.toHaveBeenCalled();

    const late = pressable(500);
    late.target.dispatchEvent(new Event('pointerup'));
    vi.advanceTimersByTime(500);
    click(late.target);
    expect(late.pressed).toHaveBeenCalledTimes(1);
  });

  it('ends when the press is cancelled (a scroll sends no click)', () => {
    const { target, pressed } = pressable();
    target.dispatchEvent(new Event('pointercancel'));
    click(target);
    expect(pressed).toHaveBeenCalledTimes(1);
  });
});
