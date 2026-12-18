import type { Run, Meta } from './campaign';
import { patterns, offer, type Exchange } from './hand';

// One free claim per main district after the Exchange opens. No service
// fee until a particular patch is approved. No vouchers on detours.
function districtOpen(r: Run) {
  return (
    r.mode === 'campaign' &&
    r.winter?.servicesVersion === 2 &&
    r.winter.detour === undefined &&
    r.chapter >= 2 &&
    r.chapter <= 5
  );
}

export function washCost(r: Run) {
  return 60 + 40 * (r.chapter - 2);
}

export function counter(r: Run) {
  if (!districtOpen(r) || r.phase !== 'shop') return;
  const tag = r.winter!.laundry;
  return tag?.punches.includes(r.chapter) ? 'used' : tag?.ticket === r.chapter ? 'held' : 'open';
}

export function takeTicket(r: Run, meta: Meta): [Run, Meta] {
  if (counter(r) !== 'open' || !r.winter) return [r, meta];
  const laundry = { ticket: r.chapter, punches: r.winter.laundry?.punches ?? [] };
  return [{ ...r, winter: { ...r.winter, laundry } }, meta.laundry ? meta : { ...meta, laundry: true }];
}

export function atPress(r: Run) {
  const tag = r.winter?.laundry;
  return !!(tag && tag.ticket === r.chapter && districtOpen(r) && r.phase === 'fight' && r.battle && r.draft);
}

export function orders(r: Run) {
  if (!atPress(r) || r.winter!.laundry!.punches.includes(r.chapter) || r.battle!.restitch) return [];
  return patterns(r.battle!);
}

export function validSlip(r: Run) {
  const tag = r.winter?.laundry;
  const b = r.battle;
  if (
    tag &&
    (r.mode !== 'campaign' ||
      r.winter?.servicesVersion !== 2 ||
      tag.ticket > r.chapter ||
      tag.punches.some((ch) => ch > tag.ticket))
  )
    return false;
  if (r.lastTurn?.battle.restitch) return false;
  if (!b?.restitch) return true;
  const [out, id] = b.restitch;
  return (
    atPress(r) && !!tag?.punches.includes(r.chapter) && patterns(b).some(([x, y]) => out === x && id === y)
  );
}

export function press(r: Run, [out, id]: Exchange): Run {
  const tag = r.winter?.laundry,
    b = r.battle;
  if (
    !r.winter ||
    !tag ||
    !b ||
    !r.draft ||
    r.crumbs < washCost(r) ||
    !orders(r).some(([x, y]) => x === out && y === id)
  )
    return r;
  const cards = offer(b);
  if (
    r.draft.some((pick) => !cards.includes(pick)) ||
    new Set(r.draft).size !== r.draft.length ||
    r.draft.length > 3
  )
    return r;
  // Preserve selected slots, never add another pick or affect combat RNG.
  return {
    ...r,
    crumbs: r.crumbs - washCost(r),
    winter: { ...r.winter, laundry: { ...tag, punches: [...tag.punches, r.chapter] } },
    draft: r.draft.map((pick) => (pick === out ? id : pick)),
    battle: { ...b, restitch: [out, id] },
  };
}
