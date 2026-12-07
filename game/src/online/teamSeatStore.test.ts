import { describe, expect, it } from 'vitest';
import { clearTeamSeats, forgetSharedTeamSeat, forgetTeamSeat, readTeamSeat, TEAM_SEAT_KEY, writeTeamSeat } from './teamSeatStore';

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe('2v1 seat storage (#815)', () => {
  it('a new tab with no seat of its own takes back the game this browser is in', () => {
    const tab1 = memory();
    const tab2 = memory();
    const local = memory();
    writeTeamSeat({ roomId: 'ABCDE', token: 't1' }, () => tab1, () => local);
    expect(readTeamSeat(null, () => tab1, () => local)).toEqual({ roomId: 'ABCDE', token: 't1', shared: false });
    expect(readTeamSeat(null, () => tab2, () => local)).toEqual({ roomId: 'ABCDE', token: 't1', shared: true });
  });

  it('a tab opening a link to another room joins that room, not the kept seat', () => {
    const local = memory();
    writeTeamSeat({ roomId: 'ABCDE', token: 't1' }, () => memory(), () => local);
    expect(readTeamSeat('ZZZZZ', () => memory(), () => local)).toBeNull();
  });

  it('a tab opening a link to your own room gets your seat back', () => {
    const local = memory();
    writeTeamSeat({ roomId: 'ABCDE', token: 't1' }, () => memory(), () => local);
    expect(readTeamSeat('abcde', () => memory(), () => local)).toEqual({ roomId: 'ABCDE', token: 't1', shared: true });
  });

  it('a finished game is no longer brought back in new tabs, but this tab keeps it', () => {
    const tab = memory();
    const local = memory();
    writeTeamSeat({ roomId: 'ABCDE', token: 't1' }, () => tab, () => local);
    forgetSharedTeamSeat('ABCDE', () => local);
    expect(readTeamSeat(null, () => memory(), () => local)).toBeNull();
    expect(readTeamSeat(null, () => tab, () => local)?.roomId).toBe('ABCDE');
  });

  it('leaving one room keeps another tab\'s game in a different room', () => {
    const tab1 = memory();
    const tab2 = memory();
    const local = memory();
    writeTeamSeat({ roomId: 'QQQQQ', token: 'q' }, () => tab2, () => local);
    writeTeamSeat({ roomId: 'PPPPP', token: 'p' }, () => tab1, () => local);
    forgetTeamSeat('QQQQQ', () => tab2, () => local);
    expect(readTeamSeat(null, () => tab2, () => local)).toEqual({ roomId: 'PPPPP', token: 'p', shared: true });
  });

  it('signing in or out forgets the seat, so it never passes to the next player', () => {
    const tab = memory();
    const local = memory();
    writeTeamSeat({ roomId: 'ABCDE', token: 't1' }, () => tab, () => local);
    clearTeamSeats(() => tab, () => local);
    expect(readTeamSeat(null, () => tab, () => local)).toBeNull();
  });

  it('the tab\'s own seat wins over the shared copy, so two tabs can play A and B', () => {
    const tabA = memory();
    const tabB = memory();
    const local = memory();
    writeTeamSeat({ roomId: 'ABCDE', token: 'a' }, () => tabA, () => local);
    writeTeamSeat({ roomId: 'ABCDE', token: 'b' }, () => tabB, () => local);
    expect(readTeamSeat(null, () => tabA, () => local)?.token).toBe('a');
    expect(readTeamSeat(null, () => tabB, () => local)?.token).toBe('b');
  });

  it('leaving forgets the seat everywhere', () => {
    const tab = memory();
    const local = memory();
    writeTeamSeat({ roomId: 'ABCDE', token: 't1' }, () => tab, () => local);
    writeTeamSeat(null, () => tab, () => local);
    expect(readTeamSeat(null, () => tab, () => local)).toBeNull();
  });

  it('a gone room clears only copies that still name it', () => {
    const tab = memory();
    const local = memory();
    writeTeamSeat({ roomId: 'OLD11', token: 't1' }, () => tab, () => local);
    local.setItem(TEAM_SEAT_KEY, JSON.stringify({ roomId: 'NEW22', token: 't2' }));
    forgetTeamSeat('OLD11', () => tab, () => local);
    expect(tab.getItem(TEAM_SEAT_KEY)).toBeNull();
    expect(readTeamSeat(null, () => tab, () => local)).toEqual({ roomId: 'NEW22', token: 't2', shared: true });
  });

  it('bad or blocked storage reads as no seat', () => {
    const bad = memory();
    bad.setItem(TEAM_SEAT_KEY, '{nope');
    const blocked = () => {
      throw new Error('blocked');
    };
    expect(readTeamSeat(null, () => bad, blocked)).toBeNull();
    expect(() => writeTeamSeat({ roomId: 'A', token: 'b' }, blocked, blocked)).not.toThrow();
  });
});
