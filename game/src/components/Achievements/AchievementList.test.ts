import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, emptyProgress } from '../../gameCoreLite';
import { achievementCard, achievementSections } from './AchievementList';

const byId = (id: string) => ACHIEVEMENTS.find(def => def.id === id)!;

describe('achievement cards', () => {
  it('shows a secret card as ??? until it is unlocked', () => {
    const locked = achievementCard(byId('ach_knightmare'), emptyProgress());
    expect(locked).toMatchObject({ name: '???', where: null, pinnable: false });
    const open = achievementCard(byId('ach_knightmare'), { ...emptyProgress(), unlocked: { ach_knightmare: '2026-11-29' } });
    expect(open.name).toBe('Knightmare');
  });

  it('gives counted cards a bar and a Track button, and says which games count', () => {
    const card = achievementCard(byId('ach_bullet_proof'), { ...emptyProgress(), counters: { ach_bullet_proof: 4 } });
    expect(card).toMatchObject({ goal: { current: 4, goal: 10 }, pinnable: true, where: 'Ranked or Pigeon+' });
    expect(achievementCard(byId('ach_flawless_feathers'), emptyProgress()).pinnable).toBe(false);
  });

  it('lists each section with cards once, with its unlocked count, for the jump row', () => {
    const progress = { ...emptyProgress(), unlocked: { ach_first_flight: '2026-12-09' } };
    const sections = achievementSections(progress);
    expect(new Set(sections.map(s => s.id)).size).toBe(sections.length);
    expect(sections.every(s => s.total > 0)).toBe(true);
    expect(sections.find(s => s.id === 'starter')).toMatchObject({ done: 1 });
    expect(achievementSections(progress, [])).toEqual([]);
  });
});
