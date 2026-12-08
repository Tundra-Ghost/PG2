import { describe, expect, it } from 'vitest';
import { backFromFinding, findingStep, type FindingInput } from './findingRoom';

const waiting: FindingInput = { roomId: null, hasState: false, error: null, errorAtAsk: null, connection: 'online' };

describe('finding a room opened by link or Resume', () => {
  it('keeps waiting while nothing has come back', () => {
    expect(findingStep(waiting).stop).toBe(false);
  });

  it('ends when the room, its game, a new error or an offline server arrives', () => {
    expect(findingStep({ ...waiting, roomId: 'ABCD' }).stop).toBe(true);
    expect(findingStep({ ...waiting, hasState: true }).stop).toBe(true);
    expect(findingStep({ ...waiting, error: 'Room not found' }).stop).toBe(true);
    expect(findingStep({ ...waiting, connection: 'offline' }).stop).toBe(true);
  });

  it('does not end on the error that was already showing when the ask began', () => {
    expect(findingStep({ ...waiting, error: 'Room not found', errorAtAsk: 'Room not found' }).stop).toBe(false);
  });

  it('ends when the same error comes back after a fresh join cleared it', () => {
    // The old error shows as the ask begins.
    let step = findingStep({ ...waiting, error: 'Room not found', errorAtAsk: 'Room not found' });
    expect(step.stop).toBe(false);
    // The fresh join clears it.
    step = findingStep({ ...waiting, error: null, errorAtAsk: step.errorAtAsk });
    expect(step).toEqual({ stop: false, errorAtAsk: null });
    // The same words again are this join's answer.
    step = findingStep({ ...waiting, error: 'Room not found', errorAtAsk: step.errorAtAsk });
    expect(step.stop).toBe(true);
  });

  it('Back leaves the room before going back', () => {
    const calls: string[] = [];
    backFromFinding({ leave: () => calls.push('leave') }, () => calls.push('back'));
    expect(calls).toEqual(['leave', 'back']);
  });
});
