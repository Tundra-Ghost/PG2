import { describe, expect, it } from 'vitest';
import { forgetTeamSeat, readTeamSeat, TEAM_SEAT_KEY, writeTeamSeat } from './teamSeatStore';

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
    expect(readTeamSeat(false, () => tab1, () => local)).toEqual({ roomId: 'ABCDE', token: 't1', shared: false });
    expect(readTeamSeat(false, () => tab2, () => local)).toEqual({ roomId: 'ABCDE', token: 't1', shared: true });
  });

  it('a tab opening a friend\'s room link joins it, not the other tab\'s seat', () => {
    const local = memory();
    writeTeamSeat({ roomId: 'ABCDE', token: 't1' }, () => memory(), () => local);
    expect(readTeamSeat(true, () => memory(), () => local)).toBeNull();
  });

  it('the tab\'s own seat wins over the shared copy, so two tabs can play A and B', () => {
    const tabA = memory();
    const tabB = memory();
    const local = memory();
    writeTeamSeat({ roomId: 'ABCDE', token: 'a' }, () => tabA, () => local);
    writeTeamSeat({ roomId: 'ABCDE', token: 'b' }, () => tabB, () => local);
    expect(readTeamSeat(false, () => tabA, () => local)?.token).toBe('a');
    expect(readTeamSeat(false, () => tabB, () => local)?.token).toBe('b');
  });

  it('leaving forgets the seat everywhere', () => {
    const tab = memory();
    const local = memory();
    writeTeamSeat({ roomId: 'ABCDE', token: 't1' }, () => tab, () => local);
    writeTeamSeat(null, () => tab, () => local);
    expect(readTeamSeat(false, () => tab, () => local)).toBeNull();
  });

  it('a gone room clears only copies that still name it', () => {
    const tab = memory();
    const local = memory();
    writeTeamSeat({ roomId: 'OLD11', token: 't1' }, () => tab, () => local);
    local.setItem(TEAM_SEAT_KEY, JSON.stringify({ roomId: 'NEW22', token: 't2' }));
    forgetTeamSeat('OLD11', () => tab, () => local);
    expect(tab.getItem(TEAM_SEAT_KEY)).toBeNull();
    expect(readTeamSeat(false, () => tab, () => local)).toEqual({ roomId: 'NEW22', token: 't2', shared: true });
  });

  it('bad or blocked storage reads as no seat', () => {
    const bad = memory();
    bad.setItem(TEAM_SEAT_KEY, '{nope');
    const blocked = () => {
      throw new Error('blocked');
    };
    expect(readTeamSeat(false, () => bad, blocked)).toBeNull();
    expect(() => writeTeamSeat({ roomId: 'A', token: 'b' }, blocked, blocked)).not.toThrow();
  });
});
