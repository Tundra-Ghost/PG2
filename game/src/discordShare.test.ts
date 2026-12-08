import { afterEach, describe, expect, it, vi } from 'vitest';
import { REPLAY_VERSION, type MatchRecord } from '@pigeon-chess/game-core';

// The server keeps bot and local games when they are shared. Here it answers with a fixed id, or fails.
const upload = vi.hoisted(() => ({ fail: false, calls: 0 }));
vi.mock('./online/sharedReplay', () => ({
  uploadSharedReplay: async () => {
    upload.calls += 1;
    if (upload.fail) throw new Error('The game server did not answer. Try again later.');
    return 'sSharedBot12345';
  },
}));

import { resetFailedUploads } from './replayLinks';
import { discordMessage, discordShareNote, fullMovesPlayed, shareToDiscord } from './discordShare';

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

describe('discordMessage', () => {
  it('gives the result, the cards and the pigeonchess.app replay link for an online game', () => {
    const text = discordMessage(record());
    expect(text).toBe(
      [
        '**Pigeon Chess** | Won vs Ada in 1 move',
        'Cards: Me: no cards | Ada: Ctrl+Z',
        'Watch the replay: https://pigeonchess.app/play/replay?id=AbCdEfGh12345678',
      ].join('\n'),
    );
  });

  it('links a bot or local game to its shared replay once the server has it', () => {
    const bot = discordMessage(record({ kind: 'bot', players: { white: 'Me', black: 'Chick' }, seat: 'white', winner: 'black' }), null, 'sSharedBot12345');
    expect(bot.split('\n')[0]).toBe('**Pigeon Chess** | Lost vs Chick in 1 move');
    expect(bot).toContain('Watch the replay: https://pigeonchess.app/play/replay?id=sSharedBot12345');
  });

  it('without a server copy, links to the game and says so', () => {
    const bot = discordMessage(record({ kind: 'bot', players: { white: 'Me', black: 'Chick' }, seat: 'white', winner: 'black' }));
    expect(bot).toContain('Play Pigeon Chess: https://pigeonchess.app/play/');
    expect(bot).not.toContain('Watch the replay');
    const local = discordMessage(record({ kind: 'local', seat: null }));
    expect(local.split('\n')[0]).toBe('**Pigeon Chess** | Ada vs Bo: Bo won in 1 move');
    expect(local).toContain('Cards: Ada: Ctrl+Z | Bo: no cards');
  });

  it('never names GitHub', () => {
    for (const kind of ['online', 'bot', 'local'] as const) {
      expect(discordMessage(record({ kind })).toLowerCase()).not.toContain('github');
      expect(discordMessage(record({ kind }), null, 'sSharedBot12345').toLowerCase()).not.toContain('github');
    }
  });

  it('tells the player what happened', () => {
    expect(discordShareNote('copied')).toContain('Paste');
    expect(discordShareNote('shared')).toBe('');
  });
});

describe('discordMessage move count', () => {
  it('counts full moves, not half-moves: a 4-move mate says "in 4 moves"', () => {
    const mate = (['e2-e4', 'e7-e5', 'd1-h5', 'b8-c6', 'f1-c4', 'g8-f6', 'h5-f7'] as const).map((m, i) => {
      const [from, to] = m.split('-');
      return { t: 'move' as const, move: { from, to, playerColor: i % 2 ? ('black' as const) : ('white' as const) } };
    }) as MatchRecord['actions'];
    const text = discordMessage(record({ kind: 'bot', players: { white: 'Me', black: 'Egg' }, seat: 'white', winner: 'white', status: 'checkmate', actions: mate }));
    expect(text.split('\n')[0]).toBe('**Pigeon Chess** | Won vs Egg in 4 moves');
  });

  it('uses the final position when there is one: Ctrl+Z and extra turns do not inflate the count', () => {
    // Nine recorded moves, but an undo and an extra turn left the game at move 4 with White to play.
    const moves = Array.from({ length: 9 }, () => ({ t: 'move' as const, move: { from: 'e2', to: 'e4', playerColor: 'white' as const } })) as MatchRecord['actions'];
    const text = discordMessage(record({ actions: moves }), { turn: 'white', flags: { fullMoveNumber: 4 } });
    expect(text.split('\n')[0]).toContain('in 3 moves');
    expect(fullMovesPlayed(record({ actions: moves }), { turn: 'black', flags: { fullMoveNumber: 4 } })).toBe(4);
    expect(fullMovesPlayed(record({ actions: moves }))).toBe(5);
  });

  it('says "1 move" for a single move', () => {
    const one = record({ actions: [{ t: 'move', move: { from: 'e2', to: 'e4', playerColor: 'white' } }, { t: 'resign', color: 'white' }] });
    expect(discordMessage(one).split('\n')[0]).toContain('in 1 move');
    expect(discordMessage(one).split('\n')[0]).not.toContain('moves');
  });
});

