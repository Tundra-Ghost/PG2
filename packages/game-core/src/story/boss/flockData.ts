import type { PieceType, Square } from '../../engine/types';

/**
 * The Flock's blocs, voters, Motions and Sittings (docs/story/tower-5.md
 * section 9). Data only, so the balance run can change numbers without
 * touching flock.ts.
 */

export type Bloc = 'doves' | 'hawks' | 'crumbs';
export const BLOCS: readonly Bloc[] = ['doves', 'hawks', 'crumbs'];

export interface BlocDef {
  name: string;
  /** The badge: an icon and a name, never colour alone. */
  badge: string;
  /** The strip's line while this bloc leads. */
  lean: string;
}

export const BLOC_DEFS: Readonly<Record<Bloc, BlocDef>> = {
  doves: { name: 'Doves', badge: 'Olive branch', lean: 'The Doves lead. The Flock prefers to save threatened pieces, retreat and castle.' },
  hawks: { name: 'Hawks', badge: 'Talon', lean: 'The Hawks lead. The Flock prefers captures, then checks, then moving forward.' },
  crumbs: { name: 'Crumbs', badge: 'Bread roll', lean: 'The Crumbs lead. The Flock prefers moves toward the Bread square.' },
};

export interface VoterDef {
  name: string;
  bloc: Bloc | null;
  piece: PieceType;
  square: Square;
  /** Tooltip only, no effect on play. */
  quirk: string;
}

/** The Black pieces that vote. The other four pawns are the public gallery. Gerald abstains. */
export const VOTERS: readonly VoterDef[] = [
  { name: 'Beakonsfield', bloc: 'doves', piece: 'queen', square: 'd8', quirk: 'The Speaker. Has said only "Order" since 1911.' },
  { name: 'Dovey Jones', bloc: 'doves', piece: 'bishop', square: 'c8', quirk: 'Keeps a locker of confiscated breadcrumbs.' },
  { name: 'Plumella', bloc: 'doves', piece: 'bishop', square: 'f8', quirk: 'Knits during debates.' },
  { name: 'Coo-per', bloc: 'doves', piece: 'pawn', square: 'd7', quirk: 'Takes the minutes, in Coo.' },
  { name: 'Wingston', bloc: 'hawks', piece: 'rook', square: 'a8', quirk: 'Gives every speech as if it were his last.' },
  { name: 'Squabrina', bloc: 'hawks', piece: 'rook', square: 'h8', quirk: 'Suspended from the chamber four times. Proud of all of them.' },
  { name: 'Peckham', bloc: 'hawks', piece: 'knight', square: 'b8', quirk: 'Hops when he is excited, which is always.' },
  { name: 'Hatchworth', bloc: 'hawks', piece: 'pawn', square: 'e7', quirk: 'New. Has not yet been told anything.' },
  { name: 'Crumbert', bloc: 'crumbs', piece: 'knight', square: 'g8', quirk: 'Keeps a sandwich under his wing for emergencies.' },
  { name: 'Gustav Grain', bloc: 'crumbs', piece: 'pawn', square: 'c7', quirk: 'Wants it noted that he objects.' },
  { name: 'Pidge Podge', bloc: 'crumbs', piece: 'pawn', square: 'f7', quirk: 'Votes with whoever spoke last.' },
  { name: 'Gerald', bloc: null, piece: 'king', square: 'e8', quirk: 'Abstains. He was the first to land on Viktor\'s board. He looks like he knew.' },
];

export type MotionId = 'dive' | 'talons' | 'berserk' | 'shield' | 'tea' | 'space' | 'lunch' | 'seagull' | 'feeding';

export interface MotionDef {
  name: string;
  bloc: Bloc;
  /** Exactly what happens, shown when it is announced. */
  text: string;
  /** Rounds it lasts once started; 0 for an instant Motion or one that lasts a single move. */
  rounds: number;
  /** Only from Sitting 2. */
  fromSitting?: 2;
  /** Beakonsfield's coo when it is tabled, and what the Subtitles say. */
  coo: string;
  sub: string;
}

