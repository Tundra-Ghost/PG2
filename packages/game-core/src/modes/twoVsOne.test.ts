import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS, MODIFIER_IDS, isSharedDraftModifier, modifierRegistry } from '../index';
import { createTwoVsOneState, startTwoVsOneGame } from './twoVsOneSetup';
import { seatHP, seatKings } from '../engine/team';
import { seatToMove } from '../engine/seats';
import { chessEngine } from '../engine/ChessEngine';
import { TWO_VS_ONE_BALANCE_HOLDS, TWO_VS_ONE_BOT_PICK_WEIGHTS, pickTwoVsOneBotCard, TWO_VS_ONE_BANNED, TWO_VS_ONE_BANNED_FOR, TWO_VS_ONE_HOLD_REASONS, TWO_VS_ONE_READY, getSelectedCards, getValidOptions, pickBlocker, twoVsOneBlocker } from '../draft/rules';
import {
  createTeamDraft,
  isTeamDraftComplete,
  playBotDraftTurns,
  teamDraftFinish,
  teamDraftOptions,
  teamDraftPick,
  teamDraftSeat,
  type TeamDraft,
} from '../draft/twoVsOne';
import { seededRandom } from '../engine/prng';
import { randomTeamDraft } from '../balance/twoVsOne';

const implemented = [...new Set(modifierRegistry.getAll().map(def => def.id))];

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

function pick(draft: TeamDraft, id: string, ready: readonly string[]): TeamDraft {
  const result = teamDraftPick(draft, teamDraftSeat(draft)!, id, ready);
  if (!result.ok) throw new Error(result.error);
  return result.draft;
}

describe('2v1 setup', () => {
  it('builds the 12x8 start: 26 HP and two kings per friend, 23 bot pieces with one queen', () => {
    const state = createTwoVsOneState(7);
    expect(state.board).toEqual({ files: 12, ranks: 8 });
    expect(seatHP(state, 'A')).toBe(26);
    expect(seatHP(state, 'B')).toBe(26);
    expect(seatKings(state, 'A').map(k => k.square).sort()).toEqual(['c1', 'e1']);
    expect(seatKings(state, 'B').map(k => k.square).sort()).toEqual(['h1', 'j1']);
    expect([...state.pieces.values()].filter(p => p.color === 'black')).toHaveLength(23);
    expect([...state.pieces.values()].filter(p => p.seat === 'bot')).toHaveLength(23);
    const botQueens = [...state.pieces.values()].filter(p => p.color === 'black' && p.type === 'queen');
    expect(botQueens.map(q => q.square)).toEqual(['d8']);
    expect(state.pieces.has('j8')).toBe(false);
    expect(seatToMove(state)).toBe('A');
    expect(state.prngSeed).toBe(7);
  });

  it('plays 200 random legal moves from the start without errors', () => {
    let state = startTwoVsOneGame({ picks: { A: [], B: [], bot: [] } }, 3);
    const random = seeded(11);
    for (let i = 0; i < 200 && state.status === 'active'; i++) {
      const moves = [...state.pieces.values()]
        .flatMap(p => chessEngine.getLegalMoves(state, p.square).map(to => ({ from: p.square, to, playerColor: state.turn, ...(chessEngine.isPromotionMove(state, p.square, to) ? { promotion: 'queen' as const } : {}) })))
        .filter(m => state.pieces.get(m.from)?.color === state.turn && chessEngine.validateMove(state, m).valid);
      expect(moves.length).toBeGreaterThan(0);
      state = chessEngine.applyMove(state, moves[Math.floor(random() * moves.length)]);
    }
  });
});

