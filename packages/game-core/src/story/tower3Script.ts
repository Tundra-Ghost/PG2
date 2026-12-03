import type { StoryLine } from './tower1Npcs';
import type { GroundskeeperView } from './boss/groundskeeper';
import { PLANTING_LINES, SEASON_LINES, TRAMPLE_SUMMER_LINES } from './boss/groundskeeperData';

/** Tower 3 tutorial notes (tower-3.md section 12), shown once on the first Tower 3 run. */
export const TOWER_3_TIPS: Readonly<Record<string, string>> = {
  overgrown: 'Overgrown: this match adds one more board card, shown when it starts. It pays 10 more Feathers.',
  seedling: 'She planted seedlings. In one round they grow into hedges that block everyone. Land on a seedling to trample it.',
  hedge: 'Hedges block both sides for 3 rounds, then wilt. They never grow next to a King.',
  trample: 'Trampling stops a hedge, but it annoys her. Trample 4 in one Season and the next Season starts.',
  compost: 'Compost: a piece that enters must stop there, and a knight on it misses its next move. It lasts 2 rounds.',
  ring: 'A Fairy Ring: pieces inside cannot be captured for 2 rounds. They can still move and capture out.',
};

const lines = (prefix: string, items: readonly { speaker: string | null; text: string }[]): StoryLine[] =>
  items.map((l, i) => ({ id: `${prefix}.${i}`, speaker: l.speaker, text: l.text }));

/** The Groundskeeper's lines for what just changed (tower-3.md section 10). */
export function groundskeeperLines(was: GroundskeeperView | null, now: GroundskeeperView, options: { unravelling: boolean }): StoryLine[] {
  const r = now.round;
  if (was && now.season > was.season) {
    return now.season === 2 && now.seasonReason === 'trample' ? lines(`season2t.${r}`, TRAMPLE_SUMMER_LINES) : lines(`season${now.season}.${r}`, SEASON_LINES[now.season]);
  }
  const pair = (key: keyof typeof PLANTING_LINES, viktor?: string): StoryLine[] => [
    { id: `${key}.${r}`, speaker: 'Groundskeeper', text: PLANTING_LINES[key].her },
    { id: `${key}.v.${r}`, speaker: 'Viktor', text: viktor ?? PLANTING_LINES[key].viktor },
  ];
  if (was && now.stats.trampled > was.stats.trampled) return pair('trample');
  const row = now.row;
  const before = was?.row ?? null;
  if (row && row.stage === 'seedling' && before?.stage !== 'seedling') return pair('planted', options.unravelling ? PLANTING_LINES.planted.viktor51 : undefined);
  if (row && row.stage === 'hedge' && before?.stage !== 'hedge') return pair('grows');
  if (row && row.stage === 'compost' && before?.stage !== 'compost') return pair('compost');
  if (!row && before?.stage === 'hedge') return pair('wilt');
  if (now.ring && !was?.ring) return pair('ring');
  if (was && now.stats.nowhere > was.stats.nowhere) return pair('nowhere');
  return [];
}
