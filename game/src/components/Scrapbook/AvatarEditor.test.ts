import { describe, expect, it } from 'vitest';
import { DEFAULT_ITEM_IDS, avatarSlotsFilled, emptyProgression, mergeProgression, normalizeAvatar, shownAvatar } from '../../gameCoreLite';
import { howToGet, lockedFrames, partsFor, withPart } from './AvatarEditor';
import { COLLECTION } from '../../gameCoreLite';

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

  it('puts owned frames in the frame slot only, and drops ones not owned', () => {
    const owned = { ...starter, 'frame:bronze': '', 'frame:tower2': '' };
    expect(partsFor('frame', owned).map(item => item.id).sort()).toEqual(['frame:bronze', 'frame:tower2']);
    expect(partsFor('head', owned).map(item => item.id)).not.toContain('frame:bronze');
    const save = withPart(emptyProgression(), 'frame', 'frame:tower2', '2026-12-03T00:00:00.000Z');
    expect(shownAvatar(save.avatar, owned).frame).toBe('frame:tower2');
    expect(shownAvatar(save.avatar, starter).frame).toBeUndefined();
    // A frame in another slot, or a hat in the frame slot, is dropped when a save is read.
    expect(normalizeAvatar({ parts: { head: 'frame:bronze', frame: 'avatar:beanie' } }).parts).toEqual({});
    expect(normalizeAvatar({ parts: { frame: 'frame:city' } }).parts).toEqual({ frame: 'frame:city' });
  });

  it('lists frames a new player does not have yet, each with how to get it', () => {
    const locked = lockedFrames(starter);
    expect(locked.length).toBeGreaterThan(5);
    for (const option of locked) {
      expect(option.disabled).toBe(true);
      expect(option.disabledReason).toMatch(/^How to get it: \S/);
    }
    // Owned frames leave the locked list.
    expect(lockedFrames({ ...starter, 'frame:bronze': '' }).some(o => o.value.endsWith('frame:bronze'))).toBe(false);
    // A saved frame already shown as "Locked part" is not listed twice.
    expect(lockedFrames(starter, 'frame:bronze').some(o => o.value.endsWith('frame:bronze'))).toBe(false);
  });

  it('spells out achievement goals and keeps secrets', () => {
    const ladder = COLLECTION.find(item => item.id === 'frame:ladder')!;
    expect(howToGet(ladder)).toContain('Reach 1400 ELO');
    for (const item of COLLECTION.filter(i => i.secret)) expect(howToGet(item)).toBe('How to get it: ???');
  });
});