describe('2v1 draft', () => {
  const allowed = implemented.filter(id => !TWO_VS_ONE_BANNED.includes(id));
  /** A friend and the bot may both draft it (no ban or balance hold for either). */
  const bothSeatsMay = (id: string) => !twoVsOneBlocker(id, 'A', allowed) && !twoVsOneBlocker(id, 'bot', allowed);

  it('picks in the order A, Bot, B, Bot', () => {
    let draft = createTeamDraft(allowed);
    const seen = [teamDraftSeat(draft)];
    const cheap = allowed.filter(id => [1, 2].includes(ALL_MODIFIERS.find(c => c.id === id)!.cost) && !isSharedDraftModifier(id) && bothSeatsMay(id));
    for (let i = 0; i < 4; i++) {
      draft = pick(draft, teamDraftOptions(draft, teamDraftSeat(draft)!, allowed).find(c => cheap.includes(c.id))!.id, allowed);
      seen.push(teamDraftSeat(draft));
    }
    expect(seen).toEqual(['A', 'bot', 'B', 'bot', 'A']);
  });

  it('a shared card drafted by one seat is not offered to the others', () => {
    const shared = allowed.find(id => isSharedDraftModifier(id) && bothSeatsMay(id))!;
    const draft = pick(createTeamDraft(allowed), shared, allowed);
    expect(teamDraftOptions(draft, 'bot', allowed).map(c => c.id)).not.toContain(shared);
    expect(teamDraftOptions(draft, 'B', allowed).map(c => c.id)).not.toContain(shared);
  });

  it('both friends may hold the same owner card', () => {
    const owner = allowed.find(id => !isSharedDraftModifier(id) && bothSeatsMay(id))!;
    let draft = pick(createTeamDraft(allowed), owner, allowed);
    draft = teamDraftFinish(draft, 'bot', allowed).ok ? (teamDraftFinish(draft, 'bot', allowed) as { draft: TeamDraft }).draft : draft;
    expect(teamDraftSeat(draft)).toBe('B');
    expect(teamDraftOptions(draft, 'B', allowed).map(c => c.id)).toContain(owner);
  });

  it('the bot\'s budget is 12 and 6 cards; friends\' is 8 and 5', () => {
    let botMax = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const random = seeded(seed);
      let draft = createTeamDraft(allowed);
      while (!isTeamDraftComplete(draft)) {
        draft = playBotDraftTurns(draft, random, allowed);
        const seat = teamDraftSeat(draft);
        if (!seat) break;
        const options = teamDraftOptions(draft, seat, allowed);
        draft = pick(draft, options[Math.floor(random() * options.length)].id, allowed);
      }
      const cost = (ids: string[]) => getSelectedCards(ids).reduce((sum, c) => sum + c.cost, 0);
      expect(cost(draft.picks.bot)).toBeLessThanOrEqual(12);
      expect(draft.picks.bot.length).toBeLessThanOrEqual(6);
      for (const seat of ['A', 'B'] as const) {
        expect(cost(draft.picks[seat])).toBeLessThanOrEqual(8);
        expect(draft.picks[seat].length).toBeLessThanOrEqual(5);
      }
      botMax = Math.max(botMax, cost(draft.picks.bot));
      // The game starts with every seat's cards.
      const game = startTwoVsOneGame(draft, seed);
      expect(game.activeModifiers.filter(m => m.sourceSeat === 'bot')).toHaveLength(draft.picks.bot.length);
    }
    // Over ten drafts the bot spends past the friends' 8 points at least once.
    expect(botMax).toBeGreaterThan(8);
  });

  it('banned cards are never offered in 2v1, and are still offered in 1v1', () => {
    const everything = implemented;
    const draft = createTeamDraft(everything);
    for (const seat of ['A', 'B', 'bot'] as const) {
      const ids = teamDraftOptions(draft, seat, everything).map(c => c.id);
      for (const banned of TWO_VS_ONE_BANNED) expect(ids).not.toContain(banned);
    }
    expect(teamDraftOptions(draft, 'A', everything).map(c => c.id)).not.toContain(MODIFIER_IDS.twinTelepathy);
    expect(teamDraftOptions(draft, 'bot', everything).map(c => c.id)).toContain(MODIFIER_IDS.twinTelepathy);
    expect(teamDraftOptions(draft, 'bot', everything).map(c => c.id)).not.toContain(MODIFIER_IDS.traitor);
    expect(teamDraftOptions(draft, 'A', everything).map(c => c.id)).toContain(MODIFIER_IDS.traitor);
    const oneVsOne = getValidOptions([], [], new Set(implemented)).map(c => c.id);
    expect(oneVsOne).toContain(MODIFIER_IDS.stormClosesIn);
    expect(oneVsOne).toContain(MODIFIER_IDS.twinTelepathy);
  });

  it('balance holds: the bot may not draft bot-held cards, friends still may; all-held cards go to no seat', () => {
    const everything = implemented;
    const draft = createTeamDraft(everything);
    const friend = teamDraftOptions(draft, 'A', everything).map(c => c.id);
    const bot = teamDraftOptions(draft, 'bot', everything).map(c => c.id);
    for (const id of TWO_VS_ONE_BALANCE_HOLDS.bot) {
      expect(TWO_VS_ONE_READY).toContain(id);
      expect(bot).not.toContain(id);
      expect(friend).toContain(id);
      expect(twoVsOneBlocker(id, 'bot')).toBe(TWO_VS_ONE_HOLD_REASONS.bot);
      expect(twoVsOneBlocker(id, 'B')).toBeNull();
    }
    for (const id of TWO_VS_ONE_BALANCE_HOLDS.all) {
      expect(TWO_VS_ONE_READY).toContain(id);
      expect(bot).not.toContain(id);
      expect(friend).not.toContain(id);
      expect(twoVsOneBlocker(id, 'A')).toBe(TWO_VS_ONE_HOLD_REASONS.all);
      expect(twoVsOneBlocker(id, 'bot')).toBe(TWO_VS_ONE_HOLD_REASONS.all);
    }
  });

  it('balance holds are 2v1 only: 1v1 still offers them at the same cost', () => {
    const implementedSet = new Set(implemented);
    for (const id of [...TWO_VS_ONE_BALANCE_HOLDS.bot, ...TWO_VS_ONE_BALANCE_HOLDS.all]) {
      const card = ALL_MODIFIERS.find(c => c.id === id)!;
      // Cat Mode needs a dark card in the match first, in every mode.
      const other = id === MODIFIER_IDS.catMode ? [MODIFIER_IDS.darkAndScared] : [];
      expect(getValidOptions([], other, implementedSet).map(c => c.id)).toContain(id);
      expect(pickBlocker(card, [], other, implementedSet)).toBeNull();
    }
    expect(ALL_MODIFIERS.find(c => c.id === MODIFIER_IDS.lawrenceOfArabia)!.cost).toBe(1);
    expect(ALL_MODIFIERS.find(c => c.id === MODIFIER_IDS.leapOfFaith)!.cost).toBe(3);
  });

  it('the pick path refuses held cards with the reason, and lets friends pick bot-held cards', () => {
    const everything = implemented;
    const draft = createTeamDraft(everything);
    expect(teamDraftSeat(draft)).toBe('A');
    expect(teamDraftPick(draft, 'A', MODIFIER_IDS.nightShift, everything)).toEqual({ ok: false, error: TWO_VS_ONE_HOLD_REASONS.all });
    const friendPick = teamDraftPick(draft, 'A', MODIFIER_IDS.camouflage, everything);
    expect(friendPick.ok).toBe(true);
    if (!friendPick.ok) return;
    expect(teamDraftSeat(friendPick.draft)).toBe('bot');
    expect(teamDraftPick(friendPick.draft, 'bot', MODIFIER_IDS.crabRave, everything)).toEqual({ ok: false, error: TWO_VS_ONE_HOLD_REASONS.bot });
  });

  it('a bot draft never picks a held card', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const random = seeded(seed);
      let draft = createTeamDraft();
      while (!isTeamDraftComplete(draft)) {
        const seat = teamDraftSeat(draft)!;
        if (seat === 'bot') draft = playBotDraftTurns(draft, random);
        else {
          const result = teamDraftFinish(draft, seat);
          if (!result.ok) throw new Error(result.error);
          draft = result.draft;
        }
      }
      expect(draft.picks.bot.length).toBeGreaterThan(0);
      for (const id of draft.picks.bot) {
        expect(TWO_VS_ONE_BALANCE_HOLDS.bot).not.toContain(id);
        expect(TWO_VS_ONE_BALANCE_HOLDS.all).not.toContain(id);
      }
    }
  });

  it('the bot picks Retaliatory Swipe about a quarter as often as an even pick', () => {
    const swipe = MODIFIER_IDS.retaliatorySwipe;
    expect(TWO_VS_ONE_BOT_PICK_WEIGHTS[swipe]).toBe(0.25);
    const options = teamDraftOptions(createTeamDraft(), 'bot');
    expect(options.map(c => c.id)).toContain(swipe);
    const random = seededRandom(42);
    const picks = 40_000;
    let hits = 0;
    for (let i = 0; i < picks; i++) if (pickTwoVsOneBotCard(options, random)!.id === swipe) hits++;
    // Even pick: 1 / n. Weighted: 0.25 / (n - 0.75), about a quarter of that.
    const ratio = hits / picks / (1 / options.length);
    expect(ratio).toBeGreaterThan(0.18);
    expect(ratio).toBeLessThan(0.32);
    // Seeded: the same seed gives the same picks.
    const a = seededRandom(7);
    const b = seededRandom(7);
    for (let i = 0; i < 50; i++) expect(pickTwoVsOneBotCard(options, a)!.id).toBe(pickTwoVsOneBotCard(options, b)!.id);
  });

  it('full bot drafts hold Retaliatory Swipe far less often than even picks would', () => {
    const swipe = MODIFIER_IDS.retaliatorySwipe;
    const botOnly = (pick: (draft: TeamDraft, random: () => number) => TeamDraft, seed: number) => {
      const random = seeded(seed);
      let draft = createTeamDraft();
      while (!isTeamDraftComplete(draft)) {
        const seat = teamDraftSeat(draft)!;
        if (seat === 'bot') draft = pick(draft, random);
        else {
          const result = teamDraftFinish(draft, seat);
          if (!result.ok) throw new Error(result.error);
          draft = result.draft;
        }
      }
      return draft.picks.bot;
    };
    // The old even pick, for comparison.
    const even = (draft: TeamDraft, random: () => number) => {
      const options = teamDraftOptions(draft, 'bot');
      const next = options.length ? teamDraftPick(draft, 'bot', options[Math.floor(random() * options.length)].id) : teamDraftFinish(draft, 'bot');
      if (!next.ok) throw new Error(next.error);
      return next.draft;
    };
    let weighted = 0;
    let before = 0;
    for (let seed = 1; seed <= 600; seed++) {
      if (botOnly(playBotDraftTurns, seed).includes(swipe)) weighted++;
      if (botOnly(even, seed).includes(swipe)) before++;
    }
    expect(before).toBeGreaterThan(30);
    expect(weighted / before).toBeGreaterThan(0.12);
    expect(weighted / before).toBeLessThan(0.45);
  });

  it('friends\' drafts are not weighted: they may pick Retaliatory Swipe and random friend picks take it as often as before', () => {
    const swipe = MODIFIER_IDS.retaliatorySwipe;
    const draft = createTeamDraft();
    expect(teamDraftOptions(draft, 'A').map(c => c.id)).toContain(swipe);
    expect(teamDraftPick(draft, 'A', swipe).ok).toBe(true);
    expect(twoVsOneBlocker(swipe, 'A')).toBeNull();
    expect(twoVsOneBlocker(swipe, 'bot')).toBeNull();
    // Harness drafts: friends pick evenly, the bot by weight. The bot drafts more cards from fewer
    // options (its holds), so without the weight it took the card more often than a friend.
    let friend = 0;
    let bot = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const picks = randomTeamDraft({ A: [], B: [], bot: [] }, { friend: 8, bot: 12 }, seededRandom(seed));
      if (picks.A.includes(swipe)) friend++;
      if (picks.bot.includes(swipe)) bot++;
    }
    expect(friend).toBeGreaterThan(40);
    expect(friend).toBeGreaterThan(bot);
  });

  it('only 2v1-ready cards are offered', () => {
    const draft = createTeamDraft();
    expect(teamDraftOptions(draft, 'A').map(c => c.id).every(id => TWO_VS_ONE_READY.includes(id))).toBe(true);
    expect(teamDraftOptions(draft, 'A').length).toBeGreaterThan(0);
    const ready = [MODIFIER_IDS.traitor];
    expect(teamDraftOptions(createTeamDraft(ready), 'A', ready).map(c => c.id)).toEqual([MODIFIER_IDS.traitor]);
  });

  it('the partner\'s ability card does not unlock Tells; the bot\'s does', () => {
    const ability = allowed.find(id => modifierRegistry.get(id)?.ability && !isSharedDraftModifier(id) && bothSeatsMay(id))!;
    const draft: TeamDraft = { picks: { A: [ability], B: [], bot: [] }, done: { A: false, B: false, bot: false }, turn: 2 };
    expect(teamDraftOptions(draft, 'B', allowed).map(c => c.id)).not.toContain(MODIFIER_IDS.tells);
    const botHasOne: TeamDraft = { ...draft, picks: { A: [], B: [], bot: [ability] } };
    expect(teamDraftOptions(botHasOne, 'B', allowed).map(c => c.id)).toContain(MODIFIER_IDS.tells);
  });

  it('a seat may not pick out of turn', () => {
    const draft = createTeamDraft(allowed);
    expect(teamDraftPick(draft, 'B', allowed[0], allowed)).toEqual({ ok: false, error: 'Not your pick.' });
  });
});
