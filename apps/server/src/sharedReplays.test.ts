import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPLAY_VERSION, type MatchRecord } from '@pigeon-chess/game-core';
import { createReplaySharing, MAX_NAME, MAX_SHARED_ACTIONS, MAX_SHARED_BYTES, SHARES_PER_DAY, SHARES_PER_HOUR, SharedReplayFiles, shareLimitKey, sharedReplayIdFor } from './sharedReplays';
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
    expect(sharing.share(record({ prngSeed: 1 }), 'ip')).toEqual({ ok: false, reason: 'Too many shares. Try again later.' });
    expect(sharing.share(record({ prngSeed: 1 }), 'other-ip').ok).toBe(true);
    now += 60 * 60 * 1000 + 1;
    expect(sharing.share(record({ prngSeed: 2 }), 'ip').ok).toBe(true);
  });

  it('limits new shares per player per day, and counts an IPv6 /64 as one player', () => {
    let now = 0;
    const sharing = createReplaySharing(new MemoryReplays(), () => now);
    let seed = 1000;
    for (let hour = 0; hour * SHARES_PER_HOUR < SHARES_PER_DAY; hour += 1) {
      for (let i = 0; i < SHARES_PER_HOUR && hour * SHARES_PER_HOUR + i < SHARES_PER_DAY; i += 1) {
        expect(sharing.share(record({ prngSeed: seed++ }), `2001:db8:1:2::${i}`).ok).toBe(true);
      }
      now += 60 * 60 * 1000 + 1;
    }
    expect(sharing.share(record({ prngSeed: seed++ }), '2001:db8:1:2:ffff::9').ok).toBe(false);
    expect(shareLimitKey('2001:db8:1:2:3:4:5:6')).toBe('2001:db8:1:2::/64');
    expect(shareLimitKey('::ffff:1.2.3.4')).toBe('1.2.3.4');
    // Every way of writing one /64 is one key; a different /64 is another.
    expect(shareLimitKey('2001:db8:0:0::1')).toBe(shareLimitKey('2001:db8::1'));
    expect(shareLimitKey('2001:0db8:0000:0000:0:0:0:1')).toBe(shareLimitKey('2001:db8::1'));
    expect(shareLimitKey('2001:db8::3:4:5:6:7')).not.toBe(shareLimitKey('2001:db8::1'));
  });

  it('refuses a made-up result: the game must play back to the end the record claims', () => {
    const sharing = createReplaySharing(new MemoryReplays());
    expect(sharing.share(record({ winner: 'white' }), 'ip')).toEqual({ ok: false, reason: 'That replay could not be played back.' });
    expect(sharing.share(record({ status: 'resigned' }), 'ip').ok).toBe(false);
    // Unfinished: one move, claimed as a checkmate.
    expect(sharing.share(record({ actions: record().actions.slice(0, 1) }), 'ip').ok).toBe(false);
  });

  it('a refused game uses one share the first time, then is refused again for free', () => {
    let now = 0;
    const sharing = createReplaySharing(new MemoryReplays(), () => now);
    for (let i = 0; i < SHARES_PER_HOUR + 3; i += 1) expect(sharing.share(record({ winner: 'white' }), 'ip').ok).toBe(false);
    for (let i = 0; i < SHARES_PER_HOUR - 1; i += 1) expect(sharing.share(record({ prngSeed: 500 + i }), 'ip').ok).toBe(true);
    expect(sharing.share(record({ prngSeed: 999 }), 'ip').ok).toBe(false);
  });

  it('cuts long names and refuses very long games', () => {
    const replays = new MemoryReplays();
    const res = createReplaySharing(replays).share(record({ players: { white: 'W'.repeat(500), black: 'Chick' } }), 'ip');
    expect(res.ok).toBe(true);
    if (res.ok) expect(replays.get(res.id)!.players.white).toHaveLength(MAX_NAME);
    const long = record({ actions: Array.from({ length: MAX_SHARED_ACTIONS + 1 }, () => ({ t: 'shoo' as const })) });
    expect(createReplaySharing(new MemoryReplays()).share(long, 'ip')).toEqual({ ok: false, reason: 'That replay is too long to share.' });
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
    const big = record({ bot: 'x'.repeat(MAX_SHARED_BYTES) });
    expect(createReplaySharing(new MemoryReplays()).share(big, 'ip')).toEqual({ ok: false, reason: 'That replay is too long to share.' });
  });

  it('says so when the disk is too full to keep it', () => {
    const full = { save: () => { throw new Error('disk nearly full'); }, get: () => null };
    expect(createReplaySharing(full).share(record(), 'ip').ok).toBe(false);
  });
});

describe('shared replay files', () => {
  it('keep their own folder and budget: the oldest shared games go, nothing else', () => {
    const dir = mkdtempSync(join(tmpdir(), 'shared-'));
    try {
      const sizeOf = Buffer.byteLength(JSON.stringify({ ...record(), id: 'sX' }));
      const files = new SharedReplayFiles(dir, sizeOf * 3 + 10);
      for (let i = 0; i < 5; i += 1) files.save({ ...record({ prngSeed: i }), id: `sharedgame${i}` });
      const left = readdirSync(dir).sort();
      expect(left.length).toBeLessThanOrEqual(3);
      expect(files.get('sharedgame4')).not.toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
