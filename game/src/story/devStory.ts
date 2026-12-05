import { fastForwardRun, snapshotRunPools, type TowerId } from '@pigeon-chess/game-core';
import { appBase, pathFor } from '../routes';
import { newRun, readStorySave, writeStorySave, type StorySave } from './storySave';

/**
 * Dev builds only (main.tsx loads this file only when `import.meta.env.DEV`):
 * a playtest shortcut to any Tower floor or boss, so testers never hand-edit
 * the save. Opens the Story screen afterwards.
 *
 *   ?story=5        Towers 1 to 4 cleared, Tower 5 open, no run started
 *   ?story=5:boss   a Tower 5 run standing just before the boss
 *   ?story=3:7      a Tower 3 run with floor 7's nodes next
 *   ?story=1:roost  a Tower 1 run with the shop on, standing in the Roost (Boon shelf)
 *   ?story=1:cart   a Tower 1 run with the shop on, at the Bread Cart after a Tough Match
 *
 * The shop jumps turn the run's shop pools on even while SHOP_LIVE is off, so
 * the Boon and Napkin screens can be checked before they ship.
 */
export type DevStoryJump = { tower: TowerId; to: 'open' | 'boss' | 'roost' | 'cart' | number };

export function parseDevStoryJump(value: string | null): DevStoryJump | null {
  const match = value?.trim().toLowerCase().match(/^([1-5])(?::(boss|roost|cart|\d{1,2}))?$/);
  if (!match) return null;
  const tower = Number(match[1]) as TowerId;
  const to = !match[2] ? 'open' : match[2] === 'boss' || match[2] === 'roost' || match[2] === 'cart' ? match[2] : Number(match[2]);
  return { tower, to: to === 0 ? 'open' : to };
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
  if (jump.to === 'roost' || jump.to === 'cart') {
    // Some maps have no Roost or Tough Match on the way: try fresh runs until one stops there.
    let last: StorySave | null = null;
    for (let tries = 0; tries < 40; tries++) {
      const started = newRun(base, jump.tower);
      const { record, session } = fastForwardRun({ ...started.record!, ...snapshotRunPools([], true) }, jump.to);
      last = { ...started, record };
      if (session.pending.t === jump.to) return last;
    }
    return last!;
  }
  const started = newRun(base, jump.tower);
  return { ...started, record: fastForwardRun(started.record!, jump.to).record };
}

/**
 * Applies `?story=` once. Returns the Story screen's address without the flag:
 * main.tsx loads it fresh, since the app reads its first screen on load.
 */
export function applyDevStoryJump(): string | null {
  const url = new URL(window.location.href);
  const jump = parseDevStoryJump(url.searchParams.get('story'));
  if (!jump) return null;
  writeStorySave(devStorySave(readStorySave(), jump));
  url.searchParams.delete('story');
  const where = jump.to === 'open' ? ' open' : jump.to === 'boss' ? ', before the boss' : typeof jump.to === 'string' ? `, at the ${jump.to === 'roost' ? 'Roost' : 'Bread Cart'}` : `, floor ${jump.to} next`;
  console.info(`[dev] Story jump: Tower ${jump.tower}${where}.`);
  return pathFor('story', appBase(url.pathname)) + url.search + url.hash;
}
