import { describe, expect, it } from 'vitest';
import { homeView, waitingHint } from './TeamMatch';

describe('homeView (#314)', () => {
  it('opens each friend on their own half of the zoomed phone board', () => {
    expect(homeView('A')).toBe('left');
    expect(homeView('B')).toBe('right');
    expect(homeView(null)).toBe('left');
  });
});

describe('waitingHint (#813)', () => {
  it('points below only when there is a friend to invite', () => {
    expect(waitingHint(2)).toContain('invite one below');
    expect(waitingHint(0)).not.toContain('below');
    expect(waitingHint(0)).toContain('Friends screen');
  });

  it('does not send guests to the Friends screen', () => {
    expect(waitingHint(0, false)).toBe('Send the link or code to your friend.');
  });
});
