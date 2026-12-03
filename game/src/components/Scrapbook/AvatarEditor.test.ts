import { describe, expect, it } from 'vitest';
import { DEFAULT_ITEM_IDS, avatarSlotsFilled, emptyProgression, mergeProgression, shownAvatar } from '../../gameCoreLite';
import { partsFor, withPart } from './AvatarEditor';

const starter = Object.fromEntries(DEFAULT_ITEM_IDS.map(id => [id, '']));

describe('Avatar editor', () => {
  it('offers owned parts per slot and saves a dated choice', () => {
    expect(partsFor('head', starter).map(item => item.id)).toEqual(['avatar:beanie']);
    let save = withPart(emptyProgression(), 'head', 'avatar:beanie', '2026-12-03T00:00:00.000Z');
    save = withPart(save, 'held', 'avatar:baguette', '2026-12-03T00:00:01.000Z');
    expect(avatarSlotsFilled(save.avatar, starter)).toBe(2);
    save = withPart(save, 'body', 'avatar:slate', '2026-12-03T00:00:02.000Z');
    expect(avatarSlotsFilled(save.avatar, starter)).toBe(3);
    expect(shownAvatar(withPart(save, 'head', null).avatar, starter).head).toBeUndefined();
  });

  it('never shows a part the player does not own, and the newest edit wins a merge', () => {
    const save = withPart(emptyProgression(), 'head', 'avatar:crumb_crown', '2026-12-03T00:00:00.000Z');
    expect(shownAvatar(save.avatar, starter)).toEqual({ body: 'avatar:rock_dove' });
    const older = withPart(emptyProgression(), 'head', 'avatar:beanie', '2026-12-01T00:00:00.000Z');
    expect(mergeProgression(save, older).avatar.parts.head).toBe('avatar:crumb_crown');
    expect(mergeProgression(older, save).avatar.parts.head).toBe('avatar:crumb_crown');
  });
});
