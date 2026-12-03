import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { chessEngine } from '../engine/ChessEngine';
import { withRelics } from '../engine/relics';
import { startAbilityCooldown } from '../engine/abilities';
import { modifierRegistry } from '../modifiers/registry';
import { MODIFIER_IDS } from '../modifiers/ids';
import { YEET_COOLDOWN } from '../modifiers/definitions/yeet';
import { CLOAK_PLIES } from '../modifiers/definitions/invisibility-cloak';
import { BULLET_TIME_USES, bulletTimeUsesLeft } from '../modifiers/definitions/bullet-time';
import { makeEmptyState, makePiece, move } from '../modifiers/testHelpers';
import { gameCounts } from '../achievements/rules';
import { gameFacts } from '../achievements/facts';
import type { GameState } from '../engine/types';
import { getItem } from './catalog';
import { MASTERY_LEVELS, emptyMastery } from './mastery';
import { trinketDelta, trinketsOnCard, activeTrinkets, fitsSlot, hasTrinkets, matchTrinkets, normalizeSockets, slotsFor, TRINKETS } from './trinkets';

const YEET = MODIFIER_IDS.yeet;
const CLOAK = MODIFIER_IDS.invisibilityCloak;
const WARM_UP = 'trinket:warm_up';
const LONG_CLOAK = 'trinket:long_cloak';

const masteryAt = (level: number, card: string) => ({
  ...emptyMastery(),
  cards: { [card]: { xp: MASTERY_LEVELS[level - 1], day: '', dayXp: 0 } },
});

describe('Trinket slots', () => {
  it('opens the category colour at Mastery 3 and White at 5', () => {
    expect(slotsFor(YEET)).toEqual([{ level: 3, colour: 'blue' }, { level: 5, colour: 'white' }]);
    expect(slotsFor(MODIFIER_IDS.floorIsLava)[0].colour).toBe('green');
    expect(slotsFor('MOD-C015')).toEqual([{ level: 5, colour: 'white' }]);
    expect(slotsFor('nope')).toEqual([]);
  });

  it('every Trinket fits at least one slot of its card', () => {
    for (const trinket of TRINKETS) {
      expect(trinket.card && slotsFor(trinket.card).some(slot => fitsSlot(trinket, slot.colour, trinket.card!)), trinket.id).toBe(true);
    }
  });

  it('a Trinket only fits its own card and a slot of its colour or White', () => {
    const warm = getItem(WARM_UP)!;
    expect(fitsSlot(warm, 'blue', YEET)).toBe(true);
    expect(fitsSlot(warm, 'white', YEET)).toBe(true);
    expect(fitsSlot(warm, 'green', YEET)).toBe(false);
    expect(fitsSlot(warm, 'blue', MODIFIER_IDS.getOverHere)).toBe(false);
  });

  it('cleans saved sockets', () => {
    expect(normalizeSockets({ [YEET]: [WARM_UP, 'trinket:short_chain'], nope: [WARM_UP], [CLOAK]: [WARM_UP] })).toEqual({
      [YEET]: [WARM_UP, null],
      [CLOAK]: [null, null],
    });
  });

  it('a socketed Trinket counts only once its slot is open and it is owned', () => {
    const sockets = { [YEET]: [WARM_UP, null] };
    const owned = { [WARM_UP]: 'x' };
    expect(activeTrinkets(YEET, sockets, masteryAt(2, YEET), owned)).toEqual([]);
    expect(activeTrinkets(YEET, sockets, masteryAt(3, YEET), {})).toEqual([]);
    expect(activeTrinkets(YEET, sockets, masteryAt(3, YEET), owned)).toEqual([WARM_UP]);
    expect(matchTrinkets([YEET, CLOAK], sockets, masteryAt(3, YEET), owned)).toEqual([WARM_UP]);
    expect(matchTrinkets([CLOAK], sockets, masteryAt(3, YEET), owned)).toEqual([]);
  });
});

