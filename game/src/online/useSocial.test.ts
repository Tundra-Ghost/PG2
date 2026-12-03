import { describe, expect, it } from 'vitest';
import { answered } from './useSocial';

describe('friend challenges (#408)', () => {
  it('accepting or declining clears the challenge and its unread message', () => {
    const list = {
      friends: [
        { username: 'alice', status: 'online' as const, unread: 2, challenge: 'ABC12' },
        { username: 'bob', status: 'online' as const, unread: 1, challenge: 'XYZ34' },
      ],
      incoming: [],
      outgoing: [],
    };
    const next = answered(list, 'alice');
    expect(next.friends[0]).toMatchObject({ unread: 0, challenge: null });
    expect(next.friends[1]).toEqual(list.friends[1]);
  });
});
