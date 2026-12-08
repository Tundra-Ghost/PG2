import { describe, expect, it } from 'vitest';
import { MODIFIER_IDS, REPLAY_VERSION, type Color, type MatchRecord, type Move, type ReplayAction } from '@pigeon-chess/game-core';
import { buildReplayView, clockAt, resultLine } from './replayView';

const mv = (from: string, to: string, playerColor: Color): ReplayAction => ({ t: 'move', move: { from, to, playerColor } as Move });

function record(overrides: Partial<MatchRecord> = {}): MatchRecord {
  return {
    v: REPLAY_VERSION,
    id: 'r1',
    kind: 'online',
    startedAt: '2026-11-29T10:00:00.000Z',
    finishedAt: '2026-11-29T10:05:00.000Z',
    players: { white: 'Ada', black: 'Bo' },
    seat: 'white',
    prngSeed: 3,
    modifiers: { white: [], black: [] },
    actions: [mv('f2', 'f3', 'white'), mv('e7', 'e5', 'black'), mv('g2', 'g4', 'white'), mv('d8', 'h4', 'black')],
    status: 'checkmate',
    winner: 'black',
    timeControl: 'untimed',
    ...overrides,
  };
}

describe('buildReplayView', () => {
  it('has a step per action with move numbers, sides and notation', () => {
    const view = buildReplayView(record())!;
    expect(view.frames).toHaveLength(5);
    expect(view.steps.map(s => [s.moveNumber, s.side])).toEqual([[1, 'white'], [1, 'black'], [2, 'white'], [2, 'black']]);
    expect(view.steps[3].label).toMatch(/Qh4/);
    expect(resultLine(record(), view.frames[4])).toBe('Bo won by checkmate');
    expect(resultLine(record({ players: { white: 'Guest', black: 'Guest' } }), view.frames[4])).toBe('Guest (Black) won by checkmate');
    // A game left until it expired ends at the last move, marked as abandoned.
    expect(resultLine(record({ status: 'abandoned', winner: 'black' }), view.frames[2])).toBe('Abandoned: Ada stopped playing, so Bo won.');
    // Without the leaver's name, only the winner is named.
    expect(resultLine(record({ status: 'abandoned', winner: 'black', players: { white: '', black: 'Bo' } }), view.frames[2])).toBe('Abandoned: Bo was given the win.');
  });

  it('names the cards an old game plays under older rules; a game under today\'s rules has none', () => {
    expect(buildReplayView(record())!.olderRules).toEqual([]);
    const cursed = { modifiers: { white: [MODIFIER_IDS.youDied], black: [] }, actions: [mv('e2', 'e4', 'white'), { t: 'resign' as const, color: 'black' as const }], status: 'resigned' as const, winner: 'white' as const };
    expect(buildReplayView(record(cursed))!.olderRules).toEqual(['YOU DIED']);
    expect(buildReplayView(record({ ...cursed, finishedAt: '2026-12-05T10:00:00.000Z' }))!.olderRules).toEqual([]);
  });

  it('shows the seat view, and the full view only for Reveal all', () => {
    // Dark and Scared hides enemy pieces outside your sight.
    const fog = record({ modifiers: { white: [MODIFIER_IDS.darkAndScared], black: [] }, actions: [mv('e2', 'e4', 'white'), { t: 'resign', color: 'black' }], status: 'resigned', winner: 'white' });
    const view = buildReplayView(fog)!;
    expect(view.seatFrames).not.toBeNull();
    const full = view.frames[0].pieces.size;
    expect(view.seatFrames![0].pieces.size).toBeLessThan(full);
    expect(view.fullSteps[view.fullSteps.length - 1].label).toBe('Resigns');
  });

  it('has no seat view for a local game', () => {
    expect(buildReplayView(record({ seat: null }))!.seatFrames).toBeNull();
  });

  it('refuses a record this build cannot play', () => {
    expect(buildReplayView(record({ actions: [mv('e2', 'e5', 'white')] }))).toBeNull();
  });
});

describe('clockAt', () => {
  it('gives the clocks kept after each action, and none at the start or for replays without clocks', () => {
    const clocks = [null, { white: 59_000, black: 55_000 }];
    const full = { white: 60_000, black: 60_000 };
    // The start, and an action before the clock ran, show the full time.
    expect(clockAt({ clocks, timeControl: 'bullet' }, 0)).toEqual(full);
    expect(clockAt({ clocks, timeControl: 'bullet' }, 1)).toEqual(full);
    expect(clockAt({ clocks, timeControl: 'bullet' }, 2)).toEqual({ white: 59_000, black: 55_000 });
    expect(clockAt({ timeControl: 'bullet' }, 2)).toBeNull();
  });
});
