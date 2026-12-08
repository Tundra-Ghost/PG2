/**
 * Dev builds only: `?dev2v1=win` or `?dev2v1=lose` on the 2v1 screen ends the running game as a
 * friends win or a bot win, so the result splash can be checked. The server refuses it unless it
 * runs with dev tools (`pnpm dev:server`). Production builds pass `dev` false, so this is always null.
 */
export type Dev2v1Outcome = 'win' | 'lose';

export function dev2v1Outcome(search: string, dev: boolean): Dev2v1Outcome | null {
  if (!dev) return null;
  const value = new URLSearchParams(search).get('dev2v1')?.trim().toLowerCase();
  return value === 'win' || value === 'lose' ? value : null;
}
