import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import type { GameState, Move } from './types';
import { modifierRegistry } from '../modifiers/registry';
import { startReplayState, applyReplayAction } from '../replay/replay';
import { isReplayAction } from '../replay/record';
import { applyBossChoice, bossScriptedMove, pendingBossChoice, registerBossChoiceResolver, resolveBossChoice } from './bossChoice';
import { chessEngine } from './ChessEngine';
import { buildMove } from './gameLoop';
import { storyBotMove } from '../story/botMove';

/** A test boss: before Black's first move it waits for a square, then it must play a knight there if it can. */
const ID = 'BOSS-test-choice';
interface S { square?: string }
const read = (state: GameState) => (state.modifierState[ID] as S | undefined) ?? {};
modifierRegistry.registerHidden({
  id: ID,
  name: 'Test boss',
  category: 'A',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',
  bossChoicePending: state => (state.turn === 'black' && !read(state).square ? { id: ID, kind: 'square', by: 'bot' } : null),
  onBossChoice: (state, data) => {
    if (typeof data !== 'string' || !['f6', 'h6', 'a6', 'c6'].includes(data)) return null;
    return { ...state, modifierState: { ...state.modifierState, [ID]: { square: data } } };
  },
  scriptedMove: (state, color) => {
    const to = read(state).square;
    if (color !== 'black' || !to) return null;
    const from = to === 'f6' || to === 'h6' ? 'g8' : 'b8';
    return { ...buildMove(state, from, to as never), playerColor: 'black' } as Move;
  },
});
registerBossChoiceResolver(ID, () => 'f6');

const start = () => startReplayState('bc', 7, [], [ID]);
const e4 = (s: GameState) => applyReplayAction(s, { t: 'move', move: { ...buildMove(s, 'e2', 'e4'), playerColor: 'white' } })!;

describe('boss choices', () => {
  it('a choice waits, blocks moves, and is stored by a bossChoice action', () => {
    const s = e4(start());
    expect(pendingBossChoice(s)).toEqual({ id: ID, kind: 'square', by: 'bot' });
    const nf6 = { ...buildMove(s, 'g8', 'f6'), playerColor: 'black' as const };
    expect(applyReplayAction(s, { t: 'move', move: nf6 })).toBeNull();
    const choice = resolveBossChoice(s)!;
    expect(choice).toEqual({ id: ID, data: 'f6' });
    const chosen = applyReplayAction(s, { t: 'bossChoice', choice })!;
    expect(pendingBossChoice(chosen)).toBeNull();
    expect(bossScriptedMove(chosen, 'black')).toMatchObject({ from: 'g8', to: 'f6' });
  });

  it('a replay rebuilds the choice without running the resolver', () => {
    const s = e4(start());
    const chosen = applyReplayAction(s, { t: 'bossChoice', choice: { id: ID, data: 'h6' } })!;
    expect(bossScriptedMove(chosen, 'black')).toMatchObject({ to: 'h6' });
  });

  it('refuses a choice nobody waits for, for another boss, or with bad data', () => {
    const s = e4(start());
    expect(applyBossChoice(start(), { id: ID, data: 'f6' })).toBeNull();
    expect(applyBossChoice(s, { id: 'BOSS-other', data: 'f6' })).toBeNull();
    expect(applyBossChoice(s, { id: ID, data: 'e5' })).toBeNull();
    expect(applyBossChoice(s, { id: ID, data: 'x'.repeat(5000) })).toBeNull();
  });

  it('records check the action shape', () => {
    expect(isReplayAction({ t: 'bossChoice', choice: { id: ID, data: { line: ['g8f6'] } } })).toBe(true);
    expect(isReplayAction({ t: 'bossChoice', choice: { id: 7, data: 1 } })).toBe(false);
    expect(isReplayAction({ t: 'bossChoice', choice: { id: ID, data: 'x'.repeat(5000) } })).toBe(false);
  });

  it('a Story bot plays the scripted move when legal, without slipping', () => {
    const chosen = applyReplayAction(e4(start()), { t: 'bossChoice', choice: { id: ID, data: 'a6' } })!;
    for (let i = 0; i < 5; i++) expect(storyBotMove(chosen, 'black', { bot: 'pigeon', depth: 1, slip: 1 })).toMatchObject({ from: 'b8', to: 'a6' });
  });

  it('an illegal scripted move is ignored: the bot plays its own', () => {
    let s = e4(start());
    s = applyReplayAction(s, { t: 'bossChoice', choice: { id: ID, data: 'c6' } })!;
    // Block c6 with a black piece: the knight cannot go there.
    s = { ...s, pieces: new Map(s.pieces) };
    const pawn = s.pieces.get('c7')!;
    s.pieces.delete('c7');
    s.pieces.set('c6', { ...pawn, square: 'c6' });
    expect(bossScriptedMove(s, 'black')).toBeNull();
    expect(storyBotMove(s, 'black', { bot: 'pigeon', depth: 1 })).not.toBeNull();
  });
});
