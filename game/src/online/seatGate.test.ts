import { describe, expect, it } from 'vitest';
import { SeatGate } from './seatGate';

describe('SeatGate (#368)', () => {
  it('holds actions sent while reconnecting until the seat is back, in order', () => {
    const gate = new SeatGate();
    const sent: string[] = [];
    gate.run(() => sent.push('move'), true);
    gate.run(() => sent.push('chat'), true);
    expect(sent).toEqual([]);
    gate.seat();
    expect(sent).toEqual(['move', 'chat']);
    expect(gate.waiting).toBe(0);
  });

  it('sends at once while seated, and holds again after a drop', () => {
    const gate = new SeatGate();
    const sent: string[] = [];
    gate.seat();
    gate.run(() => sent.push('a'), true);
    gate.unseat();
    gate.run(() => sent.push('b'), true);
    expect(sent).toEqual(['a']);
    gate.seat();
    expect(sent).toEqual(['a', 'b']);
  });

  it('sends at once with no seat expected, and forgets held actions when the seat is gone', () => {
    const gate = new SeatGate();
    const sent: string[] = [];
    gate.run(() => sent.push('lobby'), false);
    gate.run(() => sent.push('held'), true);
    gate.drop();
    gate.seat();
    expect(sent).toEqual(['lobby']);
  });
});
