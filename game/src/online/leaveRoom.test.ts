import { describe, expect, it } from 'vitest';
import { LOBBY, cancelOnLeave, sendLeaveCancel } from './leaveRoom';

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

  it('sends the call-off once when it is needed, and nothing without a socket (#311)', () => {
    const sent: string[] = [];
    const socket = { emit: (event: 'match:cancel') => sent.push(event) };
    expect(sendLeaveCancel(socket, false, true)).toBe(true);
    expect(sendLeaveCancel(socket, false, false)).toBe(false);
    expect(sendLeaveCancel(null, true, true)).toBe(false);
    expect(sent).toEqual(['match:cancel']);
  });
});
