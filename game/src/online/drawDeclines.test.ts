import { describe, expect, it } from 'vitest';
import { declinedNotice, drawDeclineNotes, latestDecline } from './drawDeclines';

const declines = [
  { id: 'decline-4-0', by: 'black' as const, ply: 4 },
  { id: 'decline-9-1', by: 'white' as const, ply: 9 },
];

describe('declined draw offers (#1206)', () => {
  it('lists each decline for Moves and chat, as the viewer reads it', () => {
    expect(drawDeclineNotes(declines, 'white', 'ptr21b')).toEqual([
      { id: 'decline-4-0', ply: 4, actor: 'Draw offer', text: 'ptr21b declined the draw.', mine: false },
      { id: 'decline-9-1', ply: 9, actor: 'Draw offer', text: 'You declined the draw.', mine: true },
    ]);
  });

  it('tells the side that offered, until the next move', () => {
    const one = declines.slice(0, 1);
    expect(declinedNotice(one, 'white', 'ptr21b', 4)).toBe('ptr21b declined the draw.');
    expect(declinedNotice(one, 'white', 'ptr21b', 5)).toBeNull();
    // The side that declined is not told in the status bar.
    expect(declinedNotice(one, 'black', 'Alice', 4)).toBeNull();
    expect(declinedNotice([], 'white', 'ptr21b', 0)).toBeNull();
  });

  it('puts the newest decline in the ticker for both sides until the next move', () => {
    expect(latestDecline(declines, 'black', 'Alice', 9)).toBe('Alice declined the draw.');
    expect(latestDecline(declines, 'white', 'ptr21b', 9)).toBe('You declined the draw.');
    expect(latestDecline(declines, 'white', 'ptr21b', 10)).toBeNull();
  });
});
