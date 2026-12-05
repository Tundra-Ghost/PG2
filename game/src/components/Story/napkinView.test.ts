import { describe, expect, it, vi } from 'vitest';
import { replayRun, type RunRecord } from '@pigeon-chess/game-core';
import { devStorySave } from '../../story/devStory';
import type { StorySave } from '../../story/storySave';
import { boonSlots, mapNapkinPlays, napkinKindLabel } from './napkinView';

vi.mock('../../online/account', () => ({ syncStoryRun: () => undefined }));

const empty: StorySave = { record: null, prestige: 0, runsFinished: 0, cleared: [], paidRunId: null };

function shopRun(): RunRecord {
  const record = devStorySave(empty, { tower: 1, to: 'start', shop: true }).record!;
  const { session } = replayRun(record);
  if (session.pending.t !== 'startPick') throw new Error('expected the starting pick');
  return { ...record, actions: [{ t: 'start', cardId: session.pending.offer[0] }] };
}

describe('Story Napkin screens', () => {
  it('a shop run starts with a pack of 5 in the Satchel', () => {
    const { session } = replayRun(shopRun());
    expect(session.run.napkins).toHaveLength(5);
  });

  it('dry-runs Map Napkins through the run rules, and skips Match Napkins', () => {
    const record = shopRun();
    const { session } = replayRun(record);
    const s = { ...session, run: { ...session.run, napkins: ['napkin:ration-card', 'napkin:eraser', 'napkin:pep-talk', 'napkin:ration-card'] } };
    const plays = mapNapkinPlays(s, record);
    expect(plays.map(p => p.id)).toEqual(['napkin:ration-card', 'napkin:eraser']);
    expect(plays[0].reason).toBeNull();
    // No curse in the loadout: Eraser has nothing to act on.
    expect(plays[1].reason).toBe('No curse to remove.');
    expect(plays[1].targets).toEqual([]);
  });

  it('labels Napkins by where they are played', () => {
    expect(napkinKindLabel('napkin:ration-card')).toBe('Map Napkin');
    expect(napkinKindLabel('napkin:pep-talk')).toBe('Match Napkin');
  });

  it('sorts owned Boons into the board, piece and perk slots', () => {
    const slots = boonSlots([
      { id: 'boon:wet-paint' },
      { id: 'boon:sticky-feet', target: 'c1' },
      { id: 'boon:pawn-helmet', target: 'e2' },
      { id: 'boon:lucky-crumb' },
    ]);
    expect(slots.board?.name).toBe('Wet Paint');
    expect(slots.pieces.bishop?.name).toBe('Sticky Feet');
    expect(slots.pieces.pawn?.target).toBe('e2');
    expect(slots.pieces.knight).toBeNull();
    expect(slots.perks.map(p => p.name)).toEqual(['Lucky Crumb']);
  });
});
