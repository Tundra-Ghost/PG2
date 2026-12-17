import { expect, it } from 'vitest';
import { blank, fresh } from './campaign';
import { restoreArchive } from './archive';
import { advanceScene, sequence } from './Chapter';

it('preserves the legacy route and checkpoint without rerolling the run', () => {
  const r = fresh('campaign');
  delete r.winter;
  const archive = restoreArchive(JSON.stringify({ slots: { campaign: r }, meta: blank(), checkpoint: r }));
  expect(archive.version).toEqual(2);
  expect(archive.checkpoint).toEqual(r);
  expect(archive.slots.campaign?.winter).toBeUndefined();
  expect(sequence(archive.slots.campaign!)).toEqual([]);
  expect(() => restoreArchive('{"version":3}')).toThrow();
});
it('restores each cinematic shot, records the archive and only advances after both opening scenes', () => {
  const r = fresh('campaign', 1);
  const [second, meta] = advanceScene(r, blank());
  expect(meta.seen).toEqual(['hero-1']);
  expect(second.phase).toBe('intro');
  second.cinema!.beat = 3;
  const save = restoreArchive(JSON.stringify({ slots: { campaign: second }, meta, version: 2 }));
  const restored = save.slots.campaign!;
  expect(restored.cinema).toEqual({ index: 1, beat: 3 });
  const [next, unlocks] = advanceScene(restored, save.meta);
  expect(next.phase).toBe('map');
  expect(next.cinema).toBeUndefined();
  expect(unlocks.seen).toEqual(['hero-1', 'arrival-0']);
  expect(advanceScene(next, unlocks)).toEqual([next, unlocks]);
});
it('a skipped coronation always stops at the verdict and plays only the chosen ending', async () => {
  const { decide } = await import('./campaign');
  const run = fresh('campaign', 2);
  run.chapter = 5;
  run.phase = 'decision';
  run.step = 12;
  run.winter!.council = true;
  const [council, meta] = advanceScene(run, blank());
  expect(council.phase).toBe('decision');
  expect(council.verdict).toBeUndefined();
  expect(sequence(council)[council.cinema!.index]).toBeUndefined();
  expect(advanceScene(council, meta)).toEqual([council, meta]);
  const [end, progress] = decide(council, meta, 'crown-1');
  expect(sequence(end)).toEqual(['end-1']);
  const [finished, history] = advanceScene({ ...end, cinema: undefined }, progress);
  expect(finished.phase).toBe('victory');
  expect(history.seen).toEqual(['defeat-5', 'end-1']);
  expect(history.clears).toBe(1);
});
