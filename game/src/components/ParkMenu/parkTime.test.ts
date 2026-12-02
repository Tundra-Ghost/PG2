import { describe, expect, it } from 'vitest';
import { parkTimeFor } from './parkTime';

describe('parkTimeFor', () => {
  it('follows the hours in art direction 15.4', () => {
    expect(parkTimeFor(4)).toBe('night');
    expect(parkTimeFor(5)).toBe('morning');
    expect(parkTimeFor(11)).toBe('morning');
    expect(parkTimeFor(12)).toBe('day');
    expect(parkTimeFor(17)).toBe('dusk');
    expect(parkTimeFor(20)).toBe('dusk');
    expect(parkTimeFor(21)).toBe('night');
    expect(parkTimeFor(0)).toBe('night');
  });

});
