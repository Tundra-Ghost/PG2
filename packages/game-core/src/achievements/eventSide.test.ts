import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { getEggBotMove } from '../engine/bot';
import { activateDraftModifiers, appendGameEvent } from '../engine/gameLoop';
import { chessEngine } from '../engine/ChessEngine';
import { withTwoVsOneSeats } from '../engine/seats';
import type { GameState } from '../engine/types';
import { MODIFIER_IDS } from '../modifiers/ids';
import { applyReplayAction, startReplayState } from '../replay/replay';
import { gameFacts } from './facts';
import { statLineFromState } from '../stats/line';
import { moneyballDef } from '../modifiers/definitions/moneyball';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';

const LUNCH = MODIFIER_IDS.lunchBreak;
const REJECT = MODIFIER_IDS.rejectQueen;
const finished = (state: GameState): GameState => ({ ...state, status: 'checkmate', turn: 'black' });

/** Both sides drafted Lunch Break (an owned card): plays enough moves for each side's sign to go up. */
function bothDraftLunch(): GameState {
  let state = startReplayState('side', 3, [LUNCH], [LUNCH]);
  for (let i = 0; i < 44 && state.status === 'active'; i++) {
    const move = getEggBotMove(state, state.turn);
    if (!move) break;
    state = applyReplayAction(state, { t: 'move', move })!;
  }
  return state;
}

describe('effect events belong to the side whose card made them (#472)', () => {
  it('a card only one side owns: its events are that side\'s', () => {
    const state = startReplayState('one', 1, [LUNCH], []);
    const next = appendGameEvent(state, { ply: 1, type: 'modifier', modifierId: LUNCH, title: 'Lunch Break', message: 'x' });
    expect(next.eventHistory[next.eventHistory.length - 1]?.color).toBe('white');
  });

  it('a side the card names wins over the owner', () => {
    const state = startReplayState('named', 1, [LUNCH], []);
    const next = appendGameEvent(state, { ply: 1, type: 'modifier', modifierId: LUNCH, title: 'Lunch Break', message: 'x', color: 'black' });
    expect(next.eventHistory[next.eventHistory.length - 1]?.color).toBe('black');
  });

  it('both sides own it: each event goes to the side whose turn set it off, and Mastery credits only that side', () => {
    const state = bothDraftLunch();
    const events = state.eventHistory.filter(e => e.modifierId === LUNCH);
    expect(events.some(e => e.color === 'white')).toBe(true);
    expect(events.some(e => e.color === 'black')).toBe(true);
    // Lunch Break posts at the start of its owner's turn, naming that side.
    for (const e of events) expect(e.message).toContain(e.color === 'white' ? 'White' : 'Black');
    for (const color of ['white', 'black'] as const) {
      const facts = gameFacts(finished(state), color, { opponent: 'bot', matchMode: 'quick', drafted: [LUNCH] })!;
      expect(facts.cardUse?.[LUNCH]?.events).toBe(events.filter(e => e.color === color).length);
    }
  }, 60_000);

  it('events from older games (no side) still count for whoever drafted the card', () => {
    const state = startReplayState('old', 1, [LUNCH], [LUNCH]);
    state.eventHistory = [{ id: 'e', ply: 1, type: 'modifier', modifierId: LUNCH, title: 'Lunch Break', message: 'x' }];
    expect(gameFacts(finished(state), 'white', { opponent: 'bot', matchMode: 'quick', drafted: [LUNCH] })!.cardUse?.[LUNCH]?.events).toBe(1);
  });

  it('an event about both sides (color null) is stored with no side and counts for each owner', () => {
    const state = startReplayState('both', 1, [LUNCH], [LUNCH]);
    const next = appendGameEvent(state, { ply: 1, type: 'modifier', modifierId: LUNCH, title: 'Lunch Break', message: 'x', color: null });
    const event = next.eventHistory[next.eventHistory.length - 1];
    expect('color' in event).toBe(false);
    for (const color of ['white', 'black'] as const) {
      expect(gameFacts(finished(next), color, { opponent: 'bot', matchMode: 'quick', drafted: [LUNCH] })!.cardUse?.[LUNCH]?.events).toBe(1);
    }
  });

  it('both sides drafted Moneyball: a token for the captured side is that side\'s, even on the capturer\'s move', () => {
    const state = startReplayState('money', 1, [MODIFIER_IDS.moneyball], [MODIFIER_IDS.moneyball]);
    const captured = makePiece('knight', 'black', 'c6');
    const next = moneyballDef.onCapture!(state, { from: 'd4', to: 'c6', playerColor: 'white' }, captured);
    const event = next.eventHistory[next.eventHistory.length - 1];
    expect(event?.modifierId).toBe(MODIFIER_IDS.moneyball);
    expect(event?.color).toBe('black');
  });
});