export const MOTIONS: Readonly<Record<MotionId, MotionDef>> = {
  dive: { name: 'Dive', bloc: 'hawks', text: 'The marked Flock rook shoves the marked piece next to it one square further along the line, if that square is empty (never a King).', rounds: 0, coo: 'Coo. (Wingston flexes)', sub: 'Order.' },
  talons: { name: 'Talons', bloc: 'hawks', text: 'The marked Flock knight may jump twice on the Flock\'s next move, capturing only on the second jump.', rounds: 0, coo: 'Coo. (Peckham hops twice in place)', sub: 'Order.' },
  berserk: { name: 'Berserk', bloc: 'hawks', text: 'If the marked Flock piece captures on the Flock\'s next move, it takes one more capture if it has one.', rounds: 0, fromSitting: 2, coo: 'COO.', sub: 'ORDER.' },
  shield: { name: 'Shield Wall', bloc: 'doves', text: 'The marked Flock pieces (up to two) cannot be captured on your next move.', rounds: 0, coo: 'Coo. (two pawns link wings)', sub: 'Order.' },
  tea: { name: 'Tea Break', bloc: 'doves', text: 'Neither Queen can capture for 2 rounds, except to get out of check.', rounds: 2, coo: 'Coo. (Beakonsfield pours a very small tea)', sub: 'Order.' },
  space: { name: 'Personal Space', bloc: 'doves', text: 'Your marked pawns next to Gerald are pushed one square back, if the square is empty.', rounds: 0, coo: 'Coo. (Gerald looks uncomfortable)', sub: 'Order.' },
  lunch: { name: 'Lunch Recess', bloc: 'crumbs', text: 'No rook or Queen moves for 1 round, on either side. Not for a side in check.', rounds: 1, coo: 'Coo. (Crumbert produces a sandwich)', sub: 'Order.' },
  seagull: { name: 'Seagull!', bloc: 'crumbs', text: 'Each side\'s marked most advanced pawn is dragged one square back, if the square is empty.', rounds: 0, coo: 'Coo? (everyone looks at the public gallery. Sid waves.)', sub: 'Order?' },
  feeding: { name: 'Feeding Time', bloc: 'crumbs', text: 'A pigeon sits on one marked piece of each side: it cannot move on its owner\'s next move. It still gives check.', rounds: 0, coo: 'Coo. (a pigeon lands on one of your pieces)', sub: 'Order.' },
};

/** Viktor's reply when a Motion is tabled (tower-5.md section 10): to himself, or in nonsense Coo with Subtitles on. */
export const MOTION_REPLIES: Readonly<Record<MotionId, { aside: string; nonsense: string; mad?: string }>> = {
  dive: { aside: 'Their rook is stretching.', nonsense: 'My rook is a vicar.' },
  talons: { aside: 'Twice. Of course twice.', nonsense: 'Two soups, please.' },
  berserk: { aside: 'That is not order.', nonsense: 'I am the order of beans.', mad: 'That is the most order. That is all the order.' },
  shield: { aside: 'That is very sweet. Now they will not move.', nonsense: 'Your wings are my aunt.' },
  tea: { aside: 'Again with the tea.', nonsense: 'One lump of Thursday.' },
  space: { aside: 'I am not standing that close.', nonsense: 'Gerald is a cupboard.' },
  lunch: { aside: 'It is not lunchtime.', nonsense: 'My lunch is a staircase.', mad: 'It is always lunchtime.' },
  seagull: { aside: 'Not him again.', nonsense: 'I too am a seagull.' },
  feeding: { aside: 'He is not food.', nonsense: 'He is a small bus.' },
};

/** A Motion is never tabled while its card is in play (tower-5.md section 9). */
export const MOTION_CLASH: Readonly<Partial<Record<MotionId, string>>> = {
  dive: 'MOD-C009', // YEET
  talons: 'MOD-C016', // Bullet Time
  berserk: 'MOD-E006', // BOY.
  shield: 'MOD-C013', // Hold My Bread
  space: 'MOD-C017', // Get Off My Lawn
  lunch: 'MOD-B016', // Lunch Break
  seagull: 'MOD-B017', // MINE!
  feeding: 'MOD-B002', // Distracted Piece
};

export type Sitting = 1 | 2 | 3;

export interface SittingDef {
  name: string;
  /** Rounds from one Motion's start to the next. */
  every: number;
  /** The Sitting starts once the Flock has lost this many points... */
  lost: number;
  /** ...or this many whole blocs are captured... */
  blocs: number;
  /** ...or at this round. */
  round: number;
}

export const SITTINGS: Readonly<Record<Sitting, SittingDef>> = {
  1: { name: 'Call to Order', every: 5, lost: 0, blocs: 0, round: 0 },
  2: { name: 'Filibuster', every: 4, lost: 8, blocs: 1, round: 16 },
  3: { name: 'Full Flock', every: 4, lost: 16, blocs: 2, round: 30 },
};

/** Numbers the balance run tunes. */
export const FLOCK_TUNING = {
  /** The first Motion starts at the start of this round (tabled at the end of round 4). */
  firstStartRound: 6,
  /** Centipawns the lean may cost the bot. */
  leanMargin: 50,
  /** The Flock's slip rate: 2% puts the decent proxy at 42% (balance-report.md). */
  slip: 0.02,
};
