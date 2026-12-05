import { findNode, type MapNode } from './map';
import { addCard, changeComposure, changeFeathers, isCurse, removeCard, runRandom, setFlag, type RunState } from './run';
import { cardRewardOffer, repairOptions, rerollRoostCards, type RoostStock } from './roost';
import { napkinDef } from './napkins';
import { NAPKIN_IDS as N } from './shopIds';
import { drawNapkins, removeNapkin } from './napkinHand';
import { PASSAGE_FLAG } from './tower4Events';
import type { RunContext, RunPending, RunSession } from './session';

/**
 * Map Napkins N16 to N25 (docs/design/story-run-shop.md section 3.6): played
 * on the map, a reward screen, a relic pick, the Roost or the Perch. Any number,
 * free. Each returns the session after it, or why it cannot be played now.
 */

export const RATION_CARD_FEATHERS = 15;
/** Scout Note: shows the opponent cards on a floor's match nodes. The floor number follows. */
export const SCOUT_NOTE_PREFIX = 'scout-note:';

/** Whether a Scout Note shows the opponent cards on this floor's match nodes (read by the map screen). */
export function scoutNoteShows(run: Pick<RunState, 'flags'>, floor: number): boolean {
  return run.flags.includes(`${SCOUT_NOTE_PREFIX}${floor}`);
}
/** Coupon: the next purchase at the Roost or Bread Cart costs half. */
export const COUPON_FLAG = 'napkin-coupon';
export const FORTUNE_COOKIE_DRAW = 2;

/** Where a Map Napkin may be played. A full hand (discard) is settled first. */
const PLAYABLE_AT: readonly RunPending['t'][] = ['map', 'reward', 'relic', 'roost', 'perch', 'napkinPick', 'cart'];

/** Half price, rounded up to 5. */
export function couponPrice(price: number): number {
  return Math.ceil(price / 2 / 5) * 5;
}

/** The Roost stock as priced now: halved while a Coupon is active. */
export function couponStock(run: RunState, stock: RoostStock): RoostStock {
  if (!run.flags.includes(COUPON_FLAG)) return stock;
  return {
    cards: stock.cards.map(c => ({ ...c, price: couponPrice(c.price) })),
    relic: stock.relic ? { ...stock.relic, price: couponPrice(stock.relic.price) } : null,
    ...(stock.packet !== undefined ? { packet: stock.packet ? { ...stock.packet, price: couponPrice(stock.packet.price) } : null } : {}),
    ...(stock.boons ? { boons: stock.boons.map(b => ({ ...b, price: couponPrice(b.price) })) } : {}),
    ...(stock.napkins ? { napkins: stock.napkins.map(n => ({ ...n, price: couponPrice(n.price) })) } : {}),
  };
}

/** The next floor up from where Viktor stands. */
function nextFloor(s: RunSession): number {
  const here = s.at ? findNode(s.map, s.at)?.floor ?? 0 : 0;
  return here + 1;
}

/** The match a Rain Check can replay: a lost or drawn non-boss match, kept until the next action. */
export interface RainCheck {
  node: MapNode;
  /** The run as it was before the match ended. */
  run: RunState;
}

type Played = { session: RunSession; error: null } | { session: RunSession; error: string };

export function playMapNapkin(s: RunSession, napkinId: string, target: string | undefined, ctx: RunContext, matchSeed: (run: RunState) => [number, RunState]): Played {
  const fail = (error: string): Played => ({ session: s, error });
  const ok = (session: RunSession): Played => ({ session, error: null });
  if (!ctx.shop) return fail('This run has no Napkins.');
  if (!(s.run.napkins ?? []).includes(napkinId)) return fail('That Napkin is not in your hand.');
  const def = napkinDef(napkinId);
  if (!def || def.kind !== 'map') return fail('That Napkin is played in a match.');
  if (s.run.status !== 'active') return fail('The run is over.');
  const p = s.pending;
  if (!PLAYABLE_AT.includes(p.t)) return fail('Not now.');
  // The Napkin is used up, whatever it does.
  const run = removeNapkin(s.run, napkinId);
  switch (napkinId) {
    case N.rationCard:
      return ok({ ...s, run: changeFeathers(run, RATION_CARD_FEATHERS) });
    case N.scoutNote:
      return ok({ ...s, run: setFlag(run, `${SCOUT_NOTE_PREFIX}${nextFloor(s)}`) });
    case N.rerollScribble: {
      if (p.t === 'reward' && p.skipPays) {
        const [offer, next] = cardRewardOffer(run, ctx.implemented, p.offer.length);
        return ok({ ...s, run: next, pending: { ...p, offer } });
      }
      if (p.t === 'roost') {
        if (!p.stock.cards.length) return fail('No cards left to reroll.');
        const [stock, next] = rerollRoostCards(run, p.stock, ctx.implemented);
        return ok({ ...s, run: next, pending: { t: 'roost', stock } });
      }
      return fail('Play it on a match reward or at the Roost.');
    }
    case N.coupon:
      if (run.flags.includes(COUPON_FLAG)) return fail('A Coupon is already waiting.');
      return ok({ ...s, run: setFlag(run, COUPON_FLAG) });
    case N.fortuneCookie: {
      const [offer, next] = drawNapkins(run, [...ctx.shop.napkins], FORTUNE_COOKIE_DRAW);
      if (!offer.length) return ok({ ...s, run: next });
      return ok({ ...s, run: next, pending: { t: 'napkinPick', offer, next: p } });
    }
    case N.spaVoucher:
      if (run.composure >= run.maxComposure) return fail('Composure is full.');
      return ok({ ...s, run: changeComposure(run, 1) });
    case N.shortcutMap:
      // The same free step as the Secret Passage: any node on the next floor.
      if (run.flags.includes(PASSAGE_FLAG)) return fail('Your next step is already free.');
      // Before the first step every floor 1 node is open anyway.
      if (s.at === null) return fail('Take your first step first.');
      return ok({ ...s, run: setFlag(run, PASSAGE_FLAG) });
    case N.tradeIn: {
      if (!target || !run.loadout.includes(target)) return fail('Pick a card in your loadout.');
      if (isCurse(target)) return fail('Curses cannot be traded in.');
      const options = repairOptions(run, target, ctx.implemented);
      if (!options.length) return fail('No card of that cost to swap in.');
      const [f, next] = runRandom(run);
      return ok({ ...s, run: addCard(removeCard(next, target), options[Math.floor(f * options.length)]) });
    }
    case N.eraser:
      if (!target || !run.loadout.includes(target) || !isCurse(target)) return fail('Pick a curse in your loadout.');
      return ok({ ...s, run: removeCard(run, target) });
    case N.rainCheck: {
      if (!s.rainCheck || p.t !== 'map') return fail('Play it right after a lost or drawn match.');
      // The match never counted: the run goes back to before it, keeping only its
      // random draws moved on, and the match is played again with a new seed.
      const before = { ...s.rainCheck.run, napkins: run.napkins, shopRng: run.shopRng, rngState: run.rngState };
      const [seed, next] = matchSeed(before);
      const { rainCheck: _r, ...rest } = s;
      return ok({ ...rest, at: s.rainCheck.node.id, run: next, pending: { t: 'match', node: s.rainCheck.node, seed } });
    }
    default:
      return fail('That Napkin is not built yet.');
  }
}
