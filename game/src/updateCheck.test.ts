import { afterEach, describe, expect, it, vi } from 'vitest';
import { getChickBotMove, type GameState } from '@pigeon-chess/game-core';
import {
  fetchLiveBuild,
  isNewBuild,
  markUpdateReady,
  onBeforeUpdateReload,
  onUpdateReady,
  reloadAllowedNow,
  reloadHold,
  resetUpdateState,
  saveAndReload,
  setReloadGate,
  updateReady,
  updatePromptAllowed,
  versionUrl,
} from './updateCheck';
import { SAVE_VERSION, findSavedGame, saveClock, saveGame, type SavedAction } from './savedBotGames';
import { applyAction, rebuildMatch, startMatchState } from './savedBotReplay';

const LOCAL = { version: '0.2026.12.02.1', commit: 'aaaaaaa', builtAt: '2026-12-02T10:00:00Z' };

function memoryStore() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

afterEach(() => {
  resetUpdateState();
  setReloadGate(() => true);
});

describe('new build check', () => {
  it('cache-busts the version file under the game folder', () => {
    expect(versionUrl('/play/', 123)).toBe('/play/version.json?t=123');
  });

  it('spots a different live build only', () => {
    expect(isNewBuild(LOCAL, LOCAL)).toBe(false);
    expect(isNewBuild({ ...LOCAL, version: '0.2026.12.02.2', commit: 'bbbbbbb' }, LOCAL)).toBe(true);
    expect(isNewBuild({ version: '0.0.0-dev', commit: 'unknown' }, LOCAL)).toBe(false);
    expect(isNewBuild('<html>', LOCAL)).toBe(false);
    expect(isNewBuild(null, LOCAL)).toBe(false);
  });

  it('never asks from a dev build', () => {
    const dev = { version: '0.0.0-dev', commit: 'unknown', builtAt: '' };
    expect(isNewBuild({ ...LOCAL, commit: 'bbbbbbb' }, dev)).toBe(false);
  });

  it('reads the live build without the cache, and shrugs off failures', async () => {
    const fetchFn = vi.fn(async () => ({ ok: true, json: async () => LOCAL }));
    expect(await fetchLiveBuild('/play/version.json?t=1', fetchFn)).toEqual(LOCAL);
    expect(fetchFn).toHaveBeenCalledWith('/play/version.json?t=1', { cache: 'no-store' });
    expect(await fetchLiveBuild('x', async () => ({ ok: false, json: async () => LOCAL }))).toBeNull();
    expect(await fetchLiveBuild('x', async () => { throw new Error('offline'); })).toBeNull();
    expect(await fetchLiveBuild('x', async () => ({ ok: true, json: async () => ({ nope: 1 }) }))).toBeNull();
  });

  it('tells listeners once', () => {
    const heard = vi.fn();
    onUpdateReady(heard);
    markUpdateReady();
    markUpdateReady();
    expect(updateReady()).toBe(true);
    expect(heard).toHaveBeenCalledTimes(1);
  });
});

describe('when a reload may happen', () => {
  const base = { screen: 'game', matchActive: true, matchSaved: true, story: false };

  it('reloads a saved bot match, menus, replays and online screens', () => {
    expect(reloadHold(base)).toBeNull();
    for (const screen of ['menu', 'replay', 'replays', 'online', 'team', 'draft', 'story']) {
      expect(reloadHold({ ...base, screen, matchSaved: false })).toBeNull();
    }
    expect(reloadHold({ ...base, matchActive: false })).toBeNull();
  });

  it('reloads a saved Story match, finished or not; it reopens from its save', () => {
    expect(reloadHold({ ...base, story: true })).toBeNull();
    expect(reloadHold({ ...base, matchActive: false, story: true })).toBeNull();
  });

  it('waits for a match without a save to end', () => {
    expect(reloadHold({ ...base, matchSaved: false })).toBe('match');
    // An unsaved Story match is recorded when the player leaves the board, so even a finished one waits.
    expect(reloadHold({ ...base, story: true, matchSaved: false })).toBe('match');
    expect(reloadHold({ ...base, matchActive: false, story: true, matchSaved: false })).toBe('match');
  });

  it('lets a missing code file wait behind the same gate', () => {
    setReloadGate(() => false);
    expect(reloadAllowedNow()).toBe(false);
    setReloadGate(() => { throw new Error('boom'); });
    expect(reloadAllowedNow()).toBe(true);
  });
});

describe('save, then reload', () => {
  it('runs every saver before reloading, even if one fails', () => {
    const order: string[] = [];
    onBeforeUpdateReload(() => order.push('clock'));
    onBeforeUpdateReload(() => { throw new Error('full'); });
    const off = onBeforeUpdateReload(() => order.push('gone'));
    off();
    onBeforeUpdateReload(() => order.push('tab'));
    const failed = saveAndReload(() => order.push('reload'));
    expect(failed).toBe(1);
    expect(order).toEqual(['clock', 'tab', 'reload']);
  });

  it('resumes the same bot game, clock included, after the reload', () => {
    const store = memoryStore();
    const id = 'update-1';
    let state: GameState = startMatchState(id, 4242, [], []);
    const actions: SavedAction[] = [];
    for (let ply = 0; ply < 6; ply++) {
      const move = getChickBotMove(state, state.turn);
      expect(move).toBeTruthy();
      const next = applyAction(state, { t: 'move', move: move! });
      expect(next).not.toBeNull();
      state = next!;
      actions.push({ t: 'move', move: move! });
    }
    const match = { prngSeed: 4242, playerModifierIds: [], botModifierIds: [], actions };
    saveGame({ v: SAVE_VERSION, id, bot: 'chick', mode: 'quick', matchMode: 'quick', startedAt: 'a', updatedAt: 'b', match }, store);

    // The clock is saved by the update saver just before the reload.
    const remaining = { white: 41_500, black: 52_250 };
    onBeforeUpdateReload(() => saveClock(id, { control: 'blitz', remaining }, store));
    const reload = vi.fn();
    saveAndReload(reload);
    expect(reload).toHaveBeenCalledOnce();

    // After the reload: the save is there, rebuilds to the same position, with the clock.
    const save = findSavedGame(id, store);
    expect(save?.match?.clock).toEqual({ control: 'blitz', remaining });
    const rebuilt = rebuildMatch(id, save!.match!);
    expect(rebuilt?.status).toBe('active');
    expect(rebuilt?.board).toEqual(state.board);
    expect(rebuilt?.turn).toBe(state.turn);
    expect(rebuilt?.moveHistory.length).toBe(6);
  });
});

describe('updatePromptAllowed', () => {
  it('shows the update pop-up on the main menu only', () => {
    expect(updatePromptAllowed('menu')).toBe(true);
    for (const screen of ['game', 'team', 'online', 'draft', 'story', 'botselect', 'friends', 'replay']) {
      expect(updatePromptAllowed(screen)).toBe(false);
    }
  });
});
