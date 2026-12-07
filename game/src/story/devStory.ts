import { fastForwardRun, RARE_NAPKIN_UNLOCKS, snapshotRunPools, type TowerId } from '@pigeon-chess/game-core';
import { appBase, pathFor } from '../routes';
import { newRun, readStorySave, writeStorySave, type StorySave } from './storySave';
import { setDevLongCards } from './devLongCards';

/**
 * Dev builds only (main.tsx loads this file only when `import.meta.env.DEV`):
 * a playtest shortcut to any Tower floor or boss, so testers never hand-edit
 * the save. Opens the Story screen afterwards.
 *
 *   ?story=5        Towers 1 to 4 cleared, Tower 5 open, no run started
 *   ?story=5:boss   a Tower 5 run standing just before the boss
 *   ?story=3:7      a Tower 3 run with floor 7's nodes next
 *
 * Add `:shop` to give the run the Story run shop (Boons, Napkins, House Rules)
 * while it is still off for players (`SHOP_LIVE`), so its screens can be checked:
 *
 *   ?story=1:shop     a new Tower 1 run with the shop, at the starting pick
 *   ?story=3:7:shop   a Tower 3 run with the shop, floor 7's nodes next
 *   ?story=1:roost    a Tower 1 run with the shop, standing in the Roost (Boon shelf)
 *   ?story=1:cart     a Tower 1 run with the shop, at the Bread Cart after a Tough Match
 *
 * Add `:long` at the very end to show every opponent with the longest-named cards, for the map
 * caption check (story/devLongCards.ts): `?story=4:9:shop:long`.
 */
export type DevStoryJump = { tower: TowerId; to: 'open' | 'start' | 'boss' | 'roost' | 'cart' | number; shop?: boolean };

/** A jump with an optional `:long` at the very end (the worst-case map cards, devLongCards.ts). */
export function parseDevStoryFlags(value: string | null): { jump: DevStoryJump | null; long: boolean } {
  const raw = (value ?? '').trim();
  const long = /:long$/i.test(raw);
  return { jump: parseDevStoryJump(raw.replace(/:long$/i, '')), long };
}

export function parseDevStoryJump(value: string | null): DevStoryJump | null {
  const match = value?.trim().toLowerCase().match(/^([1-5])(?::(boss|roost|cart|\d{1,2}|shop))?(:shop)?$/);
  if (!match) return null;
  const tower = Number(match[1]) as TowerId;
  if (match[2] === 'shop') return match[3] ? null : { tower, to: 'start', shop: true };
  // The shop stops always have the shop on.
  if (match[2] === 'roost' || match[2] === 'cart') return { tower, to: match[2], shop: true };
  const to = !match[2] ? 'open' : match[2] === 'boss' ? 'boss' : Number(match[2]);
  if (match[3] && (to === 'open' || to === 0)) return null;
  return { tower, to: to === 0 ? 'open' : to, ...(match[3] ? { shop: true } : {}) };
}

/** The save for a jump: the Towers before it cleared, and the run (if any) played forward. */
export function devStorySave(save: StorySave, jump: DevStoryJump): StorySave {
  const before = ([1, 2, 3, 4] as TowerId[]).filter(t => t < jump.tower);
  const towerRuns = { ...save.towerRuns };
  for (const t of before) towerRuns[t] = Math.max(1, towerRuns[t] ?? 0);
  const base: StorySave = {
    ...save,
    record: null,
    checked: undefined,
    cleared: [...new Set([...save.cleared, ...before])].sort() as TowerId[],
    runsFinished: Math.max(save.runsFinished, before.length),
    towerRuns,
  };
  if (jump.to === 'open') return base;
  // Every built Boon, Napkin (Rares too) and House Rule, as if the shop were live.
  const shop = jump.shop || jump.to === 'roost' || jump.to === 'cart';
  const withShop = (s: StorySave): StorySave => (shop ? { ...s, record: { ...s.record!, ...snapshotRunPools(RARE_NAPKIN_UNLOCKS.map(u => u.id), true) } } : s);
  if (jump.to === 'roost' || jump.to === 'cart') {
    // Some maps have no Roost or Tough Match on the way: try fresh runs until one stops there.
    let last: StorySave | null = null;
    for (let tries = 0; tries < 40; tries++) {
      const started = withShop(newRun(base, jump.tower));
      const { record, session } = fastForwardRun(started.record!, jump.to);
      last = { ...started, record };
      if (session.pending.t === jump.to) return last;
    }
    return last!;
  }
  const started = withShop(newRun(base, jump.tower));
  if (jump.to === 'start') return started;
  return { ...started, record: fastForwardRun(started.record!, jump.to).record };
}

/**
 * Applies `?story=` once. Returns the Story screen's address without the flag:
 * main.tsx loads it fresh, since the app reads its first screen on load.
 */
export function applyDevStoryJump(): string | null {
  const url = new URL(window.location.href);
  const { jump, long } = parseDevStoryFlags(url.searchParams.get('story'));
  if (!jump) return null;
  // Every jump sets the flag, so a later jump without `:long` turns it off again.
  setDevLongCards(long);
  writeStorySave(devStorySave(readStorySave(), jump));
  url.searchParams.delete('story');
  console.info(`[dev] Story jump: Tower ${jump.tower}${jump.to === 'open' ? ' open' : jump.to === 'start' ? ', new run' : jump.to === 'boss' ? ', before the boss' : jump.to === 'roost' ? ', in the Roost' : jump.to === 'cart' ? ', at the Bread Cart' : `, floor ${jump.to} next`}${jump.shop ? ', with the run shop' : ''}.`);
  return pathFor('story', appBase(url.pathname)) + url.search + url.hash;
}
