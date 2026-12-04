import { describe, expect, it, vi } from 'vitest';
import { claimSettingsCorner, hasSettingsOpener, openSettings, setSettingsOpener, settingsCornerClaims, subscribeSettingsCorner } from './settingsCorner';

describe('settings corner', () => {
  it('opens Settings through the opener the app set', () => {
    setSettingsOpener(null);
    expect(hasSettingsOpener()).toBe(false);
    openSettings();
    const open = vi.fn();
    setSettingsOpener(open);
    expect(hasSettingsOpener()).toBe(true);
    openSettings();
    expect(open).toHaveBeenCalledTimes(1);
    setSettingsOpener(null);
  });

  it('a screen with its own button takes the corner until it lets go', () => {
    const seen = vi.fn();
    const stop = subscribeSettingsCorner(seen);
    expect(settingsCornerClaims()).toBe(0);
    const releaseA = claimSettingsCorner();
    const releaseB = claimSettingsCorner();
    expect(settingsCornerClaims()).toBe(2);
    releaseA();
    releaseA();
    expect(settingsCornerClaims()).toBe(1);
    releaseB();
    expect(settingsCornerClaims()).toBe(0);
    expect(seen).toHaveBeenCalledTimes(4);
    stop();
  });
});
