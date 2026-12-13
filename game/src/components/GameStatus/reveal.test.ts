import { describe, expect, it } from 'vitest';
import { REVEAL, REVEAL_MS, countedText } from './reveal';
import { FILL_MS, STAGGER_MS } from './masteryFill';

describe('result card entrance', () => {
  it('counts the ELO change up from nothing, and the rating with it', () => {
    expect(countedText('Ranked game: +12 ELO. Now 1512.', 0)).toBe('Ranked game: +0 ELO. Now 1500.');
    expect(countedText('Ranked game: +12 ELO. Now 1512.', 1)).toBe('Ranked game: +12 ELO. Now 1512.');
    expect(countedText('Ranked game: -8 ELO. Now 1492.', 1)).toBe('Ranked game: -8 ELO. Now 1492.');
    expect(countedText('Ranked game: -8 ELO. Now 1492.', 0)).toBe('Ranked game: 0 ELO. Now 1500.');
  });

  it('counts with either spelling of Elo', () => {
    expect(countedText('Ranked game: +12 Elo. Now 1512.', 0)).toBe('Ranked game: +0 Elo. Now 1500.');
  });

  it('leaves a line with no ELO number alone', () => {
    expect(countedText('Casual game: ELO unchanged.', 0.5)).toBe('Casual game: ELO unchanged.');
    expect(countedText('Ranked game: updating ELO...', 0)).toBe('Ranked game: updating ELO...');
  });

  it('ends by 1.2 s at Normal speed, with three Card Mastery rows', () => {
    // The heading, then three rows, the last one's bar filling as it rises.
    expect(REVEAL.rowsAt + 3 * STAGGER_MS + FILL_MS).toBeLessThanOrEqual(REVEAL_MS);
    expect(REVEAL.eloAt + REVEAL.eloCountMs).toBeLessThanOrEqual(REVEAL_MS);
    expect(REVEAL.rowStaggerMs).toBe(STAGGER_MS);
    expect(REVEAL_MS).toBeLessThanOrEqual(1200);
  });
});
