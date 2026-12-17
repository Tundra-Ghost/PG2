import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crossing, duration, playCrossing, playSeat, punch, route } from './NightLineScore';
import { audio } from '../../sfx';
import { getSoundOptions } from '../../sound';
import { ring, noiseHit } from './textures';

vi.mock('../../sfx', () => ({ audio: vi.fn() }));
vi.mock('../../sound', () => ({ getSoundOptions: vi.fn() }));
vi.mock('./textures', () => ({ ring: vi.fn(), noiseHit: vi.fn() }));

describe('Night Line', () => {
  it('punches the odd seats up, even seats down and first seat again', () => {
    const stops = [1, 3, 5, 4, 2, 1];
    expect(stops.reduce(punch, 0)).toBe(6);
    for (let i = 0; i < stops.length; i++) {
      for (const seat of [1, 2, 3, 4, 5]) {
        if (seat !== stops[i]) expect(punch(i, seat)).toBe(seat === 1 ? 1 : 0);
      }
    }
    expect([5, 1, 3, 1, 3, 5, 4, 2, 1].reduce(punch, 0)).toBe(6);
    expect(punch(6, 5)).toBe(6);
  });
  it('plays the phrase back before the answer, with every note inside the crossing', () => {
    expect(crossing.slice(0, route.length).map(({ seat }) => seat)).toEqual(route);
    let last = 0;
    for (const { time, seat } of crossing) {
      expect(time).toBeGreaterThan(last);
      expect(time + 0.68).toBeLessThan(duration);
      expect(seat).toBeGreaterThanOrEqual(1);
      expect(seat).toBeLessThanOrEqual(5);
      last = time;
    }
  });

  const settings = { sfxEnabled: true, sfxVolume: 0.65, bgmEnabled: false, bgmVolume: 0 };
  beforeEach(() => {
    vi.stubGlobal('document', { hidden: false });
    vi.mocked(getSoundOptions).mockReturnValue(settings);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it('makes no audio context while hidden, muted or at zero volume', () => {
    for (const values of [{ sfxEnabled: false }, { sfxVolume: 0 }]) {
      vi.mocked(getSoundOptions).mockReturnValue({ ...settings, ...values });
      playSeat(2);
      expect(playCrossing()).toBeUndefined();
    }
    vi.mocked(getSoundOptions).mockReturnValue(settings);
    vi.stubGlobal('document', { hidden: true });
    playSeat(3);
    expect(playCrossing()).toBeUndefined();
    expect(audio).not.toHaveBeenCalled();
  });
  it('works with no Web Audio support', () => {
    vi.mocked(audio).mockReturnValue(null);
    playSeat(5);
    expect(playCrossing()).toBeUndefined();
    expect(ring).not.toHaveBeenCalled();
  });
  it('routes the whole crossing through a private branch that can be cut without muting the game', () => {
    const stage = { connect: vi.fn(), disconnect: vi.fn() };
    const bus = { connect: vi.fn(), disconnect: vi.fn() };
    const ctx = {
      currentTime: 100,
      destination: {},
      createGain: vi.fn().mockReturnValueOnce(bus).mockReturnValueOnce(stage),
    };
    vi.mocked(audio).mockReturnValue(ctx as unknown as AudioContext);
    playSeat(1);
    expect(ring).toHaveBeenCalledTimes(3);
    expect(vi.mocked(ring).mock.calls[0][1]).toBe(bus);
    vi.mocked(ring).mockClear();
    const stop = playCrossing();
    expect(stage.connect).toHaveBeenCalledWith(bus);
    expect(ring).toHaveBeenCalled();
    expect(noiseHit).toHaveBeenCalled();
    for (const [, out, at, length, volume] of [
      ...vi.mocked(ring).mock.calls,
      ...vi.mocked(noiseHit).mock.calls,
    ]) {
      expect(out).toBe(stage);
      expect(at + length).toBeLessThan(ctx.currentTime + duration);
      expect(volume).toBeGreaterThan(0);
      expect(volume).toBeLessThan(0.1);
    }
    stop?.();
    expect(stage.disconnect).toHaveBeenCalledOnce();
    expect(bus.disconnect).not.toHaveBeenCalled();
  });
});
