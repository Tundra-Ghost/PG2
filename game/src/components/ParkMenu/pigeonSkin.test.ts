import { describe, expect, it } from 'vitest';
import { pigeonSkin } from '../Rush/bird';

describe.each([false, true])('rotating park portrait (dark=%s)', (dark) => {
  it('uses each side-view UV exactly once with outward-facing triangles', () => {
    const skin = pigeonSkin(dark);
    const uv = skin.getAttribute('uv');
    const faces = skin.getIndex()!;
    const coords = new Set<string>();
    for (let i = 0; i < uv.count; i++) coords.add(uv.getX(i) + ',' + uv.getY(i));
    expect(coords.size).toBe(uv.count);
    let area = 0;
    for (let i = 0; i < faces.count; i += 3) {
      const a = faces.getX(i),
        b = faces.getX(i + 1),
        c = faces.getX(i + 2);
      const triangle =
        (uv.getX(b) - uv.getX(a)) * (uv.getY(c) - uv.getY(a)) -
        (uv.getY(b) - uv.getY(a)) * (uv.getX(c) - uv.getX(a));
      if (triangle <= 0) throw new Error('inverted or degenerate feather triangle at ' + i);
      area += triangle / 2;
    }
    expect(area).toBeCloseTo(882 / 1774, 6);
    skin.dispose();
  });

  it('keeps all four joint weights normalized across the throat and wing', () => {
    const skin = pigeonSkin(dark);
    const weights = skin.getAttribute('skinWeight');
    for (let i = 0; i < weights.count; i++) {
      const v = [weights.getX(i), weights.getY(i), weights.getZ(i), weights.getW(i)];
      if (Math.min(...v) < 0 || Math.abs(v.reduce((a, b) => a + b) - 1) > 1e-6)
        throw new Error('invalid joint blend at ' + i);
    }
    skin.dispose();
  });
});
