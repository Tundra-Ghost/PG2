import { fastForwardRun, type TowerId } from '@pigeon-chess/game-core';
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
 */
export type DevStoryJump = { tower: TowerId; to: 'open' | 'boss' | number };

export function parseDevStoryJump(value: string | null): DevStoryJump | null {
  const match = value?.trim().toLowerCase().match(/^([1-5])(?::(boss|\d{1,2}))?$/);
  if (!match) return null;
  const tower = Number(match[1]) as TowerId;
  const to = !match[2] ? 'open' : match[2] === 'boss' ? 'boss' : Number(match[2]);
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
  console.info(`[dev] Story jump: Tower ${jump.tower}${jump.to === 'open' ? ' open' : jump.to === 'boss' ? ', before the boss' : `, floor ${jump.to} next`}.`);
  return pathFor('story', appBase(url.pathname)) + url.search + url.hash;
}
