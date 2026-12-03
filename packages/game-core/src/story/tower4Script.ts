import type { StoryLine } from './tower1Npcs';
import type { DiplomatView } from './boss/diplomat';
import { FINAL_OFFER_LINES, REFUSAL_SESSION_LINES, SESSION_LINES, TREATIES } from './boss/diplomatData';

/** Tower 4 tutorial notes (tower-4.md section 12), shown once on the first Tower 4 run. */
export const TOWER_4_TIPS: Readonly<Record<string, string>> = {
  fogCard: 'Fog cards hide parts of the board. The cyan shading is fog. Bots see only what you see.',
  fogMatch: 'In fog you see near your own pieces. Footprints, Flashlight and Cat Mode help you see more.',
  masked: 'A Masked node hides what it is until you arrive. It pays 15 more Feathers.',
  reflection: 'Your Reflection brings a copy of your own cards. Choose carefully.',
  treaty: 'The Diplomat offers terms. Read Accept and Refuse, then tap one. You move once before it starts.',
  noted: 'Noted: refusing cost nothing now, but in later Sessions it makes the next refusal cost more.',
};

const lines = (prefix: string, items: readonly { speaker: string | null; text: string }[]): StoryLine[] =>
  items.map((l, i) => ({ id: `${prefix}.${i}`, speaker: l.speaker, text: l.text }));

/** The Diplomat's lines for what just changed (tower-4.md section 10). */
export function diplomatLines(was: DiplomatView | null, now: DiplomatView, options: { unravelling: boolean }): StoryLine[] {
  const r = now.round;
  if (was && now.session > was.session) {
    if (now.session === 2 && now.sessionReason === 'refusals') return lines(`session2r.${r}`, REFUSAL_SESSION_LINES);
    return lines(`session${now.session}.${r}`, SESSION_LINES[now.session]);
  }
  if (was && !was.closed && now.closed) {
    return lines(`final.${r}`, now.masks === 2 ? FINAL_OFFER_LINES.refused : FINAL_OFFER_LINES.accepted);
  }
  // A Treaty laid.
  if (now.treaty && now.treaty.laidRound !== was?.treaty?.laidRound && now.treaty.id !== 'finalOffer') {
    return [{ id: `treaty.${now.treaty.id}.${r}`, speaker: 'Diplomat', text: TREATIES[now.treaty.id].line }];
  }
  // A Treaty answered.
  if (was?.treaty && !now.treaty && was.treaty.id !== 'finalOffer') {
    const def = TREATIES[was.treaty.id];
    const accepted = Object.values(now.stats.accepted).reduce((a, b) => a + (b ?? 0), 0) > Object.values(was.stats.accepted).reduce((a, b) => a + (b ?? 0), 0);
    const out: StoryLine[] = [{ id: `answer.${was.treaty.id}.${r}`, speaker: 'Viktor', text: accepted ? (was.treaty.id === 'border' && options.unravelling ? 'Borders. Lines. Files. All lines.' : def.onAccept) : def.onRefuse }];
    if (now.stats.noted > was.stats.noted) out.push({ id: `noted.${r}`, speaker: 'Diplomat', text: 'Noted.' });
    return out;
  }
  return [];
}
