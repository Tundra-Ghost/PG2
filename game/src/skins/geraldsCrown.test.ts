import { describe, expect, it } from 'vitest';
import { GERALDS_CROWN_KING, PIGEON_ART } from './pigeonArt';

describe("Gerald's Crown", () => {
  it('is a 48x48 piece drawing with the king crown, tilted', () => {
    expect(GERALDS_CROWN_KING.startsWith('<svg')).toBe(true);
    expect(GERALDS_CROWN_KING).toContain('viewBox="0 0 48 48"');
    expect(GERALDS_CROWN_KING).toContain('rotate(-14');
    expect(GERALDS_CROWN_KING).not.toBe(PIGEON_ART.king);
  });
});
