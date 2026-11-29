import { describe, expect, it } from 'vitest';
import { LOBBY, cancelOnLeave } from './leaveRoom';

describe('leaving the online screen', () => {
  it('asks the server to call things off while searching or right after a match is found', () => {
    expect(cancelOnLeave(true, false)).toBe(true);
    expect(cancelOnLeave(false, true)).toBe(true);
  });

  it('sends nothing for an ordinary room', () => {
    expect(cancelOnLeave(false, false)).toBe(false);
  });

  it('goes back to the lobby when the room closes', () => {
    expect(LOBBY).toEqual({ roomId: null, color: null, snapshot: null });
  });
});
