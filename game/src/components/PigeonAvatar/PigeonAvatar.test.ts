import { describe, expect, it } from 'vitest';
import { COLLECTION } from '../../gameCoreLite';
import { DRAWN_PARTS } from './PigeonAvatar';

describe('PigeonAvatar', () => {
  it('draws every avatar item that is not marked planned', () => {
    for (const item of COLLECTION.filter(i => i.kind === 'avatar' && !i.planned)) {
      expect(DRAWN_PARTS, item.id).toContain(item.id);
    }
  });
});
