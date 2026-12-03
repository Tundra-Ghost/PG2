import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { getEggBotMove } from '../engine/bot';
import { appendGameEvent } from '../engine/gameLoop';
import type { GameState } from '../engine/types';
import { MODIFIER_IDS } from '../modifiers/ids';
import { applyReplayAction, startReplayState } from '../replay/replay';
import { gameFacts } from './facts';
import { moneyballDef } from '../modifiers/definitions/moneyball';
import { makePiece } from '../modifiers/testHelpers';

const LUNCH = MODIFIER_IDS.lunchBreak;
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

