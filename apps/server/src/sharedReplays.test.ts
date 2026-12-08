import { describe, expect, it } from 'vitest';
import { REPLAY_VERSION, type MatchRecord } from '@pigeon-chess/game-core';
import { createReplaySharing, MAX_SHARED_BYTES, SHARES_PER_HOUR, sharedReplayIdFor } from './sharedReplays';
import { MemoryReplays } from './store';

function record(overrides: Partial<MatchRecord> = {}): MatchRecord {
  return {
    v: REPLAY_VERSION,
    id: 'local-1234567',
    kind: 'bot',
    startedAt: '2026-11-29T10:00:00.000Z',
    finishedAt: '2026-11-29T11:00:00.000Z',
    players: { white: 'Ada', black: 'Chick' },
    seat: 'white',
    prngSeed: 7,
    modifiers: { white: [], black: [] },
    actions: [
      { t: 'move', move: { from: 'f2', to: 'f3', playerColor: 'white' } },
      { t: 'move', move: { from: 'e7', to: 'e5', playerColor: 'black' } },
      { t: 'move', move: { from: 'g2', to: 'g4', playerColor: 'white' } },
      { t: 'move', move: { from: 'd8', to: 'h4', playerColor: 'black' } },
    ],
    status: 'checkmate',
    winner: 'black',
    timeControl: 'untimed',
    ...overrides,
  };
}

describe('shared bot, local and Story replays', () => {
  it('keeps a shared game under a new id that anyone can open, with no seat', () => {
    const replays = new MemoryReplays();
    const res = createReplaySharing(replays).share(record(), '1.2.3.4');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.id).toMatch(/^[A-Za-z0-9_-]{8,40}$/);
    expect(replays.get(res.id)).toMatchObject({ id: res.id, kind: 'bot', seat: null, players: { white: 'Ada', black: 'Chick' } });
  });

  it('the same game shared twice, from either seat, gets the same link and does not count again', () => {
    const replays = new MemoryReplays();
    const sharing = createReplaySharing(replays);
    const first = sharing.share(record(), 'ip');
    for (let i = 0; i < SHARES_PER_HOUR + 5; i += 1) expect(sharing.share(record({ seat: 'black' }), 'ip')).toEqual(first);
    expect(sharedReplayIdFor(record())).toBe(sharedReplayIdFor(record({ id: 'other-id-123', seat: null })));
    expect(sharedReplayIdFor(record())).not.toBe(sharedReplayIdFor(record({ prngSeed: 8 })));
  });

  it('limits new shares per player per hour', () => {
    let now = 0;
    const sharing = createReplaySharing(new MemoryReplays(), () => now);
    for (let i = 0; i < SHARES_PER_HOUR; i += 1) expect(sharing.share(record({ prngSeed: 100 + i }), 'ip').ok).toBe(true);
    expect(sharing.share(record({ prngSeed: 1 }), 'ip')).toEqual({ ok: false, reason: 'Too many shares. Try again in an hour.' });
    expect(sharing.share(record({ prngSeed: 1 }), 'other-ip').ok).toBe(true);
    now += 60 * 60 * 1000 + 1;
    expect(sharing.share(record({ prngSeed: 2 }), 'ip').ok).toBe(true);
  });

  it('refuses online games, junk, and games that do not play back', () => {
    const sharing = createReplaySharing(new MemoryReplays());
    expect(sharing.share(record({ kind: 'online' }), 'ip').ok).toBe(false);
    expect(sharing.share({ hello: 1 }, 'ip').ok).toBe(false);
    expect(sharing.share(null, 'ip').ok).toBe(false);
    const illegal = record({ actions: [{ t: 'move', move: { from: 'e2', to: 'e6', playerColor: 'white' } }] });
    expect(sharing.share(illegal, 'ip')).toEqual({ ok: false, reason: 'That replay could not be played back.' });
  });

  it('keeps only what a watcher needs: no seat, no extra fields, no Story run id', () => {
    const replays = new MemoryReplays();
    const sent = { ...record({ story: { runId: 'run-of-player-42', tower: 2, floor: 3 } }), accountId: 'u_123', device: 'dev-abc' };
    const res = createReplaySharing(replays).share(sent, 'ip');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const kept = replays.get(res.id)!;
    expect(kept.seat).toBeNull();
    expect(kept.story).toEqual({ runId: 'shared', tower: 2, floor: 3 });
    expect(JSON.stringify(kept)).not.toMatch(/u_123|dev-abc|run-of-player-42|local-1234567/);
    // Extra fields do not change the link either.
    expect(sharedReplayIdFor(sent as MatchRecord)).toBe(sharedReplayIdFor(record({ story: { runId: 'other', tower: 2, floor: 3 } })));
  });

  it('refuses a record that is too big', () => {
    const big = record({ players: { white: 'x'.repeat(MAX_SHARED_BYTES), black: 'Chick' } });
    expect(createReplaySharing(new MemoryReplays()).share(big, 'ip')).toEqual({ ok: false, reason: 'That replay is too long to share.' });
  });

  it('says so when the disk is too full to keep it', () => {
    const full = { save: () => { throw new Error('disk nearly full'); }, get: () => null };
    expect(createReplaySharing(full).share(record(), 'ip').ok).toBe(false);
  });
});
