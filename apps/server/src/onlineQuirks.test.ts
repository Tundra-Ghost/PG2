import { describe, expect, it } from 'vitest';
import { RoomManager } from './rooms';
import { TeamRoomManager } from './teamRooms';

const ALICE = { id: 'u-alice', username: 'alice' };
const BOB = { id: 'u-bob', username: 'bob' };
const YEET = 'MOD-C009';

/** A drafted room with two accounts. The server's own save gives YEET the Side Arm Quirk and the Barge Style. */
function draftedRoom(opts: { casual: boolean }) {
  const rooms = new RoomManager();
  rooms.trinketsFor = () => [];
  rooms.quirksFor = (_id, drafted) => (drafted.includes(YEET) ? ['quirk:yeet_side_arm'] : []);
  rooms.stylesFor = (_id, drafted): Record<string, string> => (drafted.includes(YEET) ? { [YEET]: 'style:yeet_barge' } : {});
  const created = rooms.create(ALICE, { draft: true, casual: opts.casual });
  if (!created.ok) throw new Error(created.reason);
  const joined = rooms.join(created.roomId, undefined, BOB);
  if (!joined.ok) throw new Error(joined.reason);
  return { rooms, id: created.roomId };
}

function finishDraft(rooms: RoomManager, id: string) {
  const first = rooms.snapshot(id, 'white')!.draft?.turn ?? 'white';
  expect(rooms.draftPick(id, first, YEET).ok).toBe(true);
  for (let i = 0; i < 6; i += 1) {
    rooms.draftFinish(id, 'white');
    rooms.draftFinish(id, 'black');
  }
  return rooms.snapshot(id, 'white')!;
}

const quirksIn = (relics: Partial<Record<'white' | 'black', string[]>> | undefined) =>
  [...(relics?.white ?? []), ...(relics?.black ?? [])].filter(id => id.startsWith('quirk:'));

describe('Quirks online (modifier-upgrades.md section 4)', () => {
  it('come into a casual game only when both players turned on Upgraded Cards', () => {
    const both = draftedRoom({ casual: true });
    both.rooms.setUpgraded(both.id, 'white', true);
    both.rooms.setUpgraded(both.id, 'black', true);
    const during = both.rooms.snapshot(both.id, 'white')!;
    expect(during.quirks).toEqual({ white: {}, black: {} });
    const done = finishDraft(both.rooms, both.id);
    expect(quirksIn(done.state.relics)).toEqual(['quirk:yeet_side_arm']);
    // Both players can read the Quirk, labelled by the side that brought it.
    const drafter = done.draft!.picks.white.includes(YEET) ? 'white' : 'black';
    expect(done.quirks?.[drafter]).toEqual({ [YEET]: 'quirk:yeet_side_arm' });

    const one = draftedRoom({ casual: true });
    one.rooms.setUpgraded(one.id, 'white', true);
    expect(quirksIn(finishDraft(one.rooms, one.id).state.relics)).toEqual([]);
  });

  it('never come into a ranked game, but Styles still show there', () => {
    const ranked = draftedRoom({ casual: false });
    ranked.rooms.setUpgraded(ranked.id, 'white', true);
    ranked.rooms.setUpgraded(ranked.id, 'black', true);
    const snap = finishDraft(ranked.rooms, ranked.id);
    expect(snap.kind).toBe('ranked');
    expect(quirksIn(snap.state.relics)).toEqual([]);
    expect(snap.quirks).toEqual({ white: {}, black: {} });
    const drafter = snap.draft!.picks.white.includes(YEET) ? 'white' : 'black';
    expect(snap.styles?.[drafter]).toEqual({ [YEET]: 'style:yeet_barge' });
  });

  it('Styles are read only once the draft is over', () => {
    const { rooms, id } = draftedRoom({ casual: false });
    expect(rooms.snapshot(id, 'white')!.styles).toEqual({ white: null, black: null });
  });

  it('never come into a 2v1 game: team rooms have no way to bring them', () => {
    const manager = new TeamRoomManager();
    expect('quirksFor' in manager).toBe(false);
    const a = manager.create();
    if (!a.ok) throw new Error('create');
    manager.join(a.roomId);
    expect(quirksIn(manager.get(a.roomId)!.state!.relics)).toEqual([]);
  });
});
