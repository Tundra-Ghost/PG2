import { lockHand, offer } from './hand';
import { describe, expect, it } from 'vitest';
import {
  blank,
  choices,
  deals,
  decide,
  fresh,
  journey,
  launch,
  next,
  settle,
  type Run,
  type Meta,
} from './campaign';
import { lightDistrict, projectOffer, projects, reliefNews } from './winterLights';
import { backup, readBackup, replaceCampaign } from './travel';
import type { Archive } from './archive';

function freed(chapter = 0, alternate = false) {
  const base = fresh('campaign', 0, 0, 616);
  base.winter!.route = alternate ? [0, 6, 2, 7, 4, 5] : [0, 1, 2, 3, 4, 5];
  const opening = launch({
    ...base,
    chapter,
    step: 12,
    phase: 'duel',
    path: Array(12).fill(0),
    wins: chapter * 10 + 9,
  });
  const r = lockHand({ ...opening, draft: offer(opening.battle!).slice(0, 3) });
  r.battle!.phase = 'won';
  return { ...settle(r, blank())[0], crumbs: 150 };
}
function file(campaign: Run, meta: Meta = blank()) {
  const a: Archive = { version: 2, slots: { campaign }, meta };
  return backup(a);
}
describe('Winter lights', () => {
  it('keeps the ordinary reward independent and pays once per district on both routes', () => {
    const seen = new Set();
    for (const alt of [false, true])
      for (let chapter = 0; chapter < 6; chapter++) {
        const r = freed(chapter, alt);
        const gift = projectOffer(r)!;
        expect(gift.cost).toBe(40 + chapter * 20);
        seen.add(gift.id);
        const before = deals(r, 'p1').map((d) => d.id);
        const [lit, m] = lightDistrict(r, blank());
        expect(lit.crumbs).toBe(150 - gift.cost);
        expect(r.crumbs).toBe(150);
        expect(gift.paid).toBe(false);
        expect(projectOffer(lit)?.paid).toBe(true);
        expect(lit.winter!.lights).toEqual([gift.id]);
        expect(m.letters).toEqual([gift.id]);
        expect(deals(lit, 'p1').map((d) => d.id)).toEqual(before);
        expect(before.length === 0).toBe(chapter === 5);
        const saved = readBackup(file(lit, m));
        const again = lightDistrict(saved.campaign, m);
        expect(again[0]).toBe(saved.campaign);
        expect(again[1]).toBe(m);
      }
    expect(seen.size).toBe(projects.length);
  });
  it('never charges a losing battle, optional detour, legacy route or empty wallet', () => {
    const r = freed(2);
    const m = blank();
    for (const invalid of [
      { ...r, crumbs: 79 },
      { ...r, phase: 'fight' as const },
      { ...r, winter: { ...r.winter!, detour: 8 as const } },
      { ...r, winter: { ...r.winter!, lights: undefined } },
      { ...r, battle: { ...r.battle!, phase: 'lost' as const } },
    ]) {
      const [same, meta] = lightDistrict(invalid, m);
      expect(same).toBe(invalid);
      expect(meta).toBe(m);
    }
    const legacy = freed(5);
    delete legacy.winter!.lights;
    expect(deals(legacy, 'p1').length).toBeGreaterThan(0);
    expect(readBackup(file(legacy)).campaign.winter?.lights).toBeUndefined();
  });
  it('survives a chapter fork, optional encounter, and cross-device transfer with no duplicates', () => {
    const [lit, m] = lightDistrict(freed(), blank());
    lit.winter!.thief = true;
    const fork = journey(next(lit));
    expect(fork.phase).toBe('decision');
    readBackup(file(fork, m));
    const [aviary] = decide(fork, m, 'secret-8');
    expect(aviary.winter?.detour).toBe(8);
    const source = readBackup(file(aviary, m));
    const dest: Archive = { version: 2, slots: {}, meta: { ...blank(), letters: [4, 0] } };
    const restored = replaceCampaign(dest, source);
    expect(restored.meta.letters).toEqual([4, 0]);
    expect(restored.slots.campaign?.winter?.lights).toEqual([0]);
  });
  it('rejects future, duplicate, detour and wrong-route lights', () => {
    const v = freed(1);
    for (const list of [[2], [0, 0], [8], [6]]) {
      v.winter!.lights = list;
      expect(() => file(v)).toThrow();
    }
  });
  it('has no effect on any verdict and tailors the Gazette to it', () => {
    const last = freed(5);
    Object.assign(last.winter!, { lights: [0, 1, 2, 3, 4], allies: [0, 1], secrets: [8, 9] });
    last.blessings = 2;
    const [lit, meta] = lightDistrict(last, blank());
    const council = next(lit);
    expect(choices(council)).toEqual(choices(next(last)));
    const pages = new Set();
    for (const choice of choices(council)) {
      const [end] = decide(council, meta, choice.id);
      const p = reliefNews(journey(end))!;
      expect(p.headline).toContain('every district');
      expect(p.witness).toBe(projects[5].witness);
      pages.add(p.story);
      readBackup(file(council, meta));
      readBackup(file(journey(end), meta));
    }
    expect(pages.size).toBe(5);
  });
});
