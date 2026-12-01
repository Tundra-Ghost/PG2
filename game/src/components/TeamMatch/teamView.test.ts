import { describe, expect, it } from 'vitest';
import { homeView } from './TeamMatch';

describe('homeView (#314)', () => {
  it('opens each friend on their own half of the zoomed phone board', () => {
    expect(homeView('A')).toBe('left');
    expect(homeView('B')).toBe('right');
    expect(homeView(null)).toBe('left');
  });
});
