import { blank, type Run, type Mode, type Meta } from './campaign';
const key = 'pigeon-chess:roost:1';
export interface Archive {
  version: 2;
  slots: Partial<Record<Mode, Run>>;
  meta: Meta;
  checkpoint?: Run;
}

export function restoreArchive(raw: string): Archive {
  const empty: Archive = { version: 2, slots: {}, meta: blank() };
  if (!raw) return empty;
  const parsed = JSON.parse(raw);
  if (
    !parsed?.slots ||
    !Array.isArray(parsed.meta?.roster) ||
    !parsed.meta.roster.includes(0) ||
    (parsed.version !== undefined && ![1, 2].includes(parsed.version))
  )
    throw Error('Unknown Roost archive');
  // Do not stamp winter rules onto legacy runs or reroll a pending hand.
  return { ...parsed, version: 2, meta: { ...empty.meta, ...parsed.meta } };
}
export function loadArchive() {
  try {
    return { archive: restoreArchive(localStorage.getItem(key) || ''), blocked: false };
  } catch {
    return { archive: restoreArchive(''), blocked: true };
  }
}
export function saveArchive(archive: Archive) {
  try {
    localStorage.setItem(key, JSON.stringify(archive));
    return true;
  } catch {
    return false;
  }
}
