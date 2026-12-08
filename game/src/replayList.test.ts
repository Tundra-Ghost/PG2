import { describe, expect, it } from 'vitest';
import { REPLAY_VERSION, isMatchRecord, type MatchRecord } from '@pigeon-chess/game-core';
import { groupReplays, replayRow, runMatchTitle, shareLink, sharedReplayId } from './replayList';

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

  it('marks a game left until it expired as Abandoned', () => {
    const left = { status: 'abandoned' as const, actions: record().actions.slice(0, 2) };
    expect(replayRow(record({ ...left, winner: 'black' }), NOW)).toMatchObject({ result: 'Won · Abandoned', tone: 'won' });
    expect(replayRow(record({ ...left, winner: 'white' }), NOW).result).toBe('Lost · Abandoned');
    expect(replayRow(record({ ...left, kind: 'local', seat: null }), NOW).result).toBe('Bo won · Abandoned');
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

describe('groupReplays (Story runs)', () => {
  const story = (id: string, floor: number, at: string, extra: Partial<NonNullable<MatchRecord['story']>> = {}, runId = 'run-a') =>
    record({ id, kind: 'bot', seat: 'white', finishedAt: at, players: { white: 'Viktor', black: `Foe ${floor}` }, winner: 'white', story: { runId, tower: 2, floor, ...extra } });

  it('puts a run\'s matches in one entry, floor by floor, and sorts it by its newest match', () => {
    const entries = groupReplays([
      story('m3', 3, '2026-11-29T11:30:00.000Z'),
      record({ id: 'quick', finishedAt: '2026-11-29T11:00:00.000Z' }),
      story('m1', 1, '2026-11-29T10:00:00.000Z'),
      story('m2', 2, '2026-11-29T10:30:00.000Z'),
    ], NOW);
    expect(entries.map(e => e.t)).toEqual(['run', 'match']);
    const run = entries[0].t === 'run' ? entries[0].run : null;
    expect(run?.matches.map(m => m.id)).toEqual(['m1', 'm2', 'm3']);
    expect(run).toMatchObject({ title: 'Tower 2: The Clocktower', result: 'Not finished', tone: 'draw', meta: '3 floors · 30 min ago' });
  });

  it('shows the run\'s result: cleared, or lost', () => {
    const cleared = groupReplays([story('b', 12, '2026-11-29T11:00:00.000Z', { boss: true, end: 'cleared' }), story('a', 1, '2026-11-29T10:00:00.000Z')], NOW);
    expect(cleared[0].t === 'run' && cleared[0].run).toMatchObject({ result: 'Cleared', tone: 'won' });
    const lost = groupReplays([story('a', 4, '2026-11-29T10:00:00.000Z', { end: 'lost' })], NOW);
    expect(lost[0].t === 'run' && lost[0].run).toMatchObject({ result: 'Run lost', tone: 'lost', meta: '1 floor · 2 h ago' });
  });

  it('keeps two runs apart, and a replayed boss draw in play order', () => {
    const entries = groupReplays([
      story('x', 1, '2026-11-29T09:00:00.000Z', {}, 'run-b'),
      story('boss2', 12, '2026-11-29T11:00:00.000Z', { boss: true }),
      story('boss1', 12, '2026-11-29T10:50:00.000Z', { boss: true }),
    ], NOW);
    expect(entries).toHaveLength(2);
    const a = entries[0].t === 'run' ? entries[0].run : null;
    expect(a?.matches.map(m => m.id)).toEqual(['boss1', 'boss2']);
    expect(a?.meta.startsWith('1 floor')).toBe(true);
  });

  it('names a match by its floor inside the run', () => {
    expect(runMatchTitle(story('a', 3, '2026-11-29T10:00:00.000Z'))).toBe('Floor 3 · vs Foe 3');
    expect(runMatchTitle(story('b', 12, '2026-11-29T10:00:00.000Z', { boss: true }))).toBe('Boss · vs Foe 12');
    // An older save with no floor: just the opponent.
    expect(runMatchTitle(story('c', 3, '2026-11-29T10:00:00.000Z', { floor: undefined }))).toBe('vs Foe 3');
  });

  it('a record keeps its run tag; a record with a bad tag is dropped', () => {
    expect(isMatchRecord(story('a', 3, '2026-11-29T10:00:00.000Z', { end: 'cleared' }))).toBe(true);
    expect(isMatchRecord({ ...record(), story: { runId: '', tower: 1, floor: 1 } })).toBe(false);
    expect(isMatchRecord({ ...record(), story: { runId: 'r', tower: 1, floor: 1, end: 'maybe' } })).toBe(false);
  });
});
