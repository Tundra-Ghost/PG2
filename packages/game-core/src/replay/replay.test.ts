import { describe, expect, it } from 'vitest';
import '../modifiers';
import type { Color, Move } from '../engine/types';
import { isMatchRecord, REPLAY_VERSION, type MatchRecord, type ReplayAction } from './record';
import { replayFrames, replayWinner } from './replay';

const end = <T>(list: T[] | null): T => list![list!.length - 1];

const mv = (from: string, to: string, playerColor: Color): ReplayAction => ({
  t: 'move',
  move: { from, to, playerColor } as Move,
});
const NONE = { white: [], black: [] };
const FOOLS_MATE = [mv('f2', 'f3', 'white'), mv('e7', 'e5', 'black'), mv('g2', 'g4', 'white'), mv('d8', 'h4', 'black')];

describe('replayFrames', () => {
  it('gives one position per action, start first, and ends where the game ended', () => {
    const frames = replayFrames('r1', 1234, NONE, FOOLS_MATE)!;
    expect(frames).toHaveLength(5);
    expect(frames[0].moveHistory).toHaveLength(0);
    const last = frames[4];
    expect(last.status).toBe('checkmate');
    expect(replayWinner(last)).toBe('black');
  });

  it('plays the same game twice from the same record', () => {
    const mods = { white: ['MOD-A001'], black: [] };
    const a = replayFrames('r1', 99, mods, [mv('e2', 'e4', 'white')])!;
    const b = replayFrames('r1', 99, mods, [mv('e2', 'e4', 'white')])!;
    expect(a[1].activeModifiers.map(mod => mod.id)).toEqual(['MOD-A001']);
    expect(b[1].prngState).toBe(a[1].prngState);
    expect([...b[1].pieces.keys()]).toEqual([...a[1].pieces.keys()]);
  });

  it('replays resign, draw, flag and abandon endings', () => {
    const start = [mv('e2', 'e4', 'white')];
    expect(end(replayFrames('r', 1, NONE, [...start, { t: 'resign', color: 'black' }])).status).toBe('resigned');
    expect(end(replayFrames('r', 1, NONE, [...start, { t: 'draw' }])).status).toBe('draw');
    expect(end(replayFrames('r', 1, NONE, [...start, { t: 'flag', color: 'black' }])).status).toBe('timeout');
    const abandoned = end(replayFrames('r', 1, NONE, [...start, { t: 'abandon' }]));
    expect(abandoned.status).toBe('abandoned');
    expect(replayWinner(abandoned)).toBe('white');
  });

  it('refuses a record with an illegal action, an action after the end, or an unknown card', () => {
    expect(replayFrames('r', 1, NONE, [mv('e2', 'e5', 'white')])).toBeNull();
    expect(replayFrames('r', 1, NONE, [...FOOLS_MATE, mv('e2', 'e4', 'white')])).toBeNull();
    expect(replayFrames('r', 1, { white: ['NOT-A-CARD'], black: [] }, [])).toBeNull();
  });
});

describe('isMatchRecord', () => {
  const record: MatchRecord = {
    v: REPLAY_VERSION,
    id: 'abc',
    kind: 'bot',
    startedAt: '2026-11-29T10:00:00.000Z',
    finishedAt: '2026-11-29T10:05:00.000Z',
    players: { white: 'You', black: 'Chick' },
    seat: 'white',
    prngSeed: 5,
    modifiers: NONE,
    actions: FOOLS_MATE,
    status: 'checkmate',
    winner: 'black',
    timeControl: 'untimed',
    bot: 'chick',
  };

  it('accepts a good record and survives JSON', () => {
    expect(isMatchRecord(JSON.parse(JSON.stringify(record)))).toBe(true);
  });

  it('accepts a clock per action, and drops only a clock list of the wrong length or with bad times', () => {
    const clocks = FOOLS_MATE.map((_, i) => (i === 0 ? null : { white: 60_000 - i, black: 59_000 }));
    expect(isMatchRecord({ ...record, timeControl: 'bullet', clocks })).toBe(true);
    // A damaged clock list is dropped; the game itself is kept.
    const short = { ...record, clocks: clocks.slice(1) };
    expect(isMatchRecord(short)).toBe(true);
    expect(short.clocks).toBeUndefined();
    const negative = { ...record, clocks: clocks.map(() => ({ white: -1, black: 0 })) };
    expect(isMatchRecord(negative)).toBe(true);
    expect(negative.clocks).toBeUndefined();
  });

  it('drops other versions and broken fields', () => {
    expect(isMatchRecord({ ...record, v: 0 })).toBe(false);
    expect(isMatchRecord({ ...record, seat: 'red' })).toBe(false);
    expect(isMatchRecord({ ...record, actions: [{ t: 'warp' }] })).toBe(false);
    expect(isMatchRecord({ ...record, modifiers: { white: [1], black: [] } })).toBe(false);
    expect(isMatchRecord(null)).toBe(false);
  });
});

describe('Story Napkins in match records', () => {
  it('replays a played Napkin only when the record says Napkins were on', async () => {
    const { replayRecord } = await import('./replay');
    const { isMatchRecord } = await import('./record');
    const base = {
      v: REPLAY_VERSION, id: 'napkin-rec', kind: 'bot' as const, startedAt: '2026-12-05T10:00:00.000Z', finishedAt: '2026-12-05T10:05:00.000Z',
      players: { white: 'Viktor', black: 'Toby' }, seat: 'white' as const, prngSeed: 9,
      modifiers: { white: [], black: [] }, timeControl: 'untimed' as const, status: 'resigned' as const, winner: 'black' as const,
      actions: [{ t: 'napkin' as const, id: 'napkin:pep-talk', targets: ['e2' as const] }, { t: 'resign' as const, color: 'white' as const }],
    };
    expect(replayRecord(base as never)).toBeNull();
    const withTag = { ...base, napkins: { side: 'white' as const } };
    expect(replayRecord(withTag as never)?.frames[1].napkins?.played).toBe('napkin:pep-talk');
    expect(isMatchRecord({ ...withTag, napkins: { side: 'green' } })).toBe(false);
  });
});
