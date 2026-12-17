import { afterEach, describe, expect, it, vi } from 'vitest';
import { audio } from '../../sfx';
import { getSoundOptions } from '../../sound';
import { effectOutput, effectsHidden } from '../../effectsBus';
import { pluck } from './bells';

vi.mock('../../sfx', () => ({ audio: vi.fn() }));
vi.mock('../../effectsBus', () => ({ effectOutput: vi.fn(), effectsHidden: vi.fn() }));
vi.mock('../../sound', () => ({ getSoundOptions: vi.fn() }));
afterEach(() => vi.resetAllMocks());

describe('Brass comb', () => {
  it.each([
    [false, 1, false],
    [true, 0, false],
    [true, 1, true],
  ] as const)(
    'obeys enabled=%s, volume=%s, hidden=%s before opening audio',
    (sfxEnabled, sfxVolume, hidden) => {
      vi.mocked(getSoundOptions).mockReturnValue({ sfxEnabled, sfxVolume, bgmVolume: 0, bgmEnabled: false });
      vi.mocked(effectsHidden).mockReturnValue(hidden);
      pluck('f7');
      expect(audio).not.toHaveBeenCalled();
    },
  );

  it('rings once through the shared effects output and stops all partials under a second', () => {
    vi.mocked(getSoundOptions).mockReturnValue({
      sfxEnabled: true,
      sfxVolume: 0.5,
      bgmVolume: 0,
      bgmEnabled: false,
    });
    const connect = vi.fn(),
      stop = vi.fn(),
      linearRampToValueAtTime = vi.fn();
    const output = {} as GainNode;
    const ctx = {
      currentTime: 4,
      createOscillator: () => ({ frequency: { value: 0 }, connect, stop, start: vi.fn() }),
      createGain: () => ({
        connect,
        gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime, exponentialRampToValueAtTime: vi.fn() },
      }),
    };
    vi.mocked(audio).mockReturnValue(ctx as unknown as AudioContext);
    vi.mocked(effectOutput).mockReturnValue(output);
    pluck('f7');
    expect(effectOutput).toHaveBeenCalledWith(ctx);
    expect(connect).toHaveBeenCalledWith(output);
    expect(linearRampToValueAtTime).toHaveBeenCalledWith(0.065, 4.004);
    expect(stop).toHaveBeenCalledTimes(4);
    expect(stop.mock.calls.every(([t]) => t > 4 && t < 5)).toBe(true);
  });
});
