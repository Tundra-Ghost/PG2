import { describe, expect, it } from 'vitest';
import { chessEngine, getChickBotMove, replayFrames, type GameState } from '@pigeon-chess/game-core';
import { MAX_PINS, MAX_REPLAYS, MAX_STORY_REPLAYS, findReplay, keptWithoutPin, pinReplay, readPins, markReplayFetched, needsReplay, readReplays, recordFinishedGame, removeReplay, saveReplay, type FinishedLocalGame } from './replays';
import type { SavedAction } from './savedBotGames';
import { applyAction, startMatchState } from './savedBotReplay';

function memoryStore(limit = Infinity) {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (value.length > limit) throw new Error('QuotaExceededError');
      data.set(key, value);
    },
    data,
  };
}

/** Plays bot against bot until the game ends, logging actions the way the app does. */
function playToEnd(seed: number): { state: GameState; actions: SavedAction[] } {
  let state = startMatchState('game-1', seed, [], []);
  const actions: SavedAction[] = [];
  for (let ply = 0; ply < 300 && state.status === 'active'; ply += 1) {
    const move = getChickBotMove(state, state.turn);
    if (!move) break;
    const action: SavedAction = { t: 'move', move };
    state = applyAction(state, action)!;
    actions.push(action);
  }
  if (state.status === 'active') {
    const action: SavedAction = { t: 'flag', color: state.turn };
    state = applyAction(state, action)!;
    actions.push(action);
  }
  return { state, actions };
}

function finished(overrides: Partial<FinishedLocalGame> = {}): FinishedLocalGame {
  const { state, actions } = playToEnd(7);
  return {
    kind: 'bot',
    state,
    actions,
    startedAt: '2026-11-29T10:00:00.000Z',
    finishedAt: '2026-11-29T10:10:00.000Z',
    players: { white: 'Ada', black: 'Chick' },
    modifiers: { white: [], black: [] },
    timeControl: 'untimed',
    bot: 'chick',
    ...overrides,
  };
}

describe('recordFinishedGame', () => {
  it('records a finished bot game that replays to the same end', () => {
    const played = playToEnd(7);
    const game = finished(played);
    const record = recordFinishedGame(game)!;
    expect(record).toMatchObject({ id: 'game-1', kind: 'bot', seat: 'white', bot: 'chick' });
    expect(record.status).toBe(game.state.status);
    const frames = replayFrames(record.id, record.prngSeed, record.modifiers, record.actions)!;
    expect(frames).toHaveLength(record.actions.length + 1);
    expect(frames[frames.length - 1].status).toBe(game.state.status);
    expect(frames[frames.length - 1].moveHistory.length).toBe(played.state.moveHistory.length);
  });

  it("keeps a named Story opponent's fixed Quirk, so the replay starts like the match", () => {
    const quirk = 'quirk:yeet_side_arm';
    for (const seat of ['white', 'black'] as const) {
      const live = startMatchState('story-q', 99, [], [], ['bent-pawn'], seat, [quirk]);
      const other = seat === 'white' ? 'black' : 'white';
      const record = recordFinishedGame(finished({ seat, relics: ['bent-pawn'], opponentRelics: [quirk] }))!;
      expect(record.relics).toEqual({ [seat]: ['bent-pawn'], [other]: [quirk] });
      const frames = replayFrames('story-q', 99, record.modifiers, [], record.relics)!;
      expect(frames[0].relics).toEqual(live.relics);
    }
    // No opponent Quirk: nothing extra is kept.
    expect(recordFinishedGame(finished({ relics: ['bent-pawn'] }))!.relics).toEqual({ white: ['bent-pawn'] });
    expect(recordFinishedGame(finished())!.relics).toBeUndefined();
  });

  it('gives a local game no seat, and skips a game still running or with no action', () => {
    expect(recordFinishedGame(finished({ kind: 'local', bot: undefined }))!.seat).toBeNull();
    const start = chessEngine.beginTurn(chessEngine.getInitialState());
    expect(recordFinishedGame(finished({ state: start }))).toBeNull();
    expect(recordFinishedGame(finished({ actions: [] }))).toBeNull();
  });

  it('keeps the skin packs the player had on both sides (#245)', () => {
    const skins = { pieces: 'pigeon', board: 'park', move: 'feathers' } as const;
    expect(recordFinishedGame(finished({ skins }))!.skins).toEqual({ white: skins, black: skins });
    expect(recordFinishedGame(finished({}))!.skins).toBeUndefined();
  });
});

