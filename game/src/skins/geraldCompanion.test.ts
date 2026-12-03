import { describe, expect, it } from 'vitest';
import { DEFAULT_SKINS } from '../gameCoreLite';
import { GERALD_LOOKS, geraldSprite, matchSkins, replaySkins, sideOf } from './packs';

describe("Gerald's companion skins on the board", () => {
  it('each side carries its Gerald, and the sprite follows it', () => {
    expect(sideOf({ ...DEFAULT_SKINS, companion: 'goth' }).companion).toBe('goth');
    expect(sideOf(DEFAULT_SKINS).companion).toBeUndefined();
    expect(geraldSprite(undefined).key).toBe('gerald');
    expect(geraldSprite('corporate').key).toBe('gerald-corporate');
    expect(geraldSprite('goth').url).not.toBe(geraldSprite('corporate').url);
    expect(GERALD_LOOKS.map(l => l.id)).toEqual(['gerald', 'corporate', 'goth']);
  });

  it("online and in replays the other side's Gerald shows, unless opponents' skins are off", () => {
    const theirs = { ...DEFAULT_SKINS, companion: 'goth' as const };
    expect(matchSkins(DEFAULT_SKINS, 'white', { black: theirs }, true).black.companion).toBe('goth');
    expect(matchSkins(DEFAULT_SKINS, 'white', { black: theirs }, false).black.companion).toBeUndefined();
    expect(replaySkins(DEFAULT_SKINS, { black: theirs }, 'white', true).black.companion).toBe('goth');
  });
});
