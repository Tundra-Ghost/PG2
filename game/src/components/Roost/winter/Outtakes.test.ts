import { describe, expect, it } from 'vitest';
import { isBelfryMoment } from '../BelfryCues';
import { cast } from '../CastData';
import { blocking } from '../CinemaCues';
import { foley } from '../MomentAudio';
import { screenplay } from '../Screenplay';
import { districts, heroes } from '../lore';
import { INSERT } from './direction';
import { curtainCall, outtakes } from './Outtakes';

describe('Journal outtakes', () => {
  it('gives each captain a separate reel outside the campaign', () => {
    expect(outtakes).toHaveLength(heroes.length);
    const titles = [...Object.values(screenplay), ...outtakes].map((s) => s.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  outtakes.forEach((reel, hero) => {
    it('stages ' + reel.title + ' with a silent slate, a live cast and timed foley', () => {
      const cuts = blocking(reel, hero);
      expect(districts[reel.location]).toBeDefined();
      expect(cuts[0].speaker).toBe(INSERT);
      expect(cuts[0].shot.camera).toBe('wide');
      expect(cuts[0].shot.moment).toBeUndefined();
      expect(cuts[0].visible).toContain(hero);
      expect(cuts.some((cut) => cut.speaker === hero)).toBe(true);
      expect(cuts.some((cut) => cut.shot.moment)).toBe(true);
      let seconds = 0;
      for (const { start, shot, subject, speaker, visible, marks, notes, projection } of cuts) {
        expect(start).toBeCloseTo(seconds);
        seconds += shot.seconds;
        expect(shot.seconds).toBeGreaterThanOrEqual(2);
        expect(shot.line.length).toBeLessThanOrEqual(80);
        expect(marks).toEqual(cuts[0].marks);
        expect(marks).toHaveLength(2);
        const skins = visible.map((id) => cast(id).slot);
        expect(new Set(skins).size).toBe(visible.length);
        if (speaker === INSERT) {
          expect(notes).toHaveLength(0);
        } else {
          expect(subject).toBe(speaker);
          expect(visible).toContain(subject);
          expect(notes.length).toBeGreaterThan(0);
        }
        if (shot.moment) {
          expect(speaker).toBe(INSERT);
          expect(visible).toEqual([]);
          expect(projection).toBeUndefined();
          if (isBelfryMoment(shot.moment)) throw new Error('Reel requires the optional Belfry set');
          expect(foley[shot.moment].length).toBeGreaterThan(0);
        }
      }
      expect(seconds).toBeGreaterThanOrEqual(20);
      expect(seconds).toBeLessThanOrEqual(35);
    });
  });

  it('leaves both five-second bookends clear for the broom', () => {
    for (const hero of [0, 7]) {
      const cuts = blocking(outtakes[hero], hero);
      const sweep = cuts.find((cut) => cut.shot.moment === 'sweep')!;
      expect(sweep.shot.seconds).toBe(5);
      expect(cuts[sweep.index - 1].shot.action).toBe('leave');
      expect(sweep.visible).toEqual([]);
    }
  });
});

it('clears both performers before the acceptance speech ends', () => {
  const cuts = blocking(curtainCall, 1);
  expect(cuts[cuts.length - 1]).toMatchObject({ speaker: INSERT, visible: [], projection: 'broom' });
  expect(cuts[cuts.length - 2].visible).toEqual([0]);
  expect(cuts[cuts.length - 3].visible).toEqual([1, 0]);
});