describe('Trinket rules', () => {
  function yeetGame(relics: string[]): GameState {
    const state = chessEngine.activateDraftModifiers(
      makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'd4'), makePiece('bishop', 'black', 'e4'), makePiece('king', 'black', 'h8')]),
      [{ id: YEET, sourceColor: 'white' }],
    );
    return withRelics(state, { white: relics });
  }

  it('Warm Up: YEET cooldown is one shorter, only for its holder', () => {
    const base = chessEngine.applyMove(yeetGame([]), move('d4', 'e4', 'white', { ability: YEET }));
    expect(base.pieces.get('d4')!.abilityCooldowns?.[YEET]).toBe(YEET_COOLDOWN);
    const warm = chessEngine.applyMove(yeetGame([WARM_UP]), move('d4', 'e4', 'white', { ability: YEET }));
    expect(warm.pieces.get('d4')!.abilityCooldowns?.[YEET]).toBe(YEET_COOLDOWN - 1);
  });

  it('Short Chain: GET OVER HERE! cooldown 8 becomes 7, only for its holder', () => {
    const GOH = MODIFIER_IDS.getOverHere;
    const state = chessEngine.activateDraftModifiers(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8')]), [{ id: GOH, sourceColor: 'white' }]);
    expect(trinketDelta(withRelics(state, { white: ['trinket:short_chain'] }), 'white', GOH, 'cooldown')).toBe(-1);
    expect(trinketDelta(withRelics(state, { black: ['trinket:short_chain'] }), 'white', GOH, 'cooldown')).toBe(0);
    expect(trinketDelta(withRelics(state, { white: ['trinket:warm_up'] }), 'white', GOH, 'cooldown')).toBe(0);
  });

  it('never goes past one step, even if a save repeats a Trinket', () => {
    const state = withRelics(yeetGame([]), { white: [WARM_UP, WARM_UP, WARM_UP] });
    expect(trinketDelta(state, 'white', YEET, 'cooldown')).toBe(-1);
    expect(trinketsOnCard(state, YEET)).toHaveLength(1);
  });

  it('every cooldown Trinket shortens its card by one, only for its holder', () => {
    for (const trinket of TRINKETS.filter(t => t.effect?.type === 'cooldown')) {
      const card = trinket.card!;
      const base = modifierRegistry.get(card)!.ability!.cooldown;
      const state = withRelics(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'd4'), makePiece('king', 'black', 'h8')]), { white: [trinket.id] });
      const piece = state.pieces.get('d4')!;
      expect(startAbilityCooldown(state, piece.id, card).pieces.get('d4')!.abilityCooldowns?.[card], trinket.id).toBe(base - 1);
      const theirs = withRelics(state, { black: [trinket.id] });
      expect(startAbilityCooldown(theirs, piece.id, card).pieces.get('d4')!.abilityCooldowns?.[card], trinket.id).toBe(base);
    }
  });

  it('Slow Motion: Bullet Time gets one more use, only for its holder', () => {
    const BT = MODIFIER_IDS.bulletTime;
    const pieces = [makePiece('king', 'white', 'a1'), makePiece('knight', 'white', 'b1'), makePiece('king', 'black', 'h8')];
    const game = (relics: Record<string, string[]>) => withRelics(chessEngine.activateDraftModifiers(makeEmptyState(pieces), [{ id: BT, sourceColor: 'white' }]), relics);
    expect(bulletTimeUsesLeft(game({ white: ['trinket:slow_motion'] }), 'white')).toBe(BULLET_TIME_USES + 1);
    expect(bulletTimeUsesLeft(game({ white: ['trinket:slow_motion', 'trinket:slow_motion'] }), 'white')).toBe(BULLET_TIME_USES + 1);
    expect(bulletTimeUsesLeft(game({ black: ['trinket:slow_motion'] }), 'white')).toBe(BULLET_TIME_USES);
    expect(getItem('trinket:slow_motion')?.text).toBe('Bullet Time has 3 uses a game, not 2.');
  });

  it('Long Cloak: the cloak lasts 2 more rounds', () => {
    const pieces = [makePiece('king', 'white', 'e1'), makePiece('knight', 'white', 'b1'), makePiece('king', 'black', 'e8')];
    const start = (relics: string[]) => withRelics(makeEmptyState(pieces), { white: relics });
    const cloakOf = (state: GameState) => (state.modifierState[CLOAK] as { white: { until: number } }).white.until;
    const plain = chessEngine.activateDraftModifiers(start([]), [{ id: CLOAK, sourceColor: 'white' }]);
    const long = chessEngine.activateDraftModifiers(start([LONG_CLOAK]), [{ id: CLOAK, sourceColor: 'white' }]);
    expect(cloakOf(plain)).toBe(plain.turnNumber + CLOAK_PLIES);
    expect(cloakOf(long)).toBe(cloakOf(plain) + 4);
  });

  it('a game with Trinkets never counts as ranked or Pigeon+', () => {
    const state = { ...yeetGame([WARM_UP]), status: 'checkmate' as const, turn: 'black' as const };
    expect(hasTrinkets(state, 'white')).toBe(true);
    const facts = gameFacts(state, 'white', { opponent: 'bot', matchMode: 'quick', bot: 'pigeon', drafted: [YEET] })!;
    expect(facts.upgraded).toBe(true);
    expect(gameCounts(facts, ['strongBot'])).toBe(false);
    expect(gameCounts({ ...facts, opponent: 'online', ranked: true }, ['ranked'])).toBe(false);
    expect(gameCounts({ ...facts, upgraded: false }, ['strongBot'])).toBe(true);
    expect(gameCounts(facts, ['quick'])).toBe(true);
  });
});
