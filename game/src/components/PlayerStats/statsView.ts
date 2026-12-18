import {
  ALL_MODIFIERS,
  FIRST_LABELS,
  RECORD_LABELS,
  type FirstKey,
  type PersonalRecordKey,
  type PlayerTotals,
  type RecordUnit,
  type StatCounters,
  type StatKind,
  type WLD,
} from '../../gameCoreLite';

/**
 * The Stats screen's words and numbers (docs/stats/catalog.md). Pure, so the
 * screen stays small and the numbers are tested.
 */

/** What /api/stats/me sends: the totals less other accounts' ids. */
export type OwnStats = Omit<PlayerTotals, 'opponents'> & {
  distinctOpponents: number;
  mostPlayed: { name: string; games: number } | null;
  /** Browser-reported counters. Missing from an older server. */
  counters?: StatCounters;
};

export interface StatRow {
  label: string;
  value: string;
}

export interface StatSection {
  id: SectionId;
  title: string;
  rows: StatRow[];
}

export type SectionId =
  | 'results' | 'captures' | 'checks' | 'moves' | 'clock' | 'streaks' | 'openings' | 'cards' | 'rating' | 'story' | 'extras' | 'more';

export const SECTION_TITLES: Record<SectionId, string> = {
  results: 'Results',
  captures: 'Captures and losses',
  checks: 'Checks and mates',
  moves: 'Moves',
  clock: 'Clock and time',
  streaks: 'Streaks and habits',
  openings: 'Openings',
  cards: 'Cards',
  rating: 'Rating',
  story: 'Story, Coach and 2v1',
  extras: 'Puzzles and replays',
  more: 'Opponents',
};

export const KIND_LABELS: Record<StatKind, string> = {
  ranked: 'Ranked',
  casual: 'Casual',
  bot: 'Bots',
  story: 'Story',
  team: '2v1',
  local: 'Local',
  coach: 'Coach',
};

const PIECES = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'] as const;
const PIECE_NAMES: Record<string, string> = {
  pawn: 'Pawns', knight: 'Knights', bishop: 'Bishops', rook: 'Rooks', queen: 'Queens', king: 'Kings',
};
const ENDINGS: Record<string, string> = {
  checkmate: 'checkmate', resigned: 'resignation', timeout: 'time', abandoned: 'abandonment',
  stalemate: 'stalemate', '50-move': '50-move rule', threefold: 'repetition', insufficient: 'insufficient material',
  agreement: 'agreement', 'timeout-insufficient': 'time, no mating material', other: 'other',
};
const BOSS_NAMES: Record<string, string> = {
  prodigy: 'Wren', archivist: 'The Archivist', groundskeeper: 'The Groundskeeper', diplomat: 'The Diplomat', flock: 'The Flock',
};
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const cardName = (id: string) => ALL_MODIFIERS.find(card => card.id === id)?.name ?? id;
const n = (value: number) => value.toLocaleString('en-US');
const points = (value: number) => `${n(value)} ${value === 1 ? 'point' : 'points'}`;
export const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '–');
const avg = (total: number, count: number, digits = 1) => (count > 0 ? (total / count).toFixed(digits) : '–');
const sumOf = (map: Partial<Record<string, number>>) => Object.values(map).reduce<number>((a, b) => a + (b ?? 0), 0);
const top = <T>(entries: [string, T][], score: (v: T) => number) => [...entries].sort((a, b) => score(b[1]) - score(a[1]) || a[0].localeCompare(b[0]))[0];

/** "3h 4m", "2m 5s", "12s", "0.8s". */
export function formatMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '–';
  if (ms < 10_000) return `${(ms / 1000).toFixed(1)}s`;
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