describe('replay store', () => {
  const record = recordFinishedGame(finished())!;

  it('saves, finds, replaces and removes', () => {
    const store = memoryStore();
    saveReplay(record, store);
    saveReplay({ ...record, players: { white: 'Ada', black: 'Pigeon' } }, store);
    expect(readReplays(store)).toHaveLength(1);
    expect(findReplay('game-1', store)!.players.black).toBe('Pigeon');
    expect(removeReplay('game-1', store)).toEqual([]);
  });

  it('keeps the newest MAX_REPLAYS and drops broken entries', () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_REPLAYS + 3; i += 1) {
      saveReplay({ ...record, id: `g${i}`, finishedAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString() }, store);
    }
    const kept = readReplays(store);
    expect(kept).toHaveLength(MAX_REPLAYS);
    expect(kept[0].id).toBe(`g${MAX_REPLAYS + 2}`);
    store.data.set('pigeon-chess-replays', JSON.stringify([{ v: 99 }, record]));
    expect(readReplays(store).map(r => r.id)).toEqual(['game-1']);
  });

  it('Story matches have their own room: a long run never pushes out other games', () => {
    const store = memoryStore();
    const at = (i: number) => new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString();
    for (let i = 0; i < 5; i += 1) saveReplay({ ...record, id: `bot${i}`, finishedAt: at(i) }, store);
    const story = { runId: 'run-1', tower: 5 };
    for (let i = 0; i < MAX_STORY_REPLAYS + 4; i += 1) saveReplay({ ...record, id: `s${i}`, finishedAt: at(100 + i), story: { ...story, floor: i + 1 } }, store);
    const kept = readReplays(store);
    expect(kept.filter(r => r.id.startsWith('bot'))).toHaveLength(5);
    expect(kept.filter(r => r.story)).toHaveLength(MAX_STORY_REPLAYS);
    // The oldest Story matches went, not the bot games.
    expect(kept.some(r => r.id === 's0')).toBe(false);
  });

  it('a pinned replay is never pruned; pins cap at MAX_PINS and go with a removed replay', () => {
    const store = memoryStore();
    const at = (i: number) => new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString();
    saveReplay({ ...record, id: 'keep', finishedAt: at(0) }, store);
    expect(pinReplay('keep', true, store)).toBeNull();
    for (let i = 1; i <= MAX_REPLAYS + 5; i += 1) saveReplay({ ...record, id: `g${i}`, finishedAt: at(i) }, store);
    const kept = readReplays(store);
    expect(kept.some(r => r.id === 'keep')).toBe(true);
    expect(kept.filter(r => r.id !== 'keep')).toHaveLength(MAX_REPLAYS);
    for (let i = 1; i < MAX_PINS; i += 1) expect(pinReplay(`g${i + 20}`, true, store)).toBeNull();
    expect(pinReplay('g45', true, store)).toMatch(/up to 20/);
    expect(pinReplay('keep', false, store)).toBeNull();
    expect(pinReplay('g45', true, store)).toBeNull();
    removeReplay('g45', store);
    expect(readPins(store)).not.toContain('g45');
  });

  it('pins for replays that are gone never fill the cap', () => {
    const store = memoryStore();
    const at = (i: number) => new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString();
    for (let i = 0; i < MAX_PINS; i += 1) {
      saveReplay({ ...record, id: `p${i}`, finishedAt: at(i) }, store);
      expect(pinReplay(`p${i}`, true, store)).toBeNull();
    }
    // Match history reset (or a full store) clears the replays but not the pins key.
    store.data.set('pigeon-chess-replays', '[]');
    saveReplay({ ...record, id: 'new', finishedAt: at(99) }, store);
    expect(pinReplay('new', true, store)).toBeNull();
    expect(readPins(store)).toEqual(['new']);
  });

  it('knows when an unpinned replay would be pruned (for the notice)', () => {
    const store = memoryStore();
    const at = (i: number) => new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString();
    saveReplay({ ...record, id: 'old', finishedAt: at(0) }, store);
    pinReplay('old', true, store);
    expect(keptWithoutPin('old', store)).toBe(true);
    for (let i = 1; i <= MAX_REPLAYS; i += 1) saveReplay({ ...record, id: `g${i}`, finishedAt: at(i) }, store);
    expect(keptWithoutPin('old', store)).toBe(false);
  });

  it('a Story run is pruned whole, never cut part-way', () => {
    const store = memoryStore();
    const at = (i: number) => new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString();
    // Two runs of 40 matches: only the newer one fits in MAX_STORY_REPLAYS (60).
    for (let run = 0; run < 2; run += 1) {
      for (let i = 0; i < 40; i += 1) saveReplay({ ...record, id: `r${run}m${i}`, finishedAt: at(run * 100 + i), story: { runId: `run-${run}`, tower: 5, floor: i + 1 } }, store);
    }
    const kept = readReplays(store);
    expect(kept.filter(r => r.story?.runId === 'run-1')).toHaveLength(40);
    expect(kept.filter(r => r.story?.runId === 'run-0')).toHaveLength(0);
  });

  it('a full store keeps pinned replays and drops the oldest unpinned', () => {
    const size = JSON.stringify([record]).length;
    const store = memoryStore(size * 2 + 10);
    saveReplay({ ...record, id: 'old', finishedAt: '2026-01-01T00:00:00.000Z' }, store);
    pinReplay('old', true, store);
    saveReplay({ ...record, id: 'b', finishedAt: '2026-01-02T00:00:00.000Z' }, store);
    saveReplay({ ...record, id: 'c', finishedAt: '2026-01-03T00:00:00.000Z' }, store);
    expect(readReplays(store).map(r => r.id).sort()).toEqual(['c', 'old']);
  });

  it('drops the oldest when storage is full instead of failing', () => {
    const size = JSON.stringify([record]).length;
    const store = memoryStore(size * 2 + 10);
    saveReplay({ ...record, id: 'a', finishedAt: '2026-01-01T00:00:00.000Z' }, store);
    saveReplay({ ...record, id: 'b', finishedAt: '2026-01-02T00:00:00.000Z' }, store);
    saveReplay({ ...record, id: 'c', finishedAt: '2026-01-03T00:00:00.000Z' }, store);
    expect(readReplays(store).map(r => r.id)).toEqual(['c', 'b']);
  });

  it('fetches an online replay once, even after it is removed', () => {
    const store = memoryStore();
    expect(needsReplay('r1', store)).toBe(true);
    saveReplay({ ...record, id: 'r1', kind: 'online' }, store);
    markReplayFetched('r1', store);
    removeReplay('r1', store);
    expect(needsReplay('r1', store)).toBe(false);
  });
});
