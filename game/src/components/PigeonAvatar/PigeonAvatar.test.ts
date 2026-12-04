import { describe, expect, it } from 'vitest';
import { COLLECTION } from '../../gameCoreLite';
import { DRAWN_PARTS, pigeonLayers } from './PigeonAvatar';

describe('PigeonAvatar', () => {
  it('draws every avatar part and frame that is not marked planned', () => {
    for (const item of COLLECTION.filter(i => (i.kind === 'avatar' || i.kind === 'frame') && !i.planned)) {
      expect(DRAWN_PARTS, item.id).toContain(item.id);
    }
  });

  it('draws the frame behind the pigeon', () => {
    expect(pigeonLayers({ frame: 'frame:tower5', head: 'avatar:beanie' }).map(layer => layer.slot)).toEqual(['frame', 'body', 'head']);
  });
});