export function formatDate(at: number | null | undefined): string {
  if (!at) return '–';
  return new Date(at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function formatRecordValue(value: number, unit: RecordUnit): string {
  switch (unit) {
    case 'ms':
      return formatMs(value);
    case 'moves':
      return `${n(value)} ${value === 1 ? 'move' : 'moves'}`;
    case 'plies':
      return `${n(value)} ${value === 1 ? 'half-move' : 'half-moves'}`;
    case 'points':
      return `${n(value)} ${value === 1 ? 'point' : 'points'}`;
    case 'games':
      return `${n(value)} ${value === 1 ? 'game' : 'games'}`;
    case 'elo':
      return n(value);
    default:
      return n(value);
  }
}

export const recordLabel = (key: PersonalRecordKey) => RECORD_LABELS[key]?.label ?? key;
export const firstLabel = (key: FirstKey) => FIRST_LABELS[key] ?? key;

export function wldLine(w: WLD | undefined): string {
  if (!w || w.games === 0) return 'No games';
  return `${n(w.wins)} W, ${n(w.losses)} L, ${n(w.draws)} D (${pct(w.wins, w.games)} won)`;
}

/** The kinds this player has played, for the results filter. */
export function playedKinds(stats: OwnStats): StatKind[] {
  return (Object.keys(KIND_LABELS) as StatKind[]).filter(kind => (stats.byKind[kind]?.games ?? 0) > 0);
}

function endingRows(stats: OwnStats, prefix: 'win' | 'loss' | 'draw'): StatRow[] {
  return Object.entries(stats.endings)
    .filter(([key]) => key.startsWith(`${prefix}:`))
    .sort((a, b) => b[1] - a[1])
    .map(([key, count]) => ({
      label: `${prefix === 'win' ? 'Won by' : prefix === 'loss' ? 'Lost by' : 'Drawn by'} ${ENDINGS[key.split(':')[1]] ?? key.split(':')[1]}`,
      value: n(count),
    }));
}

function favouriteMove(map: Record<string, WLD>): string {
  const best = top(Object.entries(map), w => w.games);
  return best ? `${best[0]} (${n(best[1].games)} games, ${pct(best[1].wins, best[1].games)} won)` : '–';
}

/** Every section with its rows. Sections with nothing to say are left out. */
export function buildSections(stats: OwnStats): StatSection[] {
  const g = stats.all.games;
  const d = stats.detailGames;
  const pieceRows = (map: Partial<Record<string, number>>, verb: string) =>
    PIECES.filter(p => (map[p] ?? 0) > 0).map(p => ({ label: `${PIECE_NAMES[p]} ${verb}`, value: n(map[p] ?? 0) }));
  const otherCaptured = sumOf(stats.captured) - PIECES.reduce((s, p) => s + (stats.captured[p] ?? 0), 0);
  const capturer = top(Object.entries(stats.capturedBy) as [string, number][], v => v);
  const mating = top(Object.entries(stats.mateBy).filter(([k]) => !['castle', 'enPassant', 'promotion', 'ability'].includes(k)), v => v);
  const favouriteCard = top(Object.entries(stats.cards), c => c.games);
  const bestCard = top(Object.entries(stats.cards).filter(([, c]) => c.games >= 5), c => c.wins / c.games);
  const busiest = top(Object.entries(stats.cardEvents), v => v);
  const opening = top(Object.entries(stats.openings), v => v);
  const hour = stats.hours.indexOf(Math.max(...stats.hours));
  const weekday = stats.weekdays.indexOf(Math.max(...stats.weekdays));
  const bosses = Object.entries(stats.story.bosses).filter(([, b]) => (b?.won ?? 0) > 0).map(([id]) => BOSS_NAMES[id] ?? id);

  const sections: StatSection[] = [
    {
      id: 'results',
      title: SECTION_TITLES.results,
      rows: [
        { label: 'Games', value: n(g) },
        { label: 'Wins', value: n(stats.all.wins) },
        { label: 'Losses', value: n(stats.all.losses) },
        { label: 'Draws', value: n(stats.all.draws) },
        { label: 'Win rate', value: pct(stats.all.wins, g) },
        ...endingRows(stats, 'win'),
        ...endingRows(stats, 'loss'),
        ...endingRows(stats, 'draw'),
        { label: 'As White', value: wldLine(stats.byColor.white) },
        { label: 'As Black', value: wldLine(stats.byColor.black) },
        ...Object.entries(stats.byTime).filter(([, w]) => w.games > 0).map(([tc, w]) => ({ label: `${tc[0].toUpperCase()}${tc.slice(1)}`, value: wldLine(w) })),
        ...Object.entries(stats.byBot).map(([bot, w]) => ({ label: `Against ${bot[0].toUpperCase()}${bot.slice(1)}`, value: wldLine(w) })),
        { label: 'Games you let expire', value: n(stats.abandonedByMe) },
      ],
    },
    {
      id: 'captures',
      title: SECTION_TITLES.captures,
      rows: d === 0 ? [] : [
        { label: 'Pieces captured', value: n(sumOf(stats.captured)) },
        ...pieceRows(stats.captured, 'captured'),
        ...(otherCaptured > 0 ? [{ label: 'Other pieces captured', value: n(otherCaptured) }] : []),
        { label: 'Pieces lost', value: n(sumOf(stats.lost)) },
        ...pieceRows(stats.lost, 'lost'),
        { label: 'Material won', value: points(stats.materialWon) },
        { label: 'Material lost', value: points(stats.materialLost) },
        { label: 'Favourite capturer', value: capturer ? (PIECE_NAMES[capturer[0]] ?? capturer[0]) : '–' },
        { label: 'Games with no captures', value: n(stats.noCaptureGames) },
        { label: 'Wins with only the King left', value: n(stats.loneKingWins) },
        { label: 'Biggest lead', value: points(stats.maxLead) },
        { label: 'Biggest deficit', value: points(stats.maxDeficit) },
        { label: 'Comebacks (won from 5+ down)', value: n(stats.comebacks) },
        { label: 'Leads lost (lost from 5+ up)', value: n(stats.thrown) },
      ],
    },
    {
      id: 'checks',
      title: SECTION_TITLES.checks,
      rows: d === 0 && stats.mates === 0 ? [] : [
        { label: 'Checks given', value: n(stats.checksGiven) },
        { label: 'Checks received', value: n(stats.checksReceived) },
        { label: 'Checkmates given', value: n(stats.mates) },
        { label: 'Favourite mating piece', value: mating ? (PIECE_NAMES[mating[0]]?.replace(/s$/, '') ?? mating[0]) : '–' },
        { label: 'Mates by a pawn', value: n(stats.mateBy.pawn ?? 0) },
        { label: 'Mates by castling', value: n(stats.mateBy.castle ?? 0) },
        { label: 'Mates by en passant', value: n(stats.mateBy.enPassant ?? 0) },
        { label: 'Mates by promotion', value: n(stats.mateBy.promotion ?? 0) },
        { label: 'Mates by a card ability', value: n(stats.mateBy.ability ?? 0) },
      ],
    },
    {
      id: 'moves',
      title: SECTION_TITLES.moves,
      rows: [
        { label: 'Moves played', value: n(stats.myMoves) },
        { label: 'Average game length', value: `${avg(stats.plies, g)} half-moves` },
        { label: 'Short wins (25 moves or fewer)', value: n(stats.miniatures) },
        { label: 'Marathons (100+ half-moves)', value: n(stats.marathons) },
        { label: 'Castled kingside', value: n(stats.castles.kingside) },
        { label: 'Castled queenside', value: n(stats.castles.queenside) },
        { label: 'Games without castling', value: n(stats.noCastleGames) },
        { label: 'Promotions', value: n(sumOf(stats.promotions)) },
        { label: 'Underpromotions', value: n(stats.underpromotions) },
        { label: 'En passant captures', value: n(stats.enPassant) },
        { label: 'Card ability moves', value: n(stats.abilityMoves) },
        { label: 'Ability captures', value: n(stats.abilityCaptures) },
        { label: 'Extra turns', value: n(stats.extraTurns) },
        { label: 'Squares travelled', value: n(stats.distance) },
        { label: 'Moves to first capture', value: avg(stats.firstCaptureMoves.total, stats.firstCaptureMoves.games) },
      ],
    },
    {
      id: 'clock',
      title: SECTION_TITLES.clock,
      rows: [
        { label: 'Time in games', value: formatMs(stats.timeMs) },
        { label: 'Average game', value: formatMs(stats.timedGames > 0 ? stats.timeMs / stats.timedGames : null) },
        { label: 'Time thinking', value: formatMs(stats.think.totalMs) },
        { label: 'Average move', value: formatMs(stats.think.count > 0 ? stats.think.totalMs / stats.think.count : null) },
        { label: 'Fastest move', value: formatMs(stats.think.fastestMs) },
        { label: 'Longest think', value: formatMs(stats.think.slowestMs) },
      ],
    },
    {
      id: 'streaks',
      title: SECTION_TITLES.streaks,
      rows: [
        { label: 'Current win streak', value: n(stats.streak.win) },
        { label: 'Longest win streak', value: n(stats.records.longestWinStreak?.value ?? 0) },
        { label: 'Longest unbeaten run', value: n(stats.streak.unbeatenBest) },
        { label: 'Longest losing run', value: n(stats.streak.losingBest) },
        { label: 'Days played', value: n(stats.days.count) },
        { label: 'Most days in a row', value: n(stats.days.bestRun) },
        { label: 'First game', value: formatDate(stats.firstAt) },
        { label: 'Favourite hour (UTC)', value: g > 0 ? `${String(hour).padStart(2, '0')}:00` : '–' },
        { label: 'Favourite day', value: g > 0 ? WEEKDAYS[weekday] : '–' },
      ],
    },
    {
      id: 'openings',
      title: SECTION_TITLES.openings,
      rows: d === 0 ? [] : [
        { label: 'Favourite first move', value: favouriteMove(stats.firstMoves) },
        { label: 'Favourite reply as Black', value: favouriteMove(stats.replies) },
        { label: 'Most played opening', value: opening ? opening[0] : '–' },
      ],
    },
    {
      id: 'cards',
      title: SECTION_TITLES.cards,
      rows: [
        { label: 'Games with cards', value: n(stats.draftedGames) },
        { label: 'Games without cards', value: n(stats.noCardGames) },
        { label: 'Favourite card', value: favouriteCard ? `${cardName(favouriteCard[0])} (${n(favouriteCard[1].games)})` : '–' },
        { label: 'Best card (5+ games)', value: bestCard ? `${cardName(bestCard[0])} (${pct(bestCard[1].wins, bestCard[1].games)} won)` : '–' },
        { label: 'Different cards drafted', value: `${n(Object.keys(stats.cards).length)} of ${ALL_MODIFIERS.length}` },
        { label: 'Different cards won with', value: `${n(Object.values(stats.cards).filter(c => c.wins > 0).length)} of ${ALL_MODIFIERS.length}` },
        { label: 'Card events fired', value: n(stats.events) },
        { label: 'Busiest card', value: busiest ? `${cardName(busiest[0])} (${n(busiest[1])} events)` : '–' },
        { label: 'Average draft cost', value: avg(stats.draftCost, stats.draftedGames) },
        { label: 'Curses taken', value: n(stats.curses) },
        { label: 'Random drafts', value: n(stats.randomDrafts) },
        { label: 'Fog of War games', value: n(stats.fogGames) },
      ],
    },
    {
      id: 'rating',
      title: SECTION_TITLES.rating,
      rows: stats.elo.ranked === 0 ? [] : [
        { label: 'Ranked games', value: n(stats.elo.ranked) },
        { label: 'Peak Elo', value: stats.records.peakElo ? n(stats.records.peakElo.value) : '–' },
        { label: 'Lowest Elo', value: stats.elo.low !== null ? n(stats.elo.low) : '–' },
        { label: 'Best win', value: stats.records.bestWin ? `against ${n(stats.records.bestWin.value)}` : '–' },
        { label: 'Biggest gain', value: stats.records.biggestEloGain ? `+${n(stats.records.biggestEloGain.value)}` : '–' },
        { label: 'Upsets (beat someone 200+ higher)', value: n(stats.elo.upsets) },
      ],
    },
    {
      id: 'story',
      title: SECTION_TITLES.story,
      rows: [
        ...(stats.story.matches > 0
          ? [
              { label: 'Story matches', value: wldLine({ games: stats.story.matches, wins: stats.story.wins, losses: stats.story.matches - stats.story.wins, draws: 0 }).replace(/, 0 D/, '') },
              { label: 'Bosses beaten', value: bosses.length > 0 ? bosses.join(', ') : 'None yet' },
              ...(stats.story.flockSittingBest > 0 ? [{ label: 'Highest Flock Sitting', value: n(stats.story.flockSittingBest) }] : []),
              ...(stats.story.scriptsBroken > 0 ? [{ label: 'Archivist Scripts broken', value: n(stats.story.scriptsBroken) }] : []),
              ...(stats.story.hedges + stats.story.trampled > 0 ? [{ label: 'Hedges grown, tramples', value: `${n(stats.story.hedges)}, ${n(stats.story.trampled)}` }] : []),
              ...(stats.story.treatiesLaid > 0 ? [{ label: 'Treaties laid, accepted', value: `${n(stats.story.treatiesLaid)}, ${n(stats.story.treatiesAccepted)}` }] : []),
            ]
          : []),
        ...(stats.coachGraduations > 0 ? [{ label: 'Coach graduations', value: n(stats.coachGraduations) }] : []),
        ...(stats.team.games > 0
          ? [
              { label: '2v1 games', value: `${n(stats.team.games)} (${n(stats.team.wins)} won)` },
              { label: '2v1 revives', value: n(stats.team.revives) },
            ]
          : []),
      ],
    },
    {
      id: 'extras',
      title: SECTION_TITLES.extras,
      rows: stats.counters
        ? [
            { label: 'Puzzles solved', value: n(stats.counters.puzzlesSolved ?? 0) },
            { label: 'Replays watched', value: n(stats.counters.replaysWatched ?? 0) },
          ]
        : [],
    },
    {
      id: 'more',
      title: SECTION_TITLES.more,
      rows: [
        { label: 'Different opponents', value: n(stats.distinctOpponents) },
        { label: 'Most played', value: stats.mostPlayed ? `${stats.mostPlayed.name} (${n(stats.mostPlayed.games)})` : '–' },
        { label: 'Friend challenges', value: n(stats.friendChallenges) },
        { label: 'Games against guests', value: n(stats.guestGames) },
      ],
    },
  ];
  return sections.filter(section => section.rows.length > 0);
}

/** A few light lines about the numbers. Never about other players. */
export function funFacts(stats: OwnStats): string[] {
  const facts: string[] = [];
  const pawns = stats.captured.pawn ?? 0;
  if (pawns > 0) facts.push(`You have eaten ${n(pawns)} ${pawns === 1 ? 'pawn' : 'pawns'}. That is a lot of breadcrumbs.`);
  if (stats.distance > 0) facts.push(`Your pieces have walked ${n(stats.distance)} squares, about ${n(Math.round(stats.distance * 0.05))} metres on a park board.`);
  const queensLost = stats.lost.queen ?? 0;
  if (stats.detailGames >= 10 && queensLost > 0) facts.push(`You lost ${n(queensLost)} ${queensLost===1?'Queen':'Queens'} across ${n(stats.detailGames)} games with move records.`);
  if (stats.comebacks > 0) facts.push(`You came back from 5 or more points down ${n(stats.comebacks)} ${stats.comebacks === 1 ? 'time' : 'times'}.`);
  if (stats.loneKingWins > 0) facts.push(`You won with only your King left ${n(stats.loneKingWins)} ${stats.loneKingWins === 1 ? 'time' : 'times'}. Brave bird.`);
  if (stats.underpromotions > 0) facts.push(`You picked something other than a Queen on promotion ${n(stats.underpromotions)} ${stats.underpromotions === 1 ? 'time' : 'times'}.`);
  if (stats.days.bestRun >= 3) facts.push(`You once played ${n(stats.days.bestRun)} days in a row.`);
  return facts;
}
