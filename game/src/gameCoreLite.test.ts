import { describe, expect, it } from 'vitest';
import { LIVE_MODIFIER_COUNT, MODIFIER_IDS } from './gameCoreLite';
import { modifierRegistry } from '../../packages/game-core/src/modifiers/registry';

describe('gameCoreLite (#243)', () => {
  it('loads no modifier rules, so the menu stays small', () => {
    expect(MODIFIER_IDS.speedrun).toBeTruthy();
    expect(modifierRegistry.getAll()).toHaveLength(0);
  });

  it('shares one registry with game-core and counts the same built cards', async () => {
    const core = await import('@pigeon-chess/game-core');
    expect(core.modifierRegistry).toBe(modifierRegistry);
    expect(LIVE_MODIFIER_COUNT).toBe(core.modifierRegistry.getAll().length);
  });
});
