import { describe, expect, it } from 'vitest';
import { fromWire, getCloakedPiece, quirkChoiceOptions, replayFrames } from '@pigeon-chess/game-core';
import { RoomManager } from './rooms';
import { MemoryReplays } from './store';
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

describe('Tailor\'s Choice online: a start choice before the board is shown', () => {
  const CLOAK = 'MOD-D009';
  const TAILOR = 'quirk:cloak_tailors_choice';

  function cloakRoom() {
    const rooms = new RoomManager();
    rooms.trinketsFor = () => [];
    rooms.quirksFor = (_id, drafted) => (drafted.includes(CLOAK) ? [TAILOR] : []);
    const created = rooms.create(ALICE, { draft: true, casual: true });
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId, undefined, BOB);
    const id = created.roomId;
    rooms.setUpgraded(id, 'white', true);
    rooms.setUpgraded(id, 'black', true);
    const first = rooms.snapshot(id, 'white')!.draft?.turn ?? 'white';
    expect(rooms.draftPick(id, first, CLOAK).ok).toBe(true);
    for (let i = 0; i < 6; i += 1) {
      rooms.draftFinish(id, 'white');
      rooms.draftFinish(id, 'black');
    }
    return { rooms, id, owner: first as 'white' | 'black', other: (first === 'white' ? 'black' : 'white') as 'white' | 'black' };
  }

  it('waits for the owner\'s choice, checks it, then builds the game from the same seed with the chosen piece cloaked', () => {
    const { rooms, id, owner, other } = cloakRoom();
    const mine = rooms.snapshot(id, owner)!;
    expect(mine.choosing).toEqual({ [owner]: [TAILOR], [other]: [] });
    // No move, and no clock, until the choice is made.
    expect(rooms.move(id, 'white', { from: 'e2', to: 'e4' }).ok).toBe(false);
    // The owner reads the options from their own view; the opponent sees no hidden piece of theirs yet.
    const options = quirkChoiceOptions(fromWire(mine.state), owner, TAILOR);
    expect(options.length).toBeGreaterThan(1);
    const theirs = fromWire(rooms.snapshot(id, other)!.state);
    expect(JSON.stringify(theirs.modifierState)).not.toContain('options');
    expect([...theirs.pieces.values()].filter(p => p.color === owner)).toHaveLength(16);

    expect(rooms.quirkChoose(id, other, TAILOR, options[0].value).ok).toBe(false);
    expect(rooms.quirkChoose(id, owner, TAILOR, owner === 'white' ? 'd1' : 'd8').ok).toBe(false);
    expect(rooms.quirkChoose(id, owner, 'quirk:cloak_two', options[0].value).ok).toBe(false);
    const pick = options[options.length - 1];
    const seed = rooms.snapshot(id)!.state.prngSeed;
    expect(rooms.quirkChoose(id, owner, TAILOR, pick.value).ok).toBe(true);
    expect(rooms.quirkChoose(id, owner, TAILOR, pick.value).ok).toBe(false);

    const full = fromWire(rooms.snapshot(id)!.state);
    expect(full.prngSeed).toBe(seed);
    const cloaked = getCloakedPiece(full, owner);
    expect([...full.pieces.values()].find(p => p.id === cloaked)?.square).toBe(pick.value);
    const after = rooms.snapshot(id, other)!;
    expect(after.choosing).toBeUndefined();
    // The opponent sees the Quirk, never the choice, and the chosen piece is hidden from them.
    expect(after.quirks?.[owner]).toEqual({ [CLOAK]: TAILOR });
    expect(fromWire(after.state).relics?.[owner]).toEqual([TAILOR]);
    expect(fromWire(after.state).pieces.get(pick.value as never)).toBeUndefined();
  });

  it('a timed room starts its clock only once the choice is made', () => {
    const rooms = new RoomManager();
    rooms.trinketsFor = () => [];
    rooms.quirksFor = (_id, drafted) => (drafted.includes(CLOAK) ? [TAILOR] : []);
    const created = rooms.create(ALICE, { draft: true, casual: true, timeControl: 'blitz' });
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId, undefined, BOB);
    const id = created.roomId;
    rooms.setUpgraded(id, 'white', true);
    rooms.setUpgraded(id, 'black', true);
    const owner = (rooms.snapshot(id, 'white')!.draft?.turn ?? 'white') as 'white' | 'black';
    rooms.draftPick(id, owner, CLOAK);
    for (let i = 0; i < 6; i += 1) {
      rooms.draftFinish(id, 'white');
      rooms.draftFinish(id, 'black');
    }
    const waiting = rooms.snapshot(id, owner)!;
    expect(waiting.choosing?.[owner]).toEqual([TAILOR]);
    expect(waiting.clock?.running ?? null).toBeNull();
    const pick = quirkChoiceOptions(fromWire(waiting.state), owner, TAILOR)[0];
    expect(rooms.quirkChoose(id, owner, TAILOR, pick.value).ok).toBe(true);
    expect(rooms.snapshot(id, owner)!.clock?.running).toBe('white');
  });

  it('the replay keeps the choice and shows the same cloaked piece', () => {
    const { rooms, id, owner } = cloakRoom();
    rooms.replays = new MemoryReplays();
    const pick = quirkChoiceOptions(fromWire(rooms.snapshot(id, owner)!.state), owner, TAILOR)[0];
    expect(rooms.quirkChoose(id, owner, TAILOR, pick.value).ok).toBe(true);
    expect(rooms.resign(id, owner).ok).toBe(true);
    const record = rooms.replay(rooms.snapshot(id)!.replayId!)!;
    expect(record.relics?.[owner]).toContain(`choice:${TAILOR}=${pick.value}`);
    const frames = replayFrames('r', record.prngSeed, record.modifiers, [], record.relics);
    const start = frames![0];
    expect([...start.pieces.values()].find(p => p.id === getCloakedPiece(start, owner))?.square).toBe(pick.value);
  });
});
