import { afterEach, describe, expect, it, vi } from 'vitest';
import { MODIFIER_IDS, modifierOfTheWeek } from '../gameCoreLite';
import { fetchWeeklyCard, localWeeklyCard } from './weeklyCard';

afterEach(() => vi.unstubAllGlobals());

describe('Modifier of the Week on the client', () => {
  it("guesses from this device's clock until the server answers", () => {
    const at = Date.parse('2026-12-09T12:00:00.000Z');
    expect(localWeeklyCard(at)?.id).toBe(modifierOfTheWeek(at));
    expect(localWeeklyCard(at)?.name).toBeTruthy();
  });

  it("takes the server's card, and ignores an answer that is not a card", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ week: 1, card: MODIFIER_IDS.crabRave }))));
    expect(await fetchWeeklyCard()).toEqual({ id: MODIFIER_IDS.crabRave, name: 'Crab Rave' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ card: 'MOD-NOPE' }))));
    expect(await fetchWeeklyCard()).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    expect(await fetchWeeklyCard()).toBeNull();
  });
});
