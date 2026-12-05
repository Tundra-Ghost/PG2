import { describe, expect, it } from 'vitest';
import type { Friend } from '@pigeon-chess/game-core';
import { inviteOrder } from './TeamInvite';

const f = (username: string, status: Friend['status']): Friend => ({ username, status, unread: 0 });

describe('inviteOrder', () => {
  it('lists online friends first, then in a game, then offline, by name', () => {
    const order = inviteOrder([f('zed', 'online'), f('amy', 'offline'), f('bo', 'in-game'), f('al', 'online')]);
    expect(order.map(x => x.username)).toEqual(['al', 'zed', 'bo', 'amy']);
  });
});
