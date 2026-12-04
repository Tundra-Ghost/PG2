import { describe, expect, it } from 'vitest';
import { pigeonAvatarSrc } from './pigeonAvatarSrc';

describe('pigeon avatar as an image', () => {
  it('is an SVG data URL with the namespace, and none for a guest', () => {
    const src = pigeonAvatarSrc({ body: 'avatar:slate' })!;
    expect(src.startsWith('data:image/svg+xml')).toBe(true);
    expect(decodeURIComponent(src)).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(pigeonAvatarSrc(null)).toBeNull();
  });

  it('draws the layers, and the default pigeon for an empty look', () => {
    const empty = decodeURIComponent(pigeonAvatarSrc({})!);
    expect(empty).toContain('<image href="data:image/png');
    expect(empty).toBe(decodeURIComponent(pigeonAvatarSrc({ body: 'avatar:rock_dove' })!));
    const dressed = decodeURIComponent(pigeonAvatarSrc({ body: 'avatar:slate', head: 'avatar:beanie' })!);
    expect(dressed.match(/<image /g)).toHaveLength(2);
  });
});
