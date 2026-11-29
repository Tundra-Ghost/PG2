import { describe, expect, it } from 'vitest';
import { ratingResultText, withRating } from './matchKind';

describe('ranked and casual text', () => {
  it('says what a finished game did to the rating', () => {
    expect(ratingResultText('ranked', 16, 1216)).toBe('Ranked game: +16 ELO. Now 1216.');
    expect(ratingResultText('ranked', -9, 1191)).toBe('Ranked game: -9 ELO. Now 1191.');
    expect(ratingResultText('ranked', 0, 1200)).toBe('Ranked game: ELO unchanged. Now 1200.');
    expect(ratingResultText('ranked', null, 1200)).toBe('Ranked game: updating ELO...');
    expect(ratingResultText('casual', null, 1200)).toBe('Casual game: ELO unchanged.');
    expect(ratingResultText(null, null, null)).toBeNull();
  });

  it('stops saying "updating" when the rating fails or never arrives', () => {
    expect(ratingResultText('ranked', null, 1200, { failed: true })).toBe(
      'Ranked game: ELO could not be saved yet. Check your profile later.',
    );
    expect(ratingResultText('ranked', null, 1200, { stalled: true })).toBe(
      'Ranked game: ELO not confirmed yet. Check your profile later.',
    );
    // A late result still wins over the fallback.
    expect(ratingResultText('ranked', 16, 1216, { failed: true, stalled: true })).toBe('Ranked game: +16 ELO. Now 1216.');
    expect(ratingResultText('casual', null, 1200, { stalled: true })).toBe('Casual game: ELO unchanged.');
  });

  it('adds the ELO only for signed-in seats', () => {
    expect(withRating('You · White', 1300)).toBe('You · White · 1300 ELO');
    expect(withRating('You · White', null)).toBe('You · White');
  });
});
