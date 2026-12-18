import { district, journey, launch, type Run, type Meta } from './campaign';

// Scenes never mutate a battle. Every gameplay decision stays in a separate
// phase, so fast-forward and the replay library cannot accept a contract.
export function sequence(r: Run): string[] {
  if (r.mode !== 'campaign' || !r.winter) return [];
  const d = district(r);
  if (r.phase === 'decision' && r.winter.council) return ['defeat-5'];
  if (r.phase === 'intro') {
    if (d >= 8) return ['secret-' + d];
    const personal =
      d === 0 ? 'hero-' + r.hero : d === 2 || d === 4 ? 'interlude-' + (2 * r.hero + Number(d === 4)) : '';
    return [personal, 'arrival-' + d].filter(Boolean);
  }
  if (r.phase === 'duel') return d < 8 ? ['duel-' + d] : [];
  if (r.phase === 'ending') {
    if (d >= 8) return ['victory-' + d];
    if (d === 5 && r.verdict !== undefined) return ['end-' + r.verdict];
    return ['defeat-' + d];
  }
  return [];
}

export function advanceScene(r: Run, meta: Meta, reading?: string): [Run, Meta] {
  const list = sequence(r);
  const index = r.cinema?.index ?? 0;
  if (!list[index]) return [r, meta];
  const viewed = new Set([...(meta.seen ?? []), list[index]]);
  if (reading === list[index] + '@' + r.hero) viewed.add(reading);
  const seen = Array.from(viewed);
  const active = { ...r, cinema: undefined };
  const next: Run =
    r.phase === 'decision' || index + 1 < list.length
      ? { ...r, cinema: { index: index + 1, beat: 0 } }
      : r.phase === 'intro'
        ? { ...active, phase: 'map' }
        : r.phase === 'duel'
          ? launch(active)
          : journey(active);
  return [next, { ...meta, seen }];
}
