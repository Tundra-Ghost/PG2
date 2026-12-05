import { describe, expect, it } from 'vitest';
import { MATCH_NAPKINS, startReplayState, withNapkins, type GameState } from '@pigeon-chess/game-core';
import { applyAction } from '../../savedBotReplay';
import { boardPickSquares, legalTargets, napkinBadges, napkinTrayReason, NAPKIN_STEPS } from './napkinPlay';
import { buildSquareViews } from '../Board/boardView';

const start = (): GameState => withNapkins(startReplayState('napkin-tray', 7, [], []), 'white');

describe('Napkin tray targets', () => {
  it('offers only what the engine allows', () => {
    const s = start();
    expect(legalTargets(s, MATCH_NAPKINS.pepTalk, [])).toHaveLength(8);
    // Every enemy piece but the King.
    expect(legalTargets(s, MATCH_NAPKINS.shoelaceTie, [])).toHaveLength(15);
    expect(legalTargets(s, MATCH_NAPKINS.umbrella, [])).not.toContain('e1');
    expect(napkinTrayReason(s, MATCH_NAPKINS.promotionSlip)).not.toBeNull();
    expect(napkinTrayReason(s, MATCH_NAPKINS.pepTalk)).toBeNull();
  });

  it('needs two targets for two-step Napkins', () => {
    expect(NAPKIN_STEPS[MATCH_NAPKINS.quickSwap]).toHaveLength(2);
    expect(NAPKIN_STEPS[MATCH_NAPKINS.promotionSlip][1].kind).toBe('promote');
  });

  it('blocks Napkins off Viktor turn and after one is played, and badges the piece', () => {
    const s = start();
    const played = applyAction(s, { t: 'napkin', id: MATCH_NAPKINS.shoelaceTie, targets: ['b8'] })!;
    expect(played).not.toBeNull();
    expect(napkinTrayReason(played, MATCH_NAPKINS.pepTalk)).toBe('One Napkin per match.');
    const badges = napkinBadges(played);
    expect([...badges.values()].map(b => b.mark)).toEqual(['T']);
    const views = buildSquareViews({ state: played, orientation: 'white', selected: null, legalMoves: [], showLegalMoves: false, checkSquare: null, lastFrom: null, lastTo: null, bursts: new Map(), viewer: 'white' } as never);
    expect(views.find(v => v.square === 'b8')?.napkinMark).toBe('T');
  });

  it('says why when it is not Viktor turn', () => {
    const black = withNapkins(startReplayState('napkin-tray', 7, [], []), 'black');
    expect(napkinTrayReason(black, MATCH_NAPKINS.pepTalk)).toBe('Play a Napkin on your turn.');
  });
});

describe('Napkin targets on the board', () => {
  it('the board highlights the same squares as the list, step by step', () => {
    const s = start();
    expect(boardPickSquares(s, null, [])).toBeNull();
    const pawns = boardPickSquares(s, MATCH_NAPKINS.pepTalk, [])!;
    expect(pawns).toEqual(legalTargets(s, MATCH_NAPKINS.pepTalk, []));
    expect(pawns).toContain('e2');
    // Every target picked: nothing left to tap.
    expect(boardPickSquares(s, MATCH_NAPKINS.pepTalk, ['e2'])).toBeNull();
  });

  it('a non-square step (Promotion Slip\'s piece) is picked from the list only', () => {
    const s = start();
    expect(boardPickSquares(s, MATCH_NAPKINS.promotionSlip, ['a7'])).toBeNull();
  });
});

describe('Tapping the board during a Napkin pick', () => {
  it('a highlighted square is picked; any other square only gets the hint', async () => {
    const { tapPick } = await import('../Board/Board');
    const picked: string[] = [];
    const info: string[] = [];
    const pick = { squares: ['e2', 'd2'] as const, onPick: (sq: string) => picked.push(sq), hint: 'Tap a highlighted square.' };
    tapPick(pick as never, 'e2', m => info.push(m));
    tapPick(pick as never, 'e4', m => info.push(m));
    expect(picked).toEqual(['e2']);
    expect(info).toEqual(['Tap a highlighted square.']);
  });
});
