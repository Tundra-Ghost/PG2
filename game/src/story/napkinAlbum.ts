/**
 * The Napkin Album (docs/design/story-run-shop.md section 3.5): each Napkin the
 * first time it is played, with the date. Looks only. Kept apart from the Story
 * save so the Scrapbook can read it without loading the game engine.
 */

const KEY = 'pigeon-chess:napkin-album:v1';

/** Napkin id to the ISO date it was first played. */
export type NapkinAlbum = Record<string, string>;

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function readNapkinAlbum(): NapkinAlbum {
  try {
    const raw = storage()?.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: NapkinAlbum = {};
    for (const [id, at] of Object.entries(parsed as Record<string, unknown>)) {
      if (id.startsWith('napkin:') && id.length <= 60 && typeof at === 'string') out[id] = at;
    }
    return out;
  } catch {
    return {};
  }
}

/** Adds the Napkins not yet in the album. A Napkin already there keeps its first date. */
export function recordNapkinsPlayed(ids: readonly string[], at: string = new Date().toISOString()): void {
  if (!ids.length) return;
  const album = readNapkinAlbum();
  let changed = false;
  for (const id of ids) {
    if (album[id]) continue;
    album[id] = at;
    changed = true;
  }
  if (!changed) return;
  try {
    storage()?.setItem(KEY, JSON.stringify(album));
  } catch {
    // Storage full or blocked: the album is looks only, so it is skipped.
  }
}

/** The Napkins a run choice plays: a Map Napkin, or the Match Napkin in a match's proof. */
export function napkinsPlayedBy(action: { t: string; napkinId?: string | null; proof?: { actions?: readonly { t: string; id?: string }[] } }): string[] {
  if (action.t === 'napkin' && action.napkinId) return [action.napkinId];
  if (action.t === 'match') return (action.proof?.actions ?? []).flatMap(a => (a.t === 'napkin' && a.id ? [a.id] : []));
  return [];
}
