import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { createRatings, ELO_FLOOR, eloDelta, STARTING_ELO } from './ratings';
import { ROOM_EXPIRY_MS, RoomManager, type Player } from './rooms';
import type { Square } from '@pigeon-chess/game-core';

/** Ratings reference Better Auth's user table; a bare one stands in for it. */
function db() {
  const db = new DatabaseSync(':memory:');
  db.exec("CREATE TABLE user (id TEXT PRIMARY KEY); INSERT INTO user VALUES ('a'), ('b')");
  return db;
}

const alice: Player = { id: 'a', username: 'alice' };
const bob: Player = { id: 'b', username: 'bob' };

function setup() {
  let now = 1_000_000;
  const rooms = new RoomManager(undefined, () => now);
  const ratings = createRatings(db());
  rooms.ratings = ratings;
  return { rooms, ratings, later: (ms: number) => (now += ms) };
}

function seat(rooms: RoomManager, white?: Player, black?: Player, opts: { casual?: boolean } = {}) {
  const created = rooms.create(white, opts);
  if (!created.ok) throw new Error(created.reason);
  expect(rooms.join(created.roomId, undefined, black).ok).toBe(true);
  return created.roomId;
}

function play(rooms: RoomManager, roomId: string, moves: string[]) {
  moves.forEach((move, i) => {
    const res = rooms.move(roomId, i % 2 === 0 ? 'white' : 'black', {
      from: move.slice(0, 2) as Square,
      to: move.slice(2, 4) as Square,
    });
    expect(res).toEqual({ ok: true });
  });
}

const FOOLS_MATE = ['f2f3', 'e7e5', 'g2g4', 'd8h4'];

describe('eloDelta', () => {
  it('gives 16 points for beating an equal player and less for an expected win', () => {
    expect(eloDelta(1200, 1200, 1)).toBe(16);
    expect(eloDelta(1200, 1200, 0)).toBe(-16);
    expect(eloDelta(1200, 1200, 0.5)).toBe(0);
    expect(eloDelta(1600, 1200, 1)).toBeLessThan(5);
    expect(eloDelta(1200, 1600, 1)).toBeGreaterThan(27);
  });
});

describe('ranked games', () => {
  it('rate both players once on checkmate', () => {
    const { rooms, ratings } = setup();
    const roomId = seat(rooms, alice, bob);
    expect(rooms.snapshot(roomId)?.kind).toBe('ranked');
    play(rooms, roomId, FOOLS_MATE);

    const snap = rooms.snapshot(roomId)!;
    expect(snap.ratingChange).toEqual({ white: -16, black: 16 });
    expect(snap.ratings).toEqual({ white: STARTING_ELO - 16, black: STARTING_ELO + 16 });
    // Anything after the end (a resign attempt, a draw offer) never rates it again.
    expect(rooms.resign(roomId, 'black').ok).toBe(false);
    expect(ratings.get('b')).toBe(STARTING_ELO + 16);
  });

  it('rate a resignation as a loss for the side that resigned', () => {
    const { rooms, ratings } = setup();
    const roomId = seat(rooms, alice, bob);
    rooms.resign(roomId, 'white');
    expect(ratings.get('a')).toBe(STARTING_ELO - 16);
    expect(ratings.get('b')).toBe(STARTING_ELO + 16);
  });

  it('rate an agreed draw between equals as no change, but still count it', () => {
    const { rooms, ratings } = setup();
    const roomId = seat(rooms, alice, bob);
    rooms.drawOffer(roomId, 'white', {});
    rooms.drawOffer(roomId, 'black', { accept: true });
    expect(rooms.snapshot(roomId)?.ratingChange).toEqual({ white: 0, black: 0 });
    expect(ratings.get('a')).toBe(STARTING_ELO);
  });

  it('count a started game left until it expires as abandoned by the side to move', () => {
    const { rooms, ratings, later } = setup();
    const roomId = seat(rooms, alice, bob);
    play(rooms, roomId, ['e2e4', 'e7e5', 'g1f3']);
    later(ROOM_EXPIRY_MS + 1);
    rooms.expireOld();
    // The room stays one more expiry period as a finished game, so the players can get its replay.
    expect(rooms.snapshot(roomId)?.state.status).toBe('abandoned');
    expect(ratings.get('b')).toBe(STARTING_ELO - 16);
    expect(ratings.get('a')).toBe(STARTING_ELO + 16);
    // The next sweep deletes it without rating it again.
    later(ROOM_EXPIRY_MS + 1);
    rooms.expireOld();
    expect(rooms.snapshot(roomId)).toBeNull();
    expect(ratings.get('b')).toBe(STARTING_ELO - 16);
  });

  it('never let a rating fall below the floor', () => {
    const store = db();
    const ratings = createRatings(store);
    store.exec(`INSERT INTO rating VALUES ('a', ${ELO_FLOOR + 5}, 50, 0), ('b', ${ELO_FLOOR + 5}, 50, 0)`);
    expect(ratings.record('a', 'b', 'black')).toEqual({ white: -5, black: 16 });
    expect(ratings.get('a')).toBe(ELO_FLOOR);
  });
});

