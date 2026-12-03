import { describe, expect, it } from 'vitest';
import type { GameState, MoveRecord } from '@pigeon-chess/game-core';
import { gameFacts, LINES, reginaldReview, reviewTopics, type GameFacts } from './reginaldReview';

const rec = (by: 'white' | 'black', captured?: { type: string; color: 'white' | 'black' }, extra = {}): MoveRecord =>
  ({ move: { from: 'a1', to: 'a2', playerColor: by, ...extra }, pieceMoved: {}, pieceCaptured: captured, notation: 'x' }) as unknown as MoveRecord;
const finished = (history: MoveRecord[], status: GameState['status'], extra: Partial<GameState> = {}) =>
  ({ id: 'g', status, moveHistory: history, activeModifiers: [], turn: 'white', pieces: new Map(), ...extra }) as unknown as GameState;

const base: GameFacts = {
  outcome: 'win',
  how: 'checkmate',
  plies: 60,
  queenLost: false,
  comeback: false,
  threwLead: false,
  timeTrouble: false,
  modifierCount: 2,
  promoted: false,
  revived: false,
  boss: false,
};

describe('Reginald Beak reviews', () => {
  it('has at least 60 lines, all short, with no em dashes', () => {
    const all = Object.values(LINES).flat();
    expect(all.length).toBeGreaterThanOrEqual(60);
    for (const line of all) {
      expect(line).not.toMatch(/—/);
      expect(line.length).toBeLessThanOrEqual(70);
    }
    expect(new Set(all).size).toBe(all.length);
  });

  it('gives the same line for the same game', () => {
    expect(reginaldReview(base, 'game-1')).toBe(reginaldReview(base, 'game-1'));
  });

  it('picks the most telling facts first', () => {
    expect(reviewTopics({ ...base, boss: true, comeback: true })[0]).toBe('bossWin');
    expect(reviewTopics({ ...base, outcome: 'loss', queenLost: true })).toContain('queenLost');
    expect(reviewTopics({ ...base, outcome: 'loss', how: 'timeout' })).toContain('timeLoss');
    expect(reviewTopics({ ...base, revived: true })[0]).toBe('revived');
  });

  it('only uses lines that fit the result', () => {
    const lossPools = new Set(['loss', 'queenLost', 'quickLoss']);
    for (let i = 0; i < 50; i++) {
      const line = reginaldReview({ ...base, outcome: 'loss', plies: 20, queenLost: true }, `g${i}`);
      const topic = Object.entries(LINES).find(([, lines]) => lines.includes(line))![0];
      expect(lossPools.has(topic)).toBe(true);
    }
  });

  it('never says "you" in a game with no player side', () => {
    for (let i = 0; i < 50; i++) {
      const line = reginaldReview({ ...base, outcome: 'decided' }, `g${i}`);
      expect(line.toLowerCase()).not.toMatch(/\byou\b/);
    }
  });

  it('does not call a plain queen trade a comeback or a thrown lead', () => {
    const trade = [rec('black', { type: 'queen', color: 'white' }), rec('white', { type: 'queen', color: 'black' })];
    const won = gameFacts(finished(trade, 'resigned', { resignedBy: 'black' }), 'white')!;
    expect(won.outcome).toBe('win');
    expect(won.comeback).toBe(false);
    const lost = gameFacts(finished(trade, 'resigned', { resignedBy: 'white' }), 'white')!;
    expect(lost.threwLead).toBe(false);
    expect(lost.queenLost).toBe(true);
  });

  it('sees a real comeback, and none in local play', () => {
    const down = [rec('black', { type: 'queen', color: 'white' }), rec('white'), rec('black'), rec('white', { type: 'queen', color: 'black' }), rec('black'), rec('white', { type: 'rook', color: 'black' })];
    expect(gameFacts(finished(down, 'resigned', { resignedBy: 'black' }), 'white')!.comeback).toBe(true);
    expect(gameFacts(finished(down, 'resigned', { resignedBy: 'black' }))!.outcome).toBe('decided');
  });

  it('reads a 2v1 revive and skips the swing when moves were hidden', () => {
    const history = [rec('black', { type: 'queen', color: 'white' }), rec('white', undefined, { revive: true }), rec('black'), { ...rec('white'), hidden: true }];
    const f = gameFacts(finished(history, 'resigned', { resignedBy: 'black' }), 'white')!;
    expect(f.revived).toBe(true);
    expect(f.comeback).toBe(false);
  });
});
