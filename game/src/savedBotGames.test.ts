import { describe, expect, it } from 'vitest';
import { chessEngine, getChickBotMove, MODIFIER_IDS, type GameState } from '@pigeon-chess/game-core';
import {
  MAX_SAVED_GAMES,
  SAVE_VERSION,
  findSavedDraft,
  findSavedGame,
  readSavedGames,
  removeSavedGame,
  saveClock,
  saveGame,
  savedRules,
  type SavedAction,
  type SavedBotGame,
} from './savedBotGames';
import { applyAction, rebuildMatch, startMatchState } from './savedBotReplay';

function memoryStore() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  };
}

function draftSave(id: string, updatedAt: string): SavedBotGame {
  return {
    v: SAVE_VERSION,
    id,
    bot: 'chick',
    mode: 'run',
    matchMode: 'story',
    startedAt: updatedAt,
    updatedAt,
    draft: { playerIds: ['MOD-B002'], botIds: [], turn: 'opponent', randomLocked: false, seed: 42, draws: 1 },
  };
}

/** Plays a bot-vs-bot game, logging each action the way the app does. */
function playLogged(start: GameState, plies: number): { state: GameState; actions: SavedAction[] } {
  let state = start;
  const actions: SavedAction[] = [];
  for (let i = 0; i < plies && state.status === 'active'; i++) {
    const move = getChickBotMove(state, state.turn);
    const action: SavedAction = move ? { t: 'move', move } : { t: 'shoo' };
    const next = applyAction(state, action);
    if (!next) break;
    actions.push(action);
    state = next;
  }
  return { state, actions };
}

function snapshot(state: GameState) {
  // Piece ids are fresh each build, so name pieces by where they stand instead.
  const names = new Map([...state.pieces.values()].map(p => [p.id, `${p.color}-${p.type}@${p.square}`]));
  // Captured pieces are gone from the board: number those by first appearance.
  let gone = 0;
  const hidden = JSON.stringify(state.modifierState).replace(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g,
    id => {
      if (!names.has(id)) names.set(id, `gone-${gone++}`);
      return names.get(id)!;
    },
  );
  return {
    hidden,
    events: state.eventHistory.map(event => JSON.stringify({ ...event, id: undefined })),
    id: state.id,
    turn: state.turn,
    status: state.status,
    prngState: state.prngState,
    pieces: [...state.pieces.values()].map(p => `${p.color}-${p.type}@${p.square}`).sort(),
    moves: state.moveHistory.map(record => `${record.move.from}${record.move.to}`),
    modifiers: state.activeModifiers.map(mod => `${mod.id}:${mod.sourceColor}`),
    tiles: [...state.tiles.entries()].map(([sq, tile]) => `${sq}:${JSON.stringify(tile)}`).sort(),
  };
}

