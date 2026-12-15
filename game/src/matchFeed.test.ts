import { describe, expect, it } from 'vitest';
import { chessEngine, type GameEvent, type GameState } from '@pigeon-chess/game-core';
import { cardEventLines, devScenarioEventLines, formatEventMessage, getModifierEventBannerMessage, pickBannerEvent, boardDialogue, flushWaitingLines, withWaitingLines, type MatchChatEntry } from './matchFeed';

function event(id: string, modifierId: string): GameEvent {
  return { id, ply: 1, type: 'modifier', modifierId, title: id, message: id };
}

describe('banner event choice', () => {
  const lava = event('lava', 'MOD-A002');
  const review = event('review', 'MOD-B008');

  it('prefers a board event over Reginald commentary from the same move', () => {
    expect(pickBannerEvent([lava, review], null)).toBe(lava);
  });

  it('still shows Reginald when he is the only new event', () => {
    expect(pickBannerEvent([lava, review], 'lava')).toBe(review);
  });

  it('returns null when nothing new arrived', () => {
    expect(pickBannerEvent([lava], 'lava')).toBeNull();
  });
});

describe('banner message', () => {
  it('names the players instead of white and black', () => {
    const event = { id: 'e1', ply: 4, type: 'modifier', title: 'Smoke', message: 'The black side sees through it.' } as GameEvent;
    expect(getModifierEventBannerMessage(event, 'Player', 'Chick')).toBe("Smoke: Chick's side sees through it.");
  });
});

describe('event message labels (#178)', () => {
  it('drops "the" before a side name', () => {
    expect(formatEventMessage('A seagull carries the white pawn from g5 back to g4.', 'Ann', 'Bo'))
      .toBe("A seagull carries Ann's pawn from g5 back to g4.");
    expect(formatEventMessage('The black pawn on e2 guards the bishop on f1.', 'Ann', 'Bo'))
      .toBe("Bo's pawn on e2 guards the bishop on f1.");
  });

  it('keeps a capitalised side name as the subject', () => {
    expect(formatEventMessage('White shoos Gerald away.', 'Ann', 'Bo')).toBe('Ann shoos Gerald away.');
    expect(formatEventMessage('Black must move a pawn.', 'Ann', 'Bo')).toBe('Bo must move a pawn.');
  });

  it('keeps plain side names', () => {
    expect(formatEventMessage('Check on white. Then black.', 'Ann', 'Bo')).toBe('Check on Ann. Then Bo.');
  });
});

describe('withWaitingLines', () => {
  const line = (id: string): MatchChatEntry => ({ id, order: 1, ply: 1, author: 'Chick', text: 'Hi', source: 'bot', avatarLabel: 'C' });

  it('shows nothing extra while the match is on', () => {
    const chat = [line('a')];
    expect(withWaitingLines(chat, line('b'), [line('c')], 'active')).toBe(chat);
  });

  it('shows the waiting lines at once when the match is over', () => {
    const out = withWaitingLines([line('a')], line('b'), [line('c')], 'checkmate');
    expect(out.map(entry => entry.id)).toEqual(['a', 'b', 'c']);
    expect(out[1]).toMatchObject({ shownInDialogue: true, spokenLive: true });
  });

  it('never shows a line twice once the bubble has added it', () => {
    const out = withWaitingLines([line('a'), line('b')], line('b'), [], 'resigned');
    expect(out.map(entry => entry.id)).toEqual(['a', 'b']);
  });
});

describe('boardDialogue', () => {
  const line: MatchChatEntry = { id: 'twins', order: 1, ply: 9, author: 'Priya', text: '...your fault.', source: 'bot', avatarLabel: 'P' };

  it('shows the waiting line over the board while the match is on', () => {
    expect(boardDialogue(line, 'active')).toBe(line);
    expect(boardDialogue(line, 'draft')).toBe(line);
  });

  it('keeps the board clean after the match, so See board shows no bubble (#817)', () => {
    for (const status of ['checkmate', 'draw', 'resigned', 'timeout', 'abandoned'] as const) {
      expect(boardDialogue(line, status)).toBeNull();
    }
    // The line is not lost: it is in Moves and chat.
    expect(withWaitingLines([], line, [], 'checkmate').map(entry => entry.id)).toEqual(['twins']);
  });
});

describe('flushWaitingLines', () => {
  const line = (id: string): MatchChatEntry => ({ id, order: 1, ply: 9, author: 'Priya', text: '...your fault.', source: 'bot', avatarLabel: 'P' });

  it('leaves the speech box alone while the match is on', () => {
    expect(flushWaitingLines([], line('a'), [line('b')], 'active')).toBeNull();
    expect(flushWaitingLines([], line('a'), [], 'draft')).toBeNull();
  });

  it('has nothing to do when no line waits', () => {
    expect(flushWaitingLines([line('a')], null, [], 'checkmate')).toBeNull();
  });

  it('moves the waiting lines into the chat as read when the match ends (#817)', () => {
    const out = flushWaitingLines([line('a')], line('b'), [line('c')], 'checkmate');
    expect(out?.map(entry => entry.id)).toEqual(['a', 'b', 'c']);
    // Saved as read, so a reload of the finished match does not queue them again.
    expect(out?.slice(1).every(entry => entry.shownInDialogue && entry.spokenLive)).toBe(true);
  });
});

describe('card event lines for dev scenarios (#1244)', () => {
  const at = (ply: number, modifierId: string, message: string) => ({ id: `${modifierId}-${ply}`, ply, type: 'modifier' as const, modifierId, title: modifierId, message });
  const state = (events: ReturnType<typeof at>[]) => ({ ...chessEngine.getInitialState(), eventHistory: events }) as GameState;

  it('words each line as the feed does, naming the sides White and Black', () => {
    expect(cardEventLines(state([at(1, 'Vent', 'The white knight is taken by the black rook.')]))).toEqual(["Vent: White's knight is taken by Black's rook."]);
  });

  it('skips events before the first move, as the feed does', () => {
    expect(cardEventLines(state([at(0, 'Setup', 'Pieces change.'), at(2, 'Later', 'Something.')]))).toEqual(['Later: Something.']);
  });

  it('gives lines only to dev scenarios, never to real lessons', () => {
    const s = state([at(1, 'Vent', 'Something.')]);
    expect(devScenarioEventLines('dev:moneyball-vent', s)).toEqual(['Vent: Something.']);
    expect(devScenarioEventLines('MOD-A003', s)).toBeNull();
  });
});
