import { afterEach, expect, it, vi } from 'vitest';
import { apiCall, fetchAccountFeatures, wakeServer } from './account';
import { reportUsage } from './usage';
import { fetchWeeklyCard, localWeeklyCard } from './weeklyCard';

vi.mock('../portable', () => ({ portable: true }));
afterEach(() => { vi.unstubAllGlobals(); });

it('starts a guest playtest without server probes, account calls or telemetry', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  reportUsage('visit');
  expect(await wakeServer()).toBe(false);
  expect(await fetchAccountFeatures()).toMatchObject({ discord: false, email: false });
  expect(await fetchWeeklyCard()).toEqual(localWeeklyCard());
  await expect(apiCall('/api/profile')).rejects.toThrow('offline');
  expect(fetch).not.toHaveBeenCalled();
});
