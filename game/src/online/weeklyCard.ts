import { portable } from '../portable';
import { ALL_MODIFIERS, modifierOfTheWeek } from '../gameCoreLite';
import { SERVER_URL } from './serverUrl';

/** The Modifier of the Week: the server's answer when it is reachable, else this device's own week. */
export interface WeeklyCard {
  id: string;
  name: string;
  /** When this card's week ends (ISO), from the server. Missing for the device's own guess. */
  ends?: string;
}

/** The server clock minus this device's, from the last answer. 0 until the server answers. */
let offsetMs = 0;
/** Offsets beyond this are ignored: a broken answer must not move the week by days. */
const MAX_OFFSET_MS = 14 * 24 * 60 * 60 * 1000;

/** Now, on the server's clock as far as we know it. The Mastery bonus and the banner both use it. */
export function serverNowMs(): number {
  return Date.now() + offsetMs;
}

/** This device's guess, from its clock corrected by the server's: shown at once, then replaced by the server's answer. */
export function localWeeklyCard(now = serverNowMs()): WeeklyCard | null {
  return cardFor(modifierOfTheWeek(now));
}

function cardFor(id: unknown, ends?: unknown): WeeklyCard | null {
  const card = typeof id === 'string' ? ALL_MODIFIERS.find(item => item.id === id) : undefined;
  if (!card) return null;
  return { id: card.id, name: card.name, ...(typeof ends === 'string' && !Number.isNaN(Date.parse(ends)) ? { ends } : {}) };
}

/** The server decides the week, so every player sees the same card even with a wrong device clock. */
export async function fetchWeeklyCard(): Promise<WeeklyCard | null> {
  if (portable) return localWeeklyCard();
  try {
    const res = await fetch(`${SERVER_URL}/api/modifier-of-the-week`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const body = (await res.json()) as { card?: unknown; ends?: unknown; now?: unknown };
    const serverNow = typeof body.now === 'string' ? Date.parse(body.now) : NaN;
    if (!Number.isNaN(serverNow) && Math.abs(serverNow - Date.now()) < MAX_OFFSET_MS) offsetMs = serverNow - Date.now();
    return cardFor(body.card, body.ends);
  } catch {
    return null;
  }
}

/** Tests only: forget the server's clock. */
export function resetServerClock(): void {
  offsetMs = 0;
}
