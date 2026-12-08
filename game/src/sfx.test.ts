import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS, MODIFIER_IDS } from '@pigeon-chess/game-core';
import { EVENT_SOUNDS, MAX_SOUNDS, REPEAT_GAP, SFX_NAMES, createSoundTracker, getEventSound, pickEventSounds, soundsForUpdate } from './sfx';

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

  it('a skipped Rubber Banding lag makes no snap sound; a real lag still does', () => {
    expect(getEventSound(MODIFIER_IDS.rubberBanding, 'LAG SKIPPED')).toBeNull();
    expect(getEventSound(MODIFIER_IDS.rubberBanding, 'LAG')).toBe('boing');
    expect(pickEventSounds([{ modifierId: MODIFIER_IDS.rubberBanding, ply: 24, title: 'LAG SKIPPED' }], new Map())).toEqual([]);
    const tracker = createSoundTracker();
    soundsForUpdate(tracker, { gameId: 'g', plies: 23, events: [], inCheck: false, active: true });
    const update = { gameId: 'g', plies: 24, events: [{ id: 'e1', modifierId: MODIFIER_IDS.rubberBanding, ply: 24, title: 'LAG SKIPPED' }], inCheck: false, active: true };
    expect(soundsForUpdate(tracker, update)).toEqual([]);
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

describe('board sound updates', () => {
  const ev = (id: string, modifierId: string, ply: number) => ({ id, modifierId, ply });
  const base = { gameId: 'g1', inCheck: false, active: true };

  it('stays silent on the first update, so a resumed game does not replay old events', () => {
    const t = createSoundTracker();
    expect(soundsForUpdate(t, { ...base, plies: 10, events: [ev('a', MODIFIER_IDS.floorIsLava, 9)] })).toEqual([]);
    expect(soundsForUpdate(t, { ...base, plies: 10, events: [ev('a', MODIFIER_IDS.floorIsLava, 9)] })).toEqual([]);
  });

  it('plays new events once', () => {
    const t = createSoundTracker();
    soundsForUpdate(t, { ...base, plies: 0, events: [] });
    const events = [ev('a', MODIFIER_IDS.floorIsLava, 1)];
    expect(soundsForUpdate(t, { ...base, plies: 1, events })).toEqual(['lava']);
    expect(soundsForUpdate(t, { ...base, plies: 1, events })).toEqual([]);
  });

  it('keeps hearing events on a silent board but plays nothing, so they never play later', () => {
    const t = createSoundTracker();
    soundsForUpdate(t, { ...base, plies: 0, events: [], silent: true });
    const events = [ev('a', MODIFIER_IDS.floorIsLava, 1)];
    expect(soundsForUpdate(t, { ...base, plies: 1, events, silent: true })).toEqual([]);
    expect(soundsForUpdate(t, { ...base, plies: 1, events })).toEqual([]);
  });

  it('warns of check only after a move, in the second slot when two events also sound', () => {
    const t = createSoundTracker();
    soundsForUpdate(t, { ...base, plies: 0, events: [] });
    const events = [ev('a', MODIFIER_IDS.youDied, 1), ev('b', MODIFIER_IDS.floorIsLava, 1)];
    expect(soundsForUpdate(t, { ...base, plies: 1, events, inCheck: true })).toEqual(['gong', 'check']);
    expect(soundsForUpdate(t, { ...base, plies: 1, events, inCheck: true })).toEqual([]);
    expect(soundsForUpdate(t, { ...base, plies: 2, events, inCheck: true, active: false })).toEqual([]);
  });

  it('lets cards sound again after going back in moves, as in a puzzle retry', () => {
    const t = createSoundTracker();
    soundsForUpdate(t, { ...base, plies: 0, events: [] });
    expect(soundsForUpdate(t, { ...base, plies: 3, events: [ev('a', MODIFIER_IDS.cordycepticSpread, 3)] })).toEqual(['squelch']);
    soundsForUpdate(t, { ...base, plies: 0, events: [] });
    expect(soundsForUpdate(t, { ...base, plies: 3, events: [ev('b', MODIFIER_IDS.cordycepticSpread, 3)] })).toEqual(['squelch']);
  });

  it('treats a new game in the same board like a fresh start', () => {
    const t = createSoundTracker();
    soundsForUpdate(t, { ...base, plies: 5, events: [] });
    const start = [ev('x', MODIFIER_IDS.smallCouncil, 0)];
    expect(soundsForUpdate(t, { ...base, gameId: 'g2', plies: 0, events: start })).toEqual([]);
  });

  it('keeps events the player may not see silent', () => {
    const t = createSoundTracker();
    soundsForUpdate(t, { ...base, plies: 0, events: [] });
    const hidden = (e: { modifierId: string }) => e.modifierId !== MODIFIER_IDS.fiftyFirstMoves;
    const events = [ev('a', MODIFIER_IDS.floorIsLava, 1), ev('b', MODIFIER_IDS.fiftyFirstMoves, 1)];
    expect(soundsForUpdate(t, { ...base, plies: 1, events, hidden })).toEqual(['fog']);
  });

  it('gives Jump Scare no scare sting', () => {
    expect(getEventSound(MODIFIER_IDS.jumpScare)).toBe('fog');
  });
});