describe('saved bot games', () => {
  it('rebuilds a modifier match exactly from its seed and actions', () => {
    const playerMods = [MODIFIER_IDS.gerald, MODIFIER_IDS.ventTiles];
    const botMods = [MODIFIER_IDS.berserker, MODIFIER_IDS.cordycepticSpread];
    const start = startMatchState('game-1', 12345, playerMods, botMods);
    const { state, actions } = playLogged(start, 40);
    expect(actions.length).toBeGreaterThan(10);

    const rebuilt = rebuildMatch('game-1', {
      prngSeed: 12345,
      playerModifierIds: playerMods,
      botModifierIds: botMods,
      actions,
    });
    expect(rebuilt).not.toBeNull();
    expect(snapshot(rebuilt!)).toEqual(snapshot(state));
  });

  it('rebuilds a game played as Black, with your cards on Black', () => {
    const playerMods = [MODIFIER_IDS.crabRave];
    const botMods = [MODIFIER_IDS.berserker];
    const start = startMatchState('black-1', 777, playerMods, botMods, [], 'black');
    expect(start.activeModifiers.find(m => m.id === MODIFIER_IDS.crabRave)?.sourceColor).toBe('black');
    const { state, actions } = playLogged(start, 30);
    const match = { prngSeed: 777, playerModifierIds: playerMods, botModifierIds: botMods, actions };
    const rebuilt = rebuildMatch('black-1', match, undefined, 'black');
    expect(rebuilt).not.toBeNull();
    expect(snapshot(rebuilt!)).toEqual(snapshot(state));
    // An old save with no colour is White's game: the cards would sit on the wrong side.
    const asWhite = rebuildMatch('black-1', match);
    expect(asWhite === null || snapshot(asWhite).modifiers.join() !== snapshot(state).modifiers.join()).toBe(true);
  });

  it('rebuilds a save with no rules versions under the rules in force when it started', () => {
    // A Three Of Them game saved before 8 Dec 2026: the Queen was a Royal Guard then (rules version 1).
    const match = {
      prngSeed: 9,
      playerModifierIds: [MODIFIER_IDS.threeKings],
      botModifierIds: [],
      actions: [{ t: 'move' as const, move: { from: 'd2' as const, to: 'd4' as const, playerColor: 'white' as const } }],
    };
    const old = rebuildMatch('three', match, '2026-12-05T10:00:00.000Z');
    expect(old?.pieces.get('d1')?.type).toBe('royal_guard');
    expect(old?.pieces.get('e3')?.type).toBe('royal_guard');
    // A save that records its versions plays them: today's rules keep the Queen.
    const now = rebuildMatch('three', { ...match, rules: { [MODIFIER_IDS.threeKings]: 2 } }, '2026-12-09T10:00:00.000Z');
    expect(now?.pieces.get('d1')?.type).toBe('queen');
  });

  it('rebuilds a match with a Ctrl+Z undo in its actions', () => {
    const mods = [MODIFIER_IDS.ctrlZ, MODIFIER_IDS.floorIsLava];
    const start = startMatchState('undo', 777, mods, []);
    const first = playLogged(start, 6);
    expect(applyAction(first.state, { t: 'undo' })).not.toBeNull();
    const undone = applyAction(first.state, { t: 'undo' })!;
    const after = playLogged(undone, 4);
    const actions = [...first.actions, { t: 'undo' as const }, ...after.actions];
    // A save keeps the rules it was played under, as App.tsx does.
    const match = { prngSeed: 777, playerModifierIds: mods, botModifierIds: [], ...savedRules(start, mods), actions };
    expect(match.rules?.[MODIFIER_IDS.ctrlZ]).toBe(2);
    const rebuilt = rebuildMatch('undo', match);
    expect(rebuilt).not.toBeNull();
    expect(snapshot(rebuilt!)).toEqual(snapshot(after.state));
    // A save from before rules version 2 records no versions: it still rebuilds, under version 1.
    const { rules: _rules, ...old } = match;
    expect(rebuildMatch('undo', old)).not.toBeNull();
    // A second undo in the log does not apply: the save is dropped, not played wrong.
    expect(rebuildMatch('undo', { ...match, actions: [...actions, { t: 'undo' }] })).toBeNull();
  });

  it('rebuilds a Sus match with the same disguised piece', () => {
    const mods = [MODIFIER_IDS.sus, MODIFIER_IDS.bigBeak];
    for (const seed of [1, 2, 3, 4, 5]) {
      const start = startMatchState('sus', seed, mods, [MODIFIER_IDS.sus]);
      const { state, actions } = playLogged(start, 20);
      const rebuilt = rebuildMatch('sus', { prngSeed: seed, playerModifierIds: mods, botModifierIds: [MODIFIER_IDS.sus], actions });
      expect(snapshot(rebuilt!)).toEqual(snapshot(state));
    }
  });

  it('saves, reloads and resumes a Spoiler Alert game (#233)', () => {
    const mods = [MODIFIER_IDS.spoilerAlert];
    for (const seed of [3, 9, 21]) {
      const start = startMatchState('spoiler', seed, mods, []);
      const first = playLogged(start, 16);
      expect(first.actions.length).toBeGreaterThan(8);
      expect(first.actions.some(a => a.t === 'move' && a.move.spoiler !== undefined)).toBe(true);
      // Save and reload: the actions go through JSON and every piece gets a fresh id.
      const saved = JSON.parse(JSON.stringify({ prngSeed: seed, playerModifierIds: mods, botModifierIds: [], actions: first.actions }));
      const rebuilt = rebuildMatch('spoiler', saved);
      expect(rebuilt).not.toBeNull();
      expect(snapshot(rebuilt!)).toEqual(snapshot(first.state));
      // Resume: play on from the reloaded game, then reload that save too.
      const more = playLogged(rebuilt!, 10);
      expect(more.actions.length).toBeGreaterThan(0);
      const all = JSON.parse(JSON.stringify([...first.actions, ...more.actions]));
      const again = rebuildMatch('spoiler', { prngSeed: seed, playerModifierIds: mods, botModifierIds: [], actions: all });
      expect(again).not.toBeNull();
      expect(snapshot(again!)).toEqual(snapshot(more.state));
    }
  });

  it('survives a trip through JSON', () => {
    const start = startMatchState('game-2', 7, [], []);
    const { state, actions } = playLogged(start, 12);
    const match = JSON.parse(JSON.stringify({ prngSeed: 7, playerModifierIds: [], botModifierIds: [], actions }));
    expect(snapshot(rebuildMatch('game-2', match)!)).toEqual(snapshot(state));
  });

  it('drops a save whose actions no longer apply', () => {
    const bad: SavedAction[] = [{ t: 'move', move: { from: 'e2', to: 'e5', playerColor: 'white' } }];
    expect(rebuildMatch('x', { prngSeed: 1, playerModifierIds: [], botModifierIds: [], actions: bad })).toBeNull();
  });

  it('drops a save that drafted a card this build does not have', () => {
    expect(rebuildMatch('x', { prngSeed: 1, playerModifierIds: ['MOD-Z999'], botModifierIds: [], actions: [] })).toBeNull();
  });

  it('starts from the plain opening when nothing was drafted', () => {
    const state = startMatchState('plain', 99, [], []);
    expect(state.id).toBe('plain');
    expect(state.prngSeed).toBe(99);
    expect(state.pieces.size).toBe(chessEngine.getInitialState().pieces.size);
  });

  it('keeps the newest saves first and at most twenty', () => {
    const store = memoryStore();
    const evicted: string[] = [];
    for (let i = 0; i < MAX_SAVED_GAMES + 5; i++) {
      evicted.push(...saveGame(draftSave(`g${i}`, new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString()), store).map(g => g.id));
    }
    expect(evicted).toEqual(['g0', 'g1', 'g2', 'g3', 'g4']);
    const games = readSavedGames(store);
    expect(games).toHaveLength(MAX_SAVED_GAMES);
    expect(games[0].id).toBe(`g${MAX_SAVED_GAMES + 4}`);
    expect(games.some(game => game.id === 'g0')).toBe(false);
  });

  it('replaces a save with the same id and removes one', () => {
    const store = memoryStore();
    saveGame(draftSave('a', '2026-01-01T00:00:00.000Z'), store);
    saveGame(draftSave('b', '2026-01-02T00:00:00.000Z'), store);
    saveGame({ ...draftSave('a', '2026-01-03T00:00:00.000Z'), bot: 'magnus' }, store);
    expect(readSavedGames(store).map(game => game.id)).toEqual(['a', 'b']);
    expect(findSavedGame('a', store)?.bot).toBe('magnus');
    removeSavedGame('a', store);
    expect(readSavedGames(store).map(game => game.id)).toEqual(['b']);
  });

  it('keeps an Egg game', () => {
    const store = memoryStore();
    saveGame({ ...draftSave('egg', '2026-01-01T00:00:00.000Z'), bot: 'egg' }, store);
    expect(findSavedGame('egg', store)?.bot).toBe('egg');
  });

  it('drops saves from an older version and junk without crashing', () => {
    const store = memoryStore();
    const old = { ...draftSave('old', '2026-01-01T00:00:00.000Z'), v: 0 };
    const good = draftSave('good', '2026-01-01T00:00:00.000Z');
    store.setItem('pigeon-chess-bot-games', JSON.stringify([old, good, null, 'x', { v: SAVE_VERSION }]));
    expect(readSavedGames(store).map(game => game.id)).toEqual(['good']);
    store.setItem('pigeon-chess-bot-games', '{not json');
    expect(readSavedGames(store)).toEqual([]);
  });
});

