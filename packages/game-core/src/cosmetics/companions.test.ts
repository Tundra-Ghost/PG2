import { describe, expect, it } from 'vitest';
import { normalizeSkins, sameSkins, DEFAULT_SKINS } from './skins';
import { emptyProgression, normalizeProgression, ownedItems, ownedSkins } from '../collection/save';
import { getItem, storyClearRewards, tabOf } from '../collection/catalog';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { newSession, recordContext, WAS_THERE_WON_FLAG, type RunRecord } from '../story/session';
import { GOTH_GERALD_ID, storyRunRewards } from '../story/verify';

describe("Gerald's companion skins (tower-5.md section 11)", () => {
  it('a skin choice keeps a known companion and drops plain Gerald and junk', () => {
    expect(normalizeSkins({ companion: 'goth' }).companion).toBe('goth');
    expect('companion' in normalizeSkins({ companion: 'gerald' })).toBe(false);
    expect('companion' in normalizeSkins({ companion: 'disco' })).toBe(false);
    expect(sameSkins(DEFAULT_SKINS, { ...DEFAULT_SKINS, companion: 'corporate' })).toBe(false);
    expect(sameSkins(DEFAULT_SKINS, normalizeSkins({ companion: 'gerald' }))).toBe(true);
  });

  it('Coo-rporate Gerald comes with the Tower 5 clear; Goth Gerald from the Pigeon Who Was There', () => {
    expect(storyClearRewards(5)).toContain('companion:gerald_corporate');
    expect(getItem('companion:gerald_goth')?.source).toMatchObject({ type: 'story', ref: 'was_there_win' });
    for (const id of ['companion:gerald_corporate', 'companion:gerald_goth']) expect(tabOf(getItem(id)!)).toBe('pigeons');
  });

  it('only an owner wears one (the server checks the choice)', () => {
    const choice = { ...DEFAULT_SKINS, companion: 'goth' as const };
    expect(ownedSkins(choice, ownedItems(emptyProgression(), {})).companion).toBeUndefined();
    const save = { ...emptyProgression(), found: { 'companion:gerald_goth': '2026-12-03T00:00:00Z' } };
    expect(ownedSkins(choice, ownedItems(save, {})).companion).toBe('goth');
  });

  it('a browser may report both, like Tower clear items (guests carry them into an account)', () => {
    const from = normalizeProgression({ found: { 'companion:gerald_goth': '2026-12-03T00:00:00Z', 'companion:gerald_corporate': '2026-12-03T00:00:00Z' } }, { trusted: false });
    expect(Object.keys(from.found).sort()).toEqual(['companion:gerald_corporate', 'companion:gerald_goth']);
  });

  it('the server gives Goth Gerald when a run that beat the Pigeon Who Was There ends', () => {
    const record: RunRecord = { version: 2, id: 'g', tower: 5, seed: 7, teachingMap: false, bonuses: {}, implemented: modifierRegistry.getAll().map(d => d.id), actions: [] };
    const session = newSession(record, recordContext(record));
    const over = (flags: string[]) => ({ matches: [], session: { ...session, pending: { t: 'over' as const }, run: { ...session.run, status: 'lost' as const, flags } } });
    expect(storyRunRewards(record, over([WAS_THERE_WON_FLAG]), []).end?.items).toContain(GOTH_GERALD_ID);
    expect(storyRunRewards(record, over([]), []).end?.items).not.toContain(GOTH_GERALD_ID);
  });
});

