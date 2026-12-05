import { NAPKIN_IDS as N, type ShopRarity } from './shopIds';

/** Map Napkins are played between matches; Match Napkins during a match (section 3.3). */
export type NapkinKind = 'map' | 'match';

/** A Napkin (docs/design/story-run-shop.md section 3.6). */
export interface NapkinDef {
  id: string;
  name: string;
  rarity: ShopRarity;
  kind: NapkinKind;
  /** The rule in plain words. */
  rule: string;
}

const def = (id: string, name: string, rarity: ShopRarity, kind: NapkinKind, rule: string): NapkinDef => ({ id, name, rarity, kind, rule });

/** Every designed Napkin, built or not (section 3.6). */
export const NAPKIN_TABLE: readonly NapkinDef[] = [
  def(N.pepTalk, 'Pep Talk', 'common', 'match', 'Your chosen pawn may move one extra square forward on its next move, if the path is clear. Cannot promote that way.'),
  def(N.shoelaceTie, 'Shoelace Tie', 'common', 'match', 'Pick an enemy non-King piece. It cannot move on the enemy\'s next move. It still gives check.'),
  def(N.stageWhisper, 'Stage Whisper', 'common', 'match', 'See the enemy\'s planned reply to each of your legal moves for this turn: an arrow appears when you select a piece. Uses the bot\'s principal line.'),
  def(N.umbrella, 'Umbrella', 'common', 'match', 'Your chosen non-King piece cannot be captured on the enemy\'s next move.'),
  def(N.sidestep, 'Sidestep', 'common', 'match', 'Move one of your attacked non-King pieces one square left or right to an empty square. Uses your move.'),
  def(N.fogLifter, 'Fog Lifter', 'common', 'match', 'Reveal every hidden square and piece for this turn and the enemy\'s next one.'),
  def(N.pogoStick, 'Pogo Stick', 'uncommon', 'match', 'One of your non-King pieces jumps over one next-door piece in a straight line to the empty square beyond. No capture. Uses your move.'),
  def(N.quickSwap, 'Quick Swap', 'uncommon', 'match', 'Swap two of your own non-King pieces that stand next to each other. Neither may land giving check. Uses your move.'),
  def(N.pocketPawn, 'Pocket Pawn', 'uncommon', 'match', 'Put a new pawn on an empty square of your 2nd rank. Uses your move.'),
  def(N.freshInk, 'Fresh Ink', 'uncommon', 'match', 'One of your cards on cooldown is ready again now.'),
  def(N.earlyWarning, 'Early Warning', 'uncommon', 'match', 'The next boss effect or House Rule is announced 1 round earlier than normal. Does not stop it.'),
  def(N.tidyUp, 'Tidy Up', 'uncommon', 'match', 'Remove one hazard a card made: a lava square, a mine, a wall, a vent. Never a boss effect or a House Rule.'),
  def(N.doubleEspresso, 'Double Espresso', 'rare', 'match', 'Before your move, one of your pawns steps forward. No capture, no check, no promotion. Then make your move.'),
  def(N.backFromLunch, 'Back From Lunch', 'rare', 'match', 'Your most recently captured knight or bishop comes back on its home square, if empty. Uses your move. Never in boss fights.'),
  def(N.promotionSlip, 'Promotion Slip', 'rare', 'match', 'One of your pawns on your 6th rank or beyond promotes now to a Knight or Bishop. Uses your move. Cannot give check.'),
  def(N.rationCard, 'Ration Card', 'common', 'map', '+15 Feathers.'),
  def(N.scoutNote, 'Scout Note', 'common', 'map', 'Show the opponent cards for every match node on the next floor.'),
  def(N.rerollScribble, 'Reroll Scribble', 'common', 'map', 'Reroll the card reward you are looking at, or the Roost\'s card stock.'),
  def(N.coupon, 'Coupon', 'common', 'map', 'Your next purchase at the Roost or Bread Cart costs half, rounded up to 5.'),
  def(N.fortuneCookie, 'Fortune Cookie', 'common', 'map', 'Draw 2 Napkins, keep 1.'),
  def(N.spaVoucher, 'Spa Voucher', 'uncommon', 'map', 'Recover 1 Composure, up to your max.'),
  def(N.shortcutMap, 'Shortcut Map', 'uncommon', 'map', 'Your next step may go to any node on the next floor.'),
  def(N.tradeIn, 'Trade-In', 'uncommon', 'map', 'Swap one card in your loadout for a random card of the same cost from the Tower\'s pool.'),
  def(N.eraser, 'Eraser', 'rare', 'map', 'Remove 1 curse from your loadout.'),
  def(N.rainCheck, 'Rain Check', 'rare', 'map', 'Played on the result screen after a lost or drawn non-boss match. Replay it with a new seed. The Composure is not lost.'),
];

/**
 * Napkins whose effect is built. Only these reach a run's pool; a builder adds
 * an id here in the same PR as its effect.
 */
export const BUILT_NAPKINS: ReadonlySet<string> = new Set<string>([
  // Match Napkins (engine/napkins.ts).
  N.pepTalk, N.shoelaceTie, N.umbrella, N.fogLifter,
  N.stageWhisper, N.sidestep, N.pogoStick, N.quickSwap, N.pocketPawn, N.freshInk,
  N.doubleEspresso, N.backFromLunch, N.promotionSlip,
  N.earlyWarning, N.tidyUp,
  // Map Napkins (mapNapkins.ts).
  N.rationCard, N.scoutNote, N.rerollScribble, N.coupon, N.fortuneCookie,
  N.spaVoucher, N.shortcutMap, N.tradeIn, N.eraser, N.rainCheck,
]);

/** The built Napkins. A run keeps the ids it could draw when it started (`napkinPool`). */
export const NAPKINS: readonly NapkinDef[] = NAPKIN_TABLE.filter(n => BUILT_NAPKINS.has(n.id));

/** A Napkin's design entry, built or not. */
export function napkinDef(id: string): NapkinDef | undefined {
  return NAPKIN_TABLE.find(n => n.id === id);
}
