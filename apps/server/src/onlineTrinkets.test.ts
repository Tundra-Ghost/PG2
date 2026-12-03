import { describe, expect, it } from 'vitest';
import { RoomManager } from './rooms';

const ALICE = { id: 'u-alice', username: 'alice' };
const BOB = { id: 'u-bob', username: 'bob' };
const YEET = 'MOD-C009';

/** A drafted room with two accounts. The server gives each a Warm Up on YEET. */
function draftedRoom(opts: { casual: boolean }) {
  const rooms = new RoomManager();
  rooms.trinketsFor = (_id, drafted) => (drafted.includes(YEET) ? ['trinket:warm_up'] : []);
  const created = rooms.create(ALICE, { draft: true, casual: opts.casual });
  if (!created.ok) throw new Error(created.reason);
  const joined = rooms.join(created.roomId, undefined, BOB);
  if (!joined.ok) throw new Error(joined.reason);
  return { rooms, id: created.roomId };
}

function finishDraft(rooms: RoomManager, id: string) {
  // White picks YEET, then both stop.
  const snap = rooms.snapshot(id, 'white')!;
  const first = snap.draft?.turn ?? 'white';
  if (first === 'white') expect(rooms.draftPick(id, 'white', YEET).ok).toBe(true);
  else {
    expect(rooms.draftPick(id, 'black', YEET).ok).toBe(true);
  }
  for (let i = 0; i < 6; i += 1) {
    rooms.draftFinish(id, 'white');
    rooms.draftFinish(id, 'black');
  }
  return rooms.snapshot(id, 'white')!;
}

describe('Trinkets in casual online games (owner decision 1)', () => {
  it('come in only when both players turned on Upgraded Cards', () => {
    const both = draftedRoom({ casual: true });
    expect(both.rooms.setUpgraded(both.id, 'white', true)).toBe(true);
    expect(both.rooms.setUpgraded(both.id, 'black', true)).toBe(true);
    expect(both.rooms.snapshot(both.id, 'white')!.upgraded).toEqual({ white: true, black: true });
    const snap = finishDraft(both.rooms, both.id);
    const relics = snap.state.relics ?? {};
    expect([...(relics.white ?? []), ...(relics.black ?? [])]).toContain('trinket:warm_up');

    const one = draftedRoom({ casual: true });
    one.rooms.setUpgraded(one.id, 'white', true);
    expect(finishDraft(one.rooms, one.id).state.relics ?? {}).toEqual({});
  });

  it('never come into a ranked game', () => {
    const ranked = draftedRoom({ casual: false });
    expect(ranked.rooms.snapshot(ranked.id, 'white')!.kind).toBe('ranked');
    ranked.rooms.setUpgraded(ranked.id, 'white', true);
    ranked.rooms.setUpgraded(ranked.id, 'black', true);
    expect(finishDraft(ranked.rooms, ranked.id).state.relics ?? {}).toEqual({});
  });

  it('a guest seat cannot turn it on', () => {
    const rooms = new RoomManager();
    rooms.trinketsFor = () => ['trinket:warm_up'];
    const created = rooms.create(ALICE, { draft: true, casual: true });
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId);
    expect(rooms.setUpgraded(created.roomId, 'black', true)).toBe(false);
    expect(rooms.snapshot(created.roomId, 'white')!.upgraded).toEqual({ white: false, black: false });
  });

  it('the setting only counts during the draft', () => {
    const { rooms, id } = draftedRoom({ casual: true });
    finishDraft(rooms, id);
    expect(rooms.setUpgraded(id, 'white', true)).toBe(false);
  });
});

describe('online modifier panel data', () => {
  it('sends each seat its Mastery levels for its own picks once the draft is over, and avatars', () => {
    const { rooms, id } = draftedRoom({ casual: false });
    rooms.masteryFor = (userId, cards) => (userId === ALICE.id ? Object.fromEntries(cards.map(c => [c, 5])) : {});
    rooms.avatarFor = userId => ({ body: userId === ALICE.id ? 'avatar:slate' : 'avatar:rock_dove' });
    const during = rooms.snapshot(id, 'white')!;
    expect(during.mastery).toEqual({ white: null, black: null });
    expect(during.avatars?.white).toEqual({ body: 'avatar:slate' });
    const snap = finishDraft(rooms, id);
    const picks = snap.draft!.picks;
    const owner = picks.white.includes(YEET) ? 'white' : 'black';
    // Alice is White; Flair is cosmetic, so ranked sends it too.
    expect(snap.mastery!.white).toEqual(Object.fromEntries(picks.white.map(c => [c, 5])));
    expect(snap.mastery!.black).toEqual({});
    expect(owner === 'white' ? snap.mastery!.white![YEET] : snap.mastery!.black![YEET]).toBe(owner === 'white' ? 5 : undefined);
  });
});
