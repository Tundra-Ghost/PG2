import { describe, expect, it } from 'vitest';
import { captionName, maskCaption, overgrownCaption } from './mapCaption';

describe('Tower map captions', () => {
  it('drop the title after a comma, and prefer a short name', () => {
    expect(captionName({ name: 'Dr. Hildegard Plume, Psychoanalyst' })).toBe('Dr. Hildegard Plume');
    expect(captionName({ name: 'Ruy Lopeck' })).toBe('Ruy Lopeck');
    expect(captionName({ name: 'Reginald Beak, Chief Critic', short: 'Reginald' })).toBe('Reginald');
  });

  it('keep the Masked and Overgrown lines short', () => {
    expect(maskCaption(true)).toBe('+15 Feathers');
    expect(maskCaption(false)).toBe('Masked +15');
    expect(overgrownCaption(null)).toBe('+1 card');
    for (const line of [maskCaption(true), maskCaption(false), overgrownCaption(null)]) expect(line.length).toBeLessThanOrEqual(14);
  });
});
