import { blank, type Run, type Mode, type Meta } from './campaign';
export const archiveKey = 'pigeon-chess:roost:1';
export interface CampaignSlot {
  campaign: Run;
  checkpoint?: Run;
}
export interface Archive {
  version: 2;
  slots: Partial<Record<Mode, Run>>;
  meta: Meta;
  checkpoint?: Run;
  previous?: CampaignSlot;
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
    const source = localStorage.getItem(archiveKey);
    return { archive: restoreArchive(source ?? ''), source, blocked: false };
  } catch {
    // Never write a fresh archive over one we could not read.
    return { archive: restoreArchive(''), source: null, blocked: true };
  }
}

// Compare the original bytes. Two tabs can be on the same turn with the
// same seed and still have different hands, wagers or untaken rewards.
// Read on the write path too. A suspended phone tab can miss storage events.
export function archiveChanged(expected: string | null) {
  try {
    return localStorage.getItem(archiveKey) !== expected;
  } catch {
    return false;
  }
}

export function saveArchive(archive: Archive, expected: string | null) {
  try {
    const source = JSON.stringify(archive);
    if (localStorage.getItem(archiveKey) !== expected) return { status: 'changed' } as const;
    if (source !== expected) localStorage.setItem(archiveKey, source);
    return { status: 'saved', source } as const;
  } catch {
    return { status: 'failed' } as const;
  }
}
