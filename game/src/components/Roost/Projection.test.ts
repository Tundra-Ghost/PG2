import { it, expect } from 'vitest';
import { blocking, readingKey } from './CinemaCues';
import { objects, tableaux } from './PlateIndex';
import { screenplay } from './Screenplay';
import { PIP, DUCHESS, LUNATIC } from './winter/direction';
import { blank, fresh } from './campaign';
import { advanceScene } from './Chapter';

it('keeps all stills inside the five projection sheets and the hand prop sheet', () => {
  for (const [cells, limit] of [
    [objects, 20],
    [tableaux, 60],
  ] as const) {
    const indices = Object.values(cells).sort((a, b) => a - b);
    expect(indices.length).toBeLessThanOrEqual(limit);
    expect(indices).toEqual(indices.map((_, i) => i));
  }
  for (const script of Object.values(screenplay)) {
    for (const cut of blocking(script, PIP)) {
      if (cut.shot.moment) {
        expect(tableaux[cut.shot.moment]).toBeDefined();
        expect(cut.projection).toBeUndefined();
        expect(cut.visible).toEqual([]);
      }
      if (cut.projection) expect(objects[cut.projection]).toBeDefined();
    }
  }
});

it('gives new captain replies their own viewing history and uses the right lines at playback', () => {
  const title = 'defeat-2',
    script = screenplay[title];
  const shared = [title];
  expect(shared).toContain(readingKey(title, script, DUCHESS));
  for (const captain of [PIP, LUNATIC]) {
    expect(shared).not.toContain(readingKey(title, script, captain));
    const cuts = blocking(script, captain);
    const personal = script.beats.findIndex((beat) => beat.replies?.[captain]);
    expect(cuts[personal].shot.line).toBe(script.beats[personal].replies?.[captain]);
    expect(cuts[personal].notes.length).toBeGreaterThan(0);
    expect(cuts[personal + 1].start).toBeCloseTo(cuts[personal].start + cuts[personal].shot.seconds);
  }
  expect(blocking(script, DUCHESS)[5].shot.line).toContain('gloves');
});

it('keeps the title in the gallery and records only the matching reading', () => {
  const r = fresh('campaign', PIP);
  const [next, meta] = advanceScene(r, blank(), 'hero-0@0');
  expect(meta.seen).toEqual(['hero-0', 'hero-0@0']);
  expect(advanceScene(next, meta, 'arrival-0@7')[1].seen).toEqual(['hero-0', 'hero-0@0', 'arrival-0']);
});
