import { ALL_MODIFIERS, modifierOfTheWeek } from '../gameCoreLite';
import { SERVER_URL } from './serverUrl';

/** The Modifier of the Week: the server's answer when it is reachable, else this device's own week. */
export interface WeeklyCard {
  id: string;
  name: string;
}

/** This device's guess, from its own clock: shown at once, then replaced by the server's answer. */
export function localWeeklyCard(now = Date.now()): WeeklyCard | null {
  return cardFor(modifierOfTheWeek(now));
}

function cardFor(id: unknown): WeeklyCard | null {
  const card = typeof id === 'string' ? ALL_MODIFIERS.find(item => item.id === id) : undefined;
  return card ? { id: card.id, name: card.name } : null;
}

/** The server decides the week, so every player sees the same card even with a wrong device clock. */
export async function fetchWeeklyCard(): Promise<WeeklyCard | null> {
  try {
    const res = await fetch(`${SERVER_URL}/api/modifier-of-the-week`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const body = (await res.json()) as { card?: unknown };
    return cardFor(body.card);
  } catch {
    return null;
  }
}