describe('discordMessage for Story', () => {
  it('names the tower', () => {
    const text = discordMessage(record({ kind: 'bot', story: { runId: 'r1', tower: 2, floor: 3 } as MatchRecord['story'] }));
    expect(text.split('\n')[0]).toContain('(Story, Tower 2)');
  });
});

describe('shareToDiscord', () => {
  afterEach(() => vi.unstubAllGlobals());

  function stub(opts: { phone: boolean; share?: () => Promise<void>; copy?: () => Promise<void> }) {
    const calls: string[] = [];
    vi.stubGlobal('window', {
      matchMedia: () => ({ matches: opts.phone }),
      open: () => {
        calls.push('open');
        return null;
      },
    });
    vi.stubGlobal('navigator', {
      share: opts.share ? async () => { calls.push('share'); await opts.share!(); } : undefined,
      clipboard: { writeText: async () => { calls.push('copy'); await (opts.copy ?? (async () => {}))(); } },
    });
    return calls;
  }

  it('desktop: starts the copy before opening Discord, then reports the copy', async () => {
    const calls = stub({ phone: false });
    expect(await shareToDiscord(record())).toBe('copied');
    expect(calls).toEqual(['copy', 'open']);
  });

  it('desktop: a failed copy says so', async () => {
    stub({ phone: false, copy: async () => { throw new Error('denied'); } });
    expect(await shareToDiscord(record())).toBe('failed');
  });

  it('phone: uses the share sheet, and closing it is fine', async () => {
    const calls = stub({ phone: true, share: async () => {} });
    expect(await shareToDiscord(record())).toBe('shared');
    expect(calls).toEqual(['share']);
    const abort = Object.assign(new Error('closed'), { name: 'AbortError' });
    stub({ phone: true, share: async () => { throw abort; } });
    expect(await shareToDiscord(record())).toBe('shared');
  });

  it('desktop: a bot game is sent to the server first; the next tap copies a message that links to its replay', async () => {
    resetFailedUploads();
    upload.fail = false;
    const before = upload.calls;
    let text = '';
    const calls = stub({ phone: false });
    vi.stubGlobal('navigator', { clipboard: { writeText: async (t: string) => { calls.push('copy'); text = t; } } });
    const game = record({ kind: 'bot', seat: 'white', id: 'bot-game-desktop' });
    // The wait used up the tap: no tab is opened that a pop-up blocker would stop.
    expect(await shareToDiscord(game)).toBe('again');
    expect(calls).toEqual([]);
    expect(discordShareNote('again')).toContain('again');
    expect(await shareToDiscord(game)).toBe('copied');
    expect(calls).toEqual(['copy', 'open']);
    expect(upload.calls).toBe(before + 1);
    expect(text).toContain('Watch the replay: https://pigeonchess.app/play/replay?id=sSharedBot12345');
  });

  it('with the server down, the next tap shares at once without a replay link, and says so', async () => {
    resetFailedUploads();
    upload.fail = true;
    stub({ phone: false });
    const game = record({ kind: 'bot', seat: 'white', id: 'bot-game-down' });
    // It waited and got no link: it says so, rather than "the link is ready".
    expect(await shareToDiscord(game)).toBe('nolink-again');
    expect(discordShareNote('nolink-again')).toContain('without one');
    const result = await shareToDiscord(game);
    expect(result).toBe('nolink-copied');
    expect(discordShareNote(result)).toContain('without a replay link');
    upload.fail = false;
  });

  it('phone: when the upload used up the tap, asks for one more tap', async () => {
    resetFailedUploads();
    upload.fail = false;
    stub({ phone: true, share: async () => { throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); } });
    expect(await shareToDiscord(record({ kind: 'bot', seat: 'white', id: 'bot-game-phone' }))).toBe('again');
  });

  it('phone: a share sheet error only copies, with no new tab', async () => {
    const calls = stub({ phone: true, share: async () => { throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); } });
    expect(await shareToDiscord(record())).toBe('copied');
    expect(calls).toEqual(['share', 'copy']);
  });
});
