import { describe, expect, it } from 'vitest';
import { REPLAY_VERSION, type MatchRecord } from '@pigeon-chess/game-core';
import { replayRow, shareLink, sharedReplayId } from './replayList';

const NOW = Date.parse('2026-11-29T12:00:00.000Z');

function record(overrides: Partial<MatchRecord> = {}): MatchRecord {
  return {
    v: REPLAY_VERSION,
    id: 'AbCdEfGh12345678',
    kind: 'online',
    startedAt: '2026-11-29T10:00:00.000Z',
    finishedAt: '2026-11-29T11:00:00.000Z',
    players: { white: 'Ada', black: 'Bo' },
    seat: 'black',
    prngSeed: 1,
    modifiers: { white: ['MOD-C015'], black: [] },
    actions: [
      { t: 'move', move: { from: 'e2', to: 'e4', playerColor: 'white' } },
      { t: 'move', move: { from: 'e7', to: 'e5', playerColor: 'black' } },
      { t: 'resign', color: 'white' },
    ],
    status: 'resigned',
    winner: 'black',
    timeControl: 'untimed',
    ...overrides,
  };
}

describe('replayRow', () => {
  it('reads from your seat: opponent, result, kind, age, moves and cards', () => {
    const row = replayRow(record(), NOW);
    expect(row).toMatchObject({ title: 'vs Ada', result: 'Won', tone: 'won', shareable: true });
    expect(row.meta).toBe('Online · 1 h ago · 2 moves');
    expect(row.modifiers).toBe('Ctrl+Z');
  });

  it('shows a loss, a draw, and a seatless game by its winner', () => {
    expect(replayRow(record({ winner: 'white' }), NOW).result).toBe('Lost');
    expect(replayRow(record({ winner: 'draw', status: 'draw' }), NOW).result).toBe('Draw');
    const local = replayRow(record({ kind: 'local', seat: null }), NOW);
    expect(local).toMatchObject({ title: 'Ada vs Bo', result: 'Bo won', shareable: false });
    expect(replayRow(record({ modifiers: { white: [], black: [] } }), NOW).modifiers).toBeNull();
  });
});

describe('share links', () => {
  it('builds a link under the game folder and reads the id back', () => {
    const link = shareLink(record(), '/play/', 'https://pigeonchess.app');
    expect(link).toBe('https://pigeonchess.app/play/replay?id=AbCdEfGh12345678');
    expect(sharedReplayId(new URL(link).search)).toBe('AbCdEfGh12345678');
  });

  it('ignores a missing or malformed id', () => {
    expect(sharedReplayId('')).toBeNull();
    expect(sharedReplayId('?id=../x')).toBeNull();
    expect(sharedReplayId('?id=short')).toBeNull();
  });
});
