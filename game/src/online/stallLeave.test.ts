import { describe, expect, it } from 'vitest';
import { STALL_LEAVE_MS, stallLeaveIn } from './stallLeave';

describe('Leave unrated timing', () => {
  it('counts on from the snapshot, and shows at 90 seconds', () => {
    const stall = { stalling: ['black' as const], waitedMs: 30_000 };
    expect(stallLeaveIn(stall, 'white', 1000, 1000)).toBe(STALL_LEAVE_MS - 30_000);
    expect(stallLeaveIn(stall, 'white', 1000, 61_000)).toBe(0);
    expect(stallLeaveIn(stall, 'white', 1000, 99_000)).toBe(0);
  });

  it('never for the player the game waits on, or with no stall', () => {
    expect(stallLeaveIn({ stalling: ['white'], waitedMs: 200_000 }, 'white', 0, 0)).toBeNull();
    expect(stallLeaveIn({ stalling: ['white', 'black'], waitedMs: 200_000 }, 'black', 0, 0)).toBeNull();
    expect(stallLeaveIn(null, 'white', 0, 0)).toBeNull();
    expect(stallLeaveIn({ stalling: [], waitedMs: 200_000 }, 'white', 0, 0)).toBeNull();
  });
});
