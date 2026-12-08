import { afterEach, describe, expect, it, vi } from 'vitest';
import { MODIFIER_IDS, modifierOfTheWeek } from '../gameCoreLite';
import { fetchWeeklyCard, localWeeklyCard, resetServerClock, serverNowMs } from './weeklyCard';

afterEach(() => {
  vi.unstubAllGlobals();
  resetServerClock();
});

describe('Modifier of the Week on the client', () => {
  it("guesses from this device's clock until the server answers", () => {
    const at = Date.parse('2026-12-09T12:00:00.000Z');
    expect(localWeeklyCard(at)?.id).toBe(modifierOfTheWeek(at));
    expect(localWeeklyCard(at)?.name).toBeTruthy();
  });

  it("takes the server's card, and ignores an answer that is not a card", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ week: 1, card: MODIFIER_IDS.crabRave }))));
    expect(await fetchWeeklyCard()).toEqual({ id: MODIFIER_IDS.crabRave, name: 'Crab Rave' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ card: MODIFIER_IDS.crabRave, ends: '2026-12-14T00:00:00.000Z' }))));
    expect((await fetchWeeklyCard())?.ends).toBe('2026-12-14T00:00:00.000Z');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ card: 'MOD-NOPE' }))));
    expect(await fetchWeeklyCard()).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    expect(await fetchWeeklyCard()).toBeNull();
  });

  it("uses the server's clock for the week, so a wrong device clock sees the same card", async () => {
    const serverNow = Date.now() + 3 * 24 * 60 * 60 * 1000;
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ card: modifierOfTheWeek(serverNow), now: new Date(serverNow).toISOString() }))));
    await fetchWeeklyCard();
    expect(Math.abs(serverNowMs() - serverNow)).toBeLessThan(1000);
    expect(localWeeklyCard()?.id).toBe(modifierOfTheWeek(serverNow));
  });

  it('ignores a server time that is days off', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ card: MODIFIER_IDS.crabRave, now: '1999-01-01T00:00:00.000Z' }))));
    await fetchWeeklyCard();
    expect(Math.abs(serverNowMs() - Date.now())).toBeLessThan(1000);
  });
});
