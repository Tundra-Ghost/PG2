import { describe, expect, it } from 'vitest';
import { pigeonAvatarSrc } from './pigeonAvatarSrc';

describe('pigeon avatar as an image', () => {
  it('is an SVG data URL with the namespace, and none for a guest', () => {
    const src = pigeonAvatarSrc({ body: 'avatar:slate' })!;
    expect(src.startsWith('data:image/svg+xml')).toBe(true);
    expect(decodeURIComponent(src)).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(pigeonAvatarSrc(null)).toBeNull();
  });
});
