import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '@pigeon-chess/game-core';
import { declinedNotice, drawDeclineNotes, latestDecline } from './drawDeclines';

const declines = [
  { id: 'a', by: 'black' as const, ply: 4, at: 1000 },
  { id: 'b', by: 'white' as const, ply: 9, at: 2000 },
];
const chat = (ply: number, at: number): ChatMessage => ({ id: `c${at}`, color: 'white', author: 'Alice', text: 'hi', ply, at });

describe('declined draw offers (#1206)', () => {
  it('lists each decline for Moves and chat, as the viewer reads it', () => {
    expect(drawDeclineNotes(declines, 'white', 'ptr21b')).toMatchObject([
      { id: 'a', ply: 4, actor: 'Draw offer', text: 'ptr21b declined the draw.', mine: false },
      { id: 'b', ply: 9, actor: 'Draw offer', text: 'You declined the draw.', mine: true },
    ]);
  });

  it('sits after its move and among that ply\'s chat by time', () => {
    // Chat at ply 4 is ordered 460, 461, …; a line sent before the decline stays above it.
    const [note] = drawDeclineNotes(declines.slice(0, 1), 'white', 'ptr21b', [chat(4, 900), chat(4, 1100), chat(3, 950)]);
    expect(note!.order).toBeGreaterThan(460);
    expect(note!.order).toBeLessThan(461);
    const [alone] = drawDeclineNotes(declines.slice(0, 1), 'white', 'ptr21b');
    expect(alone!.order).toBeGreaterThan(400);
    expect(alone!.order).toBeLessThan(460);
  });

  it('tells the side that offered, until the next move or a new offer', () => {
    const one = declines.slice(0, 1);
    expect(declinedNotice(one, 'white', 'ptr21b', 4)).toBe('ptr21b declined the draw.');
    expect(declinedNotice(one, 'white', 'ptr21b', 5)).toBeNull();
    expect(declinedNotice(one, 'white', 'ptr21b', 4, true)).toBeNull();
    // The side that declined is not told in the status bar.
    expect(declinedNotice(one, 'black', 'Alice', 4)).toBeNull();
    expect(declinedNotice([], 'white', 'ptr21b', 0)).toBeNull();
  });

  it('puts the newest decline in the ticker for both sides until the next move or offer', () => {
    expect(latestDecline(declines, 'black', 'Alice', 9)).toBe('Alice declined the draw.');
    expect(latestDecline(declines, 'white', 'ptr21b', 9)).toBe('You declined the draw.');
    expect(latestDecline(declines, 'white', 'ptr21b', 10)).toBeNull();
    expect(latestDecline(declines, 'white', 'ptr21b', 9, true)).toBeNull();
    // After a Ctrl+Z back onto its ply, a decline is history, not news.
    const old = [{ ...declines[1]!, old: true as const }];
    expect(latestDecline(old, 'white', 'ptr21b', 9)).toBeNull();
    expect(declinedNotice(old, 'black', 'Alice', 9)).toBeNull();
  });
});
