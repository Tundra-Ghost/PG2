import { describe, expect, it } from 'vitest';
import { emptyTotals } from '../../../../packages/game-core/src/stats/totals';
import { buildSections, formatMs, formatRecordValue, funFacts, playedKinds, wldLine, type OwnStats } from './statsView';

function own(over: Partial<OwnStats> = {}): OwnStats {
  const { opponents: _o, ...rest } = emptyTotals();
  return { ...rest, distinctOpponents: 0, mostPlayed: null, ...over };
}

describe('stats view', () => {
  it('formats times and record values', () => {
    expect(formatMs(800)).toBe('0.8s');
    expect(formatMs(65_000)).toBe('1m 5s');
    expect(formatMs(3_780_000)).toBe('1h 3m');
    expect(formatMs(null)).toBe('–');
    expect(formatRecordValue(1, 'moves')).toBe('1 move');
    expect(formatRecordValue(12, 'plies')).toBe('12 half-moves');
    expect(formatRecordValue(1450, 'elo')).toBe('1,450');
  });

  it('reads win, loss and draw lines', () => {
    expect(wldLine({ games: 4, wins: 3, losses: 1, draws: 0 })).toBe('3 W, 1 L, 0 D (75% won)');
    expect(wldLine(undefined)).toBe('No games');
  });

  it('leaves out sections with nothing to show', () => {
    const empty = buildSections(own()).map(s => s.id);
    expect(empty).not.toContain('captures');
    expect(empty).not.toContain('rating');
    const full = own({
      all: { games: 2, wins: 1, losses: 1, draws: 0 },
      detailGames: 2,
      captured: { pawn: 3, queen: 1 },
      lost: { knight: 1 },
      capturedBy: { bishop: 4 },
      endings: { 'win:checkmate': 1, 'loss:resigned': 1 },
      elo: { low: 1180, ranked: 2, upsets: 0 },
    });
    const sections = buildSections(full);
    expect(sections.map(s => s.id)).toEqual(expect.arrayContaining(['results', 'captures', 'checks', 'rating']));
    const captures = sections.find(s => s.id === 'captures')!.rows;
    expect(captures).toContainEqual({ label: 'Pawns captured', value: '3' });
    expect(captures).toContainEqual({ label: 'Favourite capturer', value: 'Bishops' });
    const results = sections.find(s => s.id === 'results')!.rows;
    expect(results).toContainEqual({ label: 'Won by checkmate', value: '1' });
    expect(results).toContainEqual({ label: 'Lost by resignation', value: '1' });
  });

  it('lists only kinds played and writes friendly facts', () => {
    expect(playedKinds(own({ byKind: { ranked: { games: 1, wins: 1, losses: 0, draws: 0 } } }))).toEqual(['ranked']);
    const facts = funFacts(own({ captured: { pawn: 1 }, loneKingWins: 2 }));
    expect(facts[0]).toBe('You have eaten 1 pawn. That is a lot of breadcrumbs.');
    expect(facts.join(' ')).toContain('2 times');
  });

  it('shows puzzles solved and replays watched when the server sends them', () => {
    expect(buildSections(own()).map(s => s.id)).not.toContain('extras');
    const extras = buildSections(own({ counters: { puzzlesSolved: 3, replaysWatched: 1200 } })).find(s => s.id === 'extras')!;
    expect(extras.title).toBe('Puzzles and replays');
    expect(extras.rows).toEqual([
      { label: 'Puzzles solved', value: '3' },
      { label: 'Replays watched', value: '1,200' },
    ]);
  });

  it('counts lost queens instead of guessing in how many games they were lost', () => {
    const facts = funFacts(own({ detailGames: 10, lost: { queen: 12 } }));
    expect(facts.join(' ')).toContain('12 Queens across 10 games');
    expect(facts.join(' ')).not.toContain('120%');
  });

  it('never mentions unannounced features', () => {
    const text = JSON.stringify(buildSections(own({ all: { games: 1, wins: 1, losses: 0, draws: 0 } }))) + funFacts(own()).join(' ');
    expect(text.toLowerCase()).not.toMatch(/nuke|kill ?streak/);
  });
});