describe('casual games', () => {
  it('never change ELO when opened casual (friend challenges)', () => {
    const { rooms, ratings } = setup();
    const roomId = seat(rooms, alice, bob, { casual: true });
    expect(rooms.snapshot(roomId)?.kind).toBe('casual');
    play(rooms, roomId, FOOLS_MATE);
    expect(rooms.snapshot(roomId)?.ratingChange).toBeNull();
    expect(ratings.get('a')).toBe(STARTING_ELO);
  });

  it('are what a ranked room becomes when a guest sits in it', () => {
    const { rooms, ratings } = setup();
    const roomId = seat(rooms, alice, undefined);
    expect(rooms.snapshot(roomId)?.kind).toBe('casual');
    rooms.resign(roomId, 'black');
    expect(ratings.get('a')).toBe(STARTING_ELO);
  });

  it('stay casual when a guest signs in mid-game and takes their seat back', () => {
    const { rooms, ratings } = setup();
    const created = rooms.create(alice);
    if (!created.ok) throw new Error(created.reason);
    const guest = rooms.join(created.roomId);
    if (!guest.ok) throw new Error(guest.reason);
    expect(rooms.join(created.roomId, guest.token, bob)).toMatchObject({ ok: true, color: 'black' });
    expect(rooms.snapshot(created.roomId)?.kind).toBe('casual');
    play(rooms, created.roomId, FOOLS_MATE);
    expect(ratings.get('a')).toBe(STARTING_ELO);
    expect(ratings.get('b')).toBe(STARTING_ELO);
  });

  it('do not rate an abandoned casual game either', () => {
    const { rooms, ratings, later } = setup();
    const roomId = seat(rooms, alice, bob, { casual: true });
    play(rooms, roomId, ['e2e4', 'e7e5']);
    later(ROOM_EXPIRY_MS + 1);
    rooms.expireOld();
    expect(ratings.get('a')).toBe(STARTING_ELO);
  });
});

describe('a failed rating write', () => {
  it('tells the players instead of leaving the result pending', () => {
    const { rooms, ratings } = setup();
    rooms.ratings = {
      get: ratings.get,
      record: () => {
        throw new Error('disk full');
      },
    };
    const roomId = seat(rooms, alice, bob);
    const errors = console.error;
    console.error = () => undefined;
    try {
      play(rooms, roomId, FOOLS_MATE);
    } finally {
      console.error = errors;
    }
    const snap = rooms.snapshot(roomId)!;
    expect(snap.ratingChange).toBeNull();
    expect(snap.ratingFailed).toBe(true);
    expect(ratings.get('a')).toBe(STARTING_ELO);
  });

  it('is false for a game rated normally', () => {
    const { rooms } = setup();
    const roomId = seat(rooms, alice, bob);
    play(rooms, roomId, FOOLS_MATE);
    expect(rooms.snapshot(roomId)?.ratingFailed).toBe(false);
  });
});