describe('2v1: card events know their seat (#256)', () => {
  /** Both friends drafted Reject Queen. B's chained knight on k4 takes j6, then chains on to l7. */
  function bothFriendsDraft(): GameState {
    const pieces = [
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'),
      { ...makePiece('knight', 'white', 'k4'), hasPromotionChain: true },
      makePiece('king', 'black', 'a8'), makePiece('pawn', 'black', 'j6'), makePiece('pawn', 'black', 'l7'),
    ];
    const state = makeEmptyState(pieces);
    state.board = { files: 12, ranks: 8 };
    const seated = activateDraftModifiers(withTwoVsOneSeats(state), [
      { id: REJECT, sourceColor: 'white', sourceSeat: 'A' },
      { id: REJECT, sourceColor: 'white', sourceSeat: 'B' },
    ]);
    return { ...seated, seats: { ...seated.seats!, index: 2 } };
  }

  it('an event set off on B\'s move is B\'s, and Mastery credits only B', () => {
    const state = chessEngine.applyMove(bothFriendsDraft(), { from: 'k4', to: 'j6', playerColor: 'white' });
    const events = state.eventHistory.filter(e => e.modifierId === REJECT);
    expect(events).toHaveLength(1);
    expect(events[0].seat).toBe('B');
    const facts = (seat: 'A' | 'B') => gameFacts(finished(state), 'white', { opponent: 'online', matchMode: 'online', drafted: [REJECT], seat })!;
    expect(facts('B').cardUse?.[REJECT]?.events).toBe(1);
    expect(facts('A').cardUse?.[REJECT]?.events).toBe(0);
  });

  it('a card only one friend drafted: its events are that friend\'s, whoever set them off', () => {
    const base = bothFriendsDraft();
    const state = { ...base, activeModifiers: base.activeModifiers.filter(m => m.sourceSeat !== 'B') };
    const next = appendGameEvent(state, { ply: 1, type: 'modifier', modifierId: REJECT, title: 'Reject Queen, Embrace Knight', message: 'x' });
    expect(next.eventHistory[next.eventHistory.length - 1]?.seat).toBe('A');
  });

  it('an event with no seat, from a card both friends drafted, credits neither friend', () => {
    const state = bothFriendsDraft();
    state.eventHistory = [{ id: 'e', ply: 1, type: 'modifier', modifierId: REJECT, title: 'Reject Queen, Embrace Knight', message: 'x', color: 'white' }];
    for (const seat of ['A', 'B'] as const) {
      expect(gameFacts(finished(state), 'white', { opponent: 'online', matchMode: 'online', drafted: [REJECT], seat })!.cardUse?.[REJECT]?.events).toBe(0);
    }
  });

  it('an event about every side (no colour) credits each friend who drafted the card, as in 1v1', () => {
    const state = bothFriendsDraft();
    state.eventHistory = [{ id: 'e', ply: 1, type: 'modifier', modifierId: REJECT, title: 'Reject Queen, Embrace Knight', message: 'x' }];
    for (const seat of ['A', 'B'] as const) {
      expect(gameFacts(finished(state), 'white', { opponent: 'online', matchMode: 'online', drafted: [REJECT], seat })!.cardUse?.[REJECT]?.events).toBe(1);
    }
  });

  it('an event set off by the bot goes to the one drafting friend with a piece on its squares', () => {
    const base = bothFriendsDraft();
    const state = { ...base, seats: { ...base.seats!, index: 1 }, turn: 'black' as const };
    const next = appendGameEvent(state, { ply: 1, type: 'modifier', modifierId: REJECT, title: 'Reject Queen, Embrace Knight', message: 'x', squares: ['k4'] });
    expect(next.eventHistory[next.eventHistory.length - 1]?.seat).toBe('B');
  });

  it('the 2v1 stats line counts card events per friend too, and old events with no seat still load', () => {
    const state = finished(chessEngine.applyMove(bothFriendsDraft(), { from: 'k4', to: 'j6', playerColor: 'white' }));
    const line = (seat: 'A' | 'B') =>
      statLineFromState(state, 'white', { gameKey: 'team:x', kind: 'team', finishedAt: 0, drafted: [REJECT], seat })!;
    expect(line('B').events[REJECT]).toBe(1);
    expect(line('A').events[REJECT]).toBeUndefined();
    // An event saved before seats (no seat) from a card both drafted: neither friend gets it, and nothing throws.
    const old = { ...state, eventHistory: state.eventHistory.map(({ seat: _seat, ...event }) => event) };
    expect(statLineFromState(old, 'white', { gameKey: 'team:x', kind: 'team', finishedAt: 0, drafted: [REJECT], seat: 'B' })!.events[REJECT]).toBeUndefined();
  });

  it('a normal game has no event seats', () => {
    const state = startReplayState('plain', 1, [LUNCH], []);
    const next = appendGameEvent(state, { ply: 1, type: 'modifier', modifierId: LUNCH, title: 'Lunch Break', message: 'x' });
    expect(next.eventHistory[next.eventHistory.length - 1]?.seat).toBeUndefined();
  });
});
