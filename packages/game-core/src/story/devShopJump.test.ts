import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { fastForwardRun } from './devJump';
import { snapshotRunPools, SHOP_RUN_VERSION } from './shopPools';
import type { RunRecord } from './session';

const implemented = modifierRegistry.getAll().map(def => def.id);
const record = (seed: number): RunRecord => ({ version: SHOP_RUN_VERSION, id: `dev-${seed}`, tower: 1, seed, teachingMap: false, bonuses: {}, implemented, ...snapshotRunPools([], true), actions: [] });

describe('dev shop jumps', () => {
  it('stops in the Roost with Boons on the shelf', () => {
    const { session } = fastForwardRun(record(11), 'roost');
    expect(session.pending.t).toBe('roost');
    if (session.pending.t === 'roost') expect(session.pending.stock.boons?.length).toBeGreaterThan(0);
  });

  it('stops at the Bread Cart after a Tough Match', () => {
    const { session } = fastForwardRun(record(11), 'cart');
    expect(session.pending.t).toBe('cart');
  });
});
