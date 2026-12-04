import { describe, expect, it } from 'vitest';
import { TOWER_1_TIPS, tower1Tip } from './tower1Script';

describe('Tower 1 beats after the Coach (tutorial-coach.md section 8)', () => {
  it('keeps every beat for players who skipped the Coach', () => {
    for (const id of Object.keys(TOWER_1_TIPS)) expect(tower1Tip(id)).toBe(TOWER_1_TIPS[id]);
  });

  it('shortens beat 4 after M2 and beat 8 after M3', () => {
    expect(tower1Tip('loadout', ['M2'])).toBe('Your budget here is 8 points.');
    expect(tower1Tip('curse', ['M3'])).toBe('Curses also raise your Madness here.');
    expect(tower1Tip('curse', ['M2'])).toBe(TOWER_1_TIPS.curse);
    expect(tower1Tip('map', ['M2', 'M3'])).toBe(TOWER_1_TIPS.map);
  });
});
