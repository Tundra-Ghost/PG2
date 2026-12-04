import { describe, expect, it } from 'vitest';
import { REPLAY_VERSION, type MatchRecord } from '@pigeon-chess/game-core';
import { discordMessage, discordShareNote } from './discordShare';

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
        '**Pigeon Chess** | Won vs Ada in 2 moves',
        'Cards: Me: no cards | Ada: Ctrl+Z',
        'Watch the replay: https://pigeonchess.app/play/replay?id=AbCdEfGh12345678',
      ].join('\n'),
    );
  });

  it('links to the game for bot and local games, which have no shared replay', () => {
    const bot = discordMessage(record({ kind: 'bot', players: { white: 'Me', black: 'Chick' }, seat: 'white', winner: 'black' }));
    expect(bot.split('\n')[0]).toBe('**Pigeon Chess** | Lost vs Chick in 2 moves');
    expect(bot).toContain('Play Pigeon Chess: https://pigeonchess.app/play/');
    const local = discordMessage(record({ kind: 'local', seat: null }));
    expect(local.split('\n')[0]).toBe('**Pigeon Chess** | Ada vs Bo: Bo won in 2 moves');
    expect(local).toContain('Cards: Ada: Ctrl+Z | Bo: no cards');
  });

  it('never names GitHub', () => {
    for (const kind of ['online', 'bot', 'local'] as const) {
      expect(discordMessage(record({ kind })).toLowerCase()).not.toContain('github');
    }
  });

  it('tells the player what happened', () => {
    expect(discordShareNote('copied')).toContain('Paste');
    expect(discordShareNote('shared')).toBe('');
  });
});
