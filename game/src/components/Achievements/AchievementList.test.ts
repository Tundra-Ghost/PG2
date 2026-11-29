import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, emptyProgress } from '../../gameCoreLite';
import { achievementCard } from './AchievementList';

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
});
