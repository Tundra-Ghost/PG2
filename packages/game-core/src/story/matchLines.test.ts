import { describe, expect, it } from 'vitest';
import type { MoveRecord } from '../engine/types';
import type { ProdigyView } from './boss/prodigy';
import { dislikeAnnouncement, prodigyLines, storyReaction, STORY_MATCH_LINES } from './matchLines';
import { TOWER_1_NPCS } from './tower1Npcs';

const rec = (moverColor: 'white' | 'black', captured?: string, notation = 'e4'): MoveRecord => ({
  move: { from: 'e2', to: 'e4' },
  pieceMoved: { id: 'p', type: 'pawn', color: moverColor },
  ...(captured ? { pieceCaptured: { id: 'c', type: captured, color: moverColor === 'white' ? 'black' : 'white' } } : {}),
  notation,
} as unknown as MoveRecord);

const view = (over: Partial<ProdigyView>): ProdigyView => ({
  round: 5, phase: 1, phaseName: "Let's Play Pretend", phaseReason: 'start', margaretSquare: 'g8', plan: null, active: null, ...over,
});

describe('story match lines', () => {
  it('every Tower 1 opponent has its own in-match lines', () => {
    for (const npc of TOWER_1_NPCS) expect(STORY_MATCH_LINES[npc.id], npc.id).toBeDefined();
  });

  it('reacts in the opponent voice to captures and checks', () => {
    expect(STORY_MATCH_LINES['npc:toby'].took).toContain(storyReaction('npc:toby', rec('black', 'pawn'), false, 0));
    expect(STORY_MATCH_LINES['npc:toby'].lostBig).toContain(storyReaction('npc:toby', rec('white', 'queen'), false, 0));
    expect(STORY_MATCH_LINES['npc:toby'].check).toContain(storyReaction('npc:toby', rec('black', undefined, 'Qh4+'), true, 0));
    expect(storyReaction('npc:toby', rec('white'), false, 0)).toBeNull();
    expect(storyReaction('npc:no-such-npc', rec('black', 'pawn'), false, 0)).toBeNull();
  });

  it('Wren announces a rule and Viktor replies; once per fight he objects', () => {
    const plan = { rule: 'tea' as const, squares: [], startRound: 6, roundsLeft: 1 };
    const seed = 7;
    const objectAt = dislikeAnnouncement(seed);
    expect([1, 2]).toContain(objectAt);
    const at = (n: number) => prodigyLines(view({}), view({ plan }), { announced: n, seed, unravelling: false });
    expect(at(objectAt).map(l => l.text)).toEqual(['The queens are having tea. No fighting at tea.', 'That is not a real rule.', 'It is in my game.']);
    const other = objectAt === 1 ? 2 : 1;
    expect(at(other).map(l => l.speaker)).toEqual(['Wren', 'Viktor']);
    expect(prodigyLines(view({}), view({ plan }), { announced: other, seed, unravelling: true })[1].text).toBe('Milk first, then.');
  });

  it('a phase change plays its scene; Margaret captured plays hers; a rule ending says The end!', () => {
    const p2 = prodigyLines(view({}), view({ phase: 2, phaseReason: 'material' }), { announced: 0, seed: 1, unravelling: false });
    expect(p2[0].text).toBe('The bell rings once.');
    const p3 = prodigyLines(view({ phase: 2 }), view({ phase: 3, phaseReason: 'margaret' }), { announced: 0, seed: 1, unravelling: false });
    expect(p3.map(l => l.text)).toContain('You took MARGARET?');
    const active = { rule: 'lava' as const, squares: [], startRound: 5, endsAt: 12 };
    expect(prodigyLines(view({ active }), view({}), { announced: 0, seed: 1, unravelling: false })).toEqual([{ id: 'end.lava', speaker: 'Wren', text: 'The end!' }]);
  });
});
