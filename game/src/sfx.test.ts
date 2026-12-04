import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS, MODIFIER_IDS } from '@pigeon-chess/game-core';
import { EVENT_SOUNDS, MAX_SOUNDS, REPEAT_GAP, SFX_NAMES, getEventSound, pickEventSounds } from './sfx';

const event = (modifierId: string, ply: number) => ({ modifierId, ply });

describe('modifier event sounds', () => {
  it('chooses a sound, or silence, for every card on purpose', () => {
    const missing = ALL_MODIFIERS.map(card => card.id).filter(id => !(id in EVENT_SOUNDS));
    expect(missing).toEqual([]);
    for (const sound of Object.values(EVENT_SOUNDS)) {
      if (sound) expect(SFX_NAMES).toContain(sound);
    }
  });

  it('keeps cards that fire on nearly every move silent', () => {
    expect(getEventSound(MODIFIER_IDS.reginaldBeak)).toBeNull();
    expect(getEventSound(MODIFIER_IDS.bandersnatch)).toBeNull();
  });

  it('matches the art direction for the big events', () => {
    expect(getEventSound(MODIFIER_IDS.floorIsLava)).toBe('lava');
    expect(getEventSound(MODIFIER_IDS.forTheEmperor)).toBe('cannon');
    expect(getEventSound(MODIFIER_IDS.youDied)).toBe('gong');
    expect(getEventSound(MODIFIER_IDS.gravitationalAnomaly)).toBe('gong');
    expect(getEventSound(MODIFIER_IDS.gerald)).toBe('coo');
  });

  it('chimes for engine notices that belong to no card', () => {
    expect(getEventSound('ENGINE')).toBe('chime');
  });

  it('plays at most two sounds for events that arrive together, biggest first', () => {
    const sounds = pickEventSounds(
      [event(MODIFIER_IDS.gerald, 4), event(MODIFIER_IDS.floorIsLava, 4), event(MODIFIER_IDS.youDied, 4)],
      new Map(),
    );
    expect(sounds).toHaveLength(MAX_SOUNDS);
    expect(sounds).toEqual(['gong', 'lava']);
  });

  it('plays one sound per kind', () => {
    const sounds = pickEventSounds([event(MODIFIER_IDS.ventTiles, 3), event(MODIFIER_IDS.thinkingWithPortals, 3)], new Map());
    expect(sounds).toEqual(['whoosh']);
  });

  it('lets a busy card sound only once every 3 rounds', () => {
    const last = new Map<string, number>();
    const heard: number[] = [];
    for (let ply = 1; ply <= 13; ply++) {
      if (pickEventSounds([event(MODIFIER_IDS.cordycepticSpread, ply)], last).length) heard.push(ply);
    }
    expect(heard).toEqual([1, 1 + REPEAT_GAP, 1 + 2 * REPEAT_GAP]);
  });

  it('never holds back a big moment', () => {
    const last = new Map<string, number>();
    expect(pickEventSounds([event(MODIFIER_IDS.floorIsLava, 5)], last)).toEqual(['lava']);
    expect(pickEventSounds([event(MODIFIER_IDS.floorIsLava, 6)], last)).toEqual(['lava']);
  });

  it('starts fresh when a new game starts at an earlier move', () => {
    const last = new Map<string, number>([[MODIFIER_IDS.cordycepticSpread, 20]]);
    expect(pickEventSounds([event(MODIFIER_IDS.cordycepticSpread, 2)], last)).toEqual(['squelch']);
  });
});
