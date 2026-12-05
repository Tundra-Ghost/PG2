import { BOON_IDS as B, type ShopRarity } from './shopIds';

/** Where a Boon sits (section 1.2): one Board Boon, one Piece Boon per piece type, any number of Perks. */
export type BoonSlot = 'board' | 'piece' | 'perk';

/** Piece types a Piece Boon may target. No Queen or King Boons. */
export type BoonPieceType = 'pawn' | 'knight' | 'bishop' | 'rook';

/** A Boon (docs/design/story-run-shop.md section 1.4). */
export interface BoonDef {
  id: string;
  name: string;
  rarity: ShopRarity;
  slot: BoonSlot;
  /** Price in Tower 1, before the Tower step-up. */
  price: number;
  /** The rule in plain words. */
  rule: string;
  /** Piece Boons: the piece types its target may be. Empty for Spare Pawn, which takes the pawn slot with no target. */
  targets?: readonly BoonPieceType[];
  /** Piece Boons with no target: the slot it takes. */
  pieceSlot?: BoonPieceType;
  /** Board Boons: needs this Board Boon held, and replaces it. */
  needs?: string;
}

const MINORS: readonly BoonPieceType[] = ['knight', 'bishop', 'rook'];

/** Every designed Boon, built or not (section 1.4). */
export const BOON_TABLE: readonly BoonDef[] = [
  { id: B.foldingLeaf, name: 'Folding Leaf', rarity: 'uncommon', slot: 'board', price: 35, rule: 'The board has 9 files (a to i). Both sides get a pawn on the new file. Viktor also gets a Knight on his i back-rank square. The opponent\'s i back-rank square stays empty. Castling is unchanged.' },
  { id: B.bothLeavesOut, name: 'Both Leaves Out', rarity: 'rare', slot: 'board', price: 60, needs: B.foldingLeaf, rule: 'Needs Folding Leaf. The board has 10 files. Both sides get pawns on i and j. Viktor gets a Knight on i and a Bishop on j. The opponent gets nothing on its back rank there. Replaces Folding Leaf.' },
  { id: B.longTable, name: 'Long Table', rarity: 'rare', slot: 'board', price: 55, rule: 'The board has 10 ranks. Two empty ranks sit in the middle. Viktor\'s pawns may move 3 squares on their first move. The opponent\'s may move 2, as usual.' },
  { id: B.picnicBlanket, name: 'Picnic Blanket', rarity: 'uncommon', slot: 'board', price: 30, rule: 'A seeded square on Viktor\'s 3rd rank is a picnic blanket. A Viktor piece standing on it cannot be captured. The King never gets this. Packed away after round 20.' },
  { id: B.breadcrumbTrail, name: 'Breadcrumb Trail', rarity: 'common', slot: 'board', price: 15, rule: 'Three seeded empty squares in the opponent\'s half hold crumbs. The first Viktor piece to end a move on each one picks it up: +3 Feathers. Max 9 a match.' },
  { id: B.wetPaint, name: 'Wet Paint', rarity: 'common', slot: 'board', price: 20, rule: 'Two seeded squares on Viktor\'s 4th rank are wet for the first 10 rounds. Opponent pieces cannot end a move there. Kings ignore it.' },
  { id: B.trainingWheels, name: 'Training Wheels', rarity: 'common', slot: 'piece', price: 20, targets: ['pawn'], rule: 'Your chosen pawn may step one square straight back, once per match, to an empty square. Not onto your 1st rank. It uses your move.' },
  { id: B.pawnHelmet, name: 'Pawn Helmet', rarity: 'uncommon', slot: 'piece', price: 30, targets: ['pawn'], rule: 'The first time your chosen pawn is captured in a match, it goes back to its starting square instead, if that square is empty.' },
  { id: B.knightSchool, name: 'Knight School', rarity: 'uncommon', slot: 'piece', price: 35, targets: ['knight'], rule: 'Your chosen knight may also step one square straight to an empty square. No captures that way.' },
  { id: B.bishopsUmbrella, name: 'Bishop\'s Umbrella', rarity: 'common', slot: 'piece', price: 25, targets: ['bishop'], rule: 'Your chosen bishop may also step one square straight to an empty square, once per match. No captures that way.' },
  { id: B.movingDay, name: 'Moving Day', rarity: 'uncommon', slot: 'piece', price: 30, targets: ['rook'], rule: 'Once per match, you may castle with your chosen rook even if it or the King has moved. All other castling rules hold.' },
  { id: B.stickyFeet, name: 'Sticky Feet', rarity: 'common', slot: 'piece', price: 20, targets: MINORS, rule: 'Your chosen non-pawn piece cannot be moved by any modifier effect it does not own. Your own moves still move it.' },
  { id: B.sparePawn, name: 'Spare Pawn', rarity: 'rare', slot: 'piece', price: 45, pieceSlot: 'pawn', rule: 'Pawn slot. Every match, Viktor starts with one extra pawn on a seeded empty square of his 3rd rank.' },
  { id: B.biggerTray, name: 'Bigger Tray', rarity: 'rare', slot: 'perk', price: 60, rule: '+1 max cards in the loadout draft. The budget does not change.' },
  { id: B.loyaltyStampCard, name: 'Loyalty Stamp Card', rarity: 'uncommon', slot: 'perk', price: 30, rule: 'Everything at the Roost and the Bread Cart costs 15% less, rounded down to 5.' },
  { id: B.secondHelping, name: 'Second Helping', rarity: 'uncommon', slot: 'perk', price: 35, rule: 'Card rewards offer 4 cards, not 3.' },
  { id: B.luckyCrumb, name: 'Lucky Crumb', rarity: 'common', slot: 'perk', price: 15, rule: 'Skipping a card reward pays 15 Feathers, not 8.' },
  { id: B.comfyCushion, name: 'Comfy Cushion', rarity: 'rare', slot: 'perk', price: 70, rule: '+1 max Composure, and recover 1 now.' },
  { id: B.cardSleeve, name: 'Card Sleeve', rarity: 'uncommon', slot: 'perk', price: 25, rule: 'Hold 1 more Napkin (8, not 7).' },
  { id: B.weatherVane, name: 'Weather Vane', rarity: 'common', slot: 'perk', price: 20, rule: 'Masked and Overgrown nodes show what they hold. Opponent cards still stay hidden until the match is picked.' },
  { id: B.curseJar, name: 'Curse Jar', rarity: 'uncommon', slot: 'perk', price: 25, rule: 'Each curse in the loadout pays +3 Feathers per match won. Max +12 a match.' },
];

/**
 * Boons whose effect is built. Only these reach a run's pool; a builder adds an
 * id here in the same PR as its effect. Perks are run rules (boonShop.ts).
 */
export const BUILT_BOONS: ReadonlySet<string> = new Set<string>([
  B.biggerTray, B.loyaltyStampCard, B.secondHelping, B.luckyCrumb,
  B.comfyCushion, B.cardSleeve, B.weatherVane, B.curseJar,
  // Match Boons (engine/boons.ts, engine/boonTerrain.ts). Folding Leaf and Both
  // Leaves Out wait for the owner: most Tower opponents' cards keep the normal board.
  B.trainingWheels, B.pawnHelmet, B.knightSchool, B.bishopsUmbrella, B.movingDay, B.stickyFeet, B.sparePawn,
  B.picnicBlanket, B.breadcrumbTrail, B.wetPaint,
]);

/** The built Boons. A run keeps the ids built when it started (`boonPool`). */
export const BOONS: readonly BoonDef[] = BOON_TABLE.filter(b => BUILT_BOONS.has(b.id));

/** A Boon's design entry, built or not. */
export function boonDef(id: string): BoonDef | undefined {
  return BOON_TABLE.find(b => b.id === id);
}