describe('reopening a left draft (#141)', () => {
  it('finds the saved draft under the id, and nothing once it is a match or gone', () => {
    const store = memoryStore();
    saveGame(draftSave('d1', '2026-01-01T00:00:00.000Z'), store);
    expect(findSavedDraft('d1', store)?.draft?.playerIds).toEqual(['MOD-B002']);
    expect(findSavedDraft(null, store)).toBeNull();
    expect(findSavedDraft('missing', store)).toBeNull();
    const started = { ...draftSave('d1', '2026-01-01T00:00:01.000Z'), match: { playerModifierIds: [], botModifierIds: [], actions: [] } } as unknown as SavedBotGame;
    saveGame(started, store);
    expect(findSavedDraft('d1', store)).toBeNull();
  });
});

describe('saved chess clock (#312)', () => {
  function matchSave(id: string): SavedBotGame {
    return {
      ...draftSave(id, '2026-01-01T00:00:00.000Z'),
      draft: undefined,
      match: { prngSeed: 1, playerModifierIds: [], botModifierIds: [], actions: [] },
    };
  }

  it('keeps the clock with the match and updates it alone', () => {
    const store = memoryStore();
    saveGame(matchSave('m'), store);
    saveClock('m', { control: 'blitz', remaining: { white: 171_000, black: 190_000 } }, store);
    expect(findSavedGame('m', store)?.match?.clock).toEqual({ control: 'blitz', remaining: { white: 171_000, black: 190_000 } });
    // A draft has no match yet, so there is no clock to save.
    saveGame(draftSave('d', '2026-01-01T00:00:00.000Z'), store);
    saveClock('d', { control: 'blitz', remaining: { white: 1, black: 1 } }, store);
    expect(findSavedGame('d', store)?.match).toBeUndefined();
  });

  it('drops a save with a broken clock, and keeps one with none', () => {
    const store = memoryStore();
    const bad = { ...matchSave('bad'), match: { ...matchSave('bad').match!, clock: { control: 'blitz', remaining: { white: -5, black: 'x' } } } };
    store.setItem('pigeon-chess-bot-games', JSON.stringify([bad, matchSave('plain')]));
    expect(readSavedGames(store).map(game => game.id)).toEqual(['plain']);
  });
  it('rebuilds the relics and Trinkets the player brought', () => {
    const rebuilt = rebuildMatch('trk', { prngSeed: 5, playerModifierIds: [], botModifierIds: [], actions: [], relics: ['trinket:warm_up'] });
    expect(rebuilt?.relics?.white).toEqual(['trinket:warm_up']);
  });
});
