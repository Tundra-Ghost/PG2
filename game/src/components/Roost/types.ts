import type { Rule } from './hand';
export type Kind = 'king' | 'pawn' | 'rook' | 'bishop' | 'knight' | 'queen';
export type Unit = { id: string; kind: Kind; xp: number; evo?: string; mutation?: string };
export type Fighter = Unit & {
  at: number;
  enemy: boolean;
  hp: number;
  maxHp: number;
  shield?: number;
  boss?: boolean;
  temp?: boolean;
  cooldown?: number;
  hidden?: boolean;
  wokeOn?: number;
  original?: Kind;
  charmedUntil?: number;
  movement?: Kind;
};
export type Goal = 'heist' | 'hunt' | 'hold' | 'survive' | 'escort' | 'frenzy' | 'turf' | 'clear' | 'boss';
export type Relic =
  | 'trail'
  | 'recruit'
  | 'chain'
  | 'insurance'
  | 'echo'
  | 'clone'
  | 'shock'
  | 'jackpot'
  | 'clock'
  | 'armor'
  | 'haste'
  | 'tax'
  | 'crown'
  | 'fang'
  | 'curse'
  | 'lantern'
  | 'codex'
  | 'quiver'
  | 'hourglass'
  | 'medallion'
  | 'falcon'
  | 'saddle'
  | 'vault'
  | 'egg'
  | 'tea'
  | 'pin'
  | 'lens'
  | 'backpay'
  | 'mitre'
  | 'whistle'
  | 'redline'
  | 'hollow'
  | 'prison'
  | 'winter'
  | 'ransom'
  | 'static'
  | 'grudge'
  | 'wax'
  | 'mirror'
  | 'laurel';
export type Spec = {
  // Only the isolated night train uses these rules. Never written into a run.
  rail?: 1 | 2 | 3;
  seed: number;
  district: number;
  level: number;
  difficulty: number;
  goal: Goal;
  elite: boolean;
  hero: number;
  units: Unit[];
  relics: Relic[];
  courierCharge?: boolean;
  bossVersion?: 2;
  // Absent on tables already in progress before the three-flag rule.
  flagRush?: true;
  crossfire?: true;
  // Stored on the table so older suspended fights keep their original rules.
  material?: true;
  blitz?: boolean;
  size?: number;
  finish?: number;
  fugitive?: boolean;
};
export type Battle = {
  /** An approved substitution in a pending draft. Removed when the three lock. */
  restitch?: [Rule, Rule];
  openingSwap?: [string, string];
  handVersion?: 2;
  encore?: true;
  rules?: Rule[];
  sheltered?: boolean;
  bossPhase?: 1 | 2;
  bossPreview?: string;
  awakening?: 'pawn' | 'knight';
  roots?: number[];
  delayed?: number[];
  used?: string[];
  spec: Spec;
  w: number;
  h: number;
  units: Fighter[];
  holes: number[];
  bread: number[];
  targets: number[];
  danger: number[];
  terrain: Record<number, string>;
  turn: number;
  limit: number;
  meter: number;
  mayhem: number;
  power: number;
  phase: 'player' | 'enemy' | 'won' | 'lost';
  objective: string;
  progress: string;
  warning: string;
  log: string[];
  kills: number;
  casualties: string[];
  deaths?: {
    turn: number;
    seq: number;
    target: string;
    enemy: boolean;
    at: number;
    source: string;
    reason: string;
  }[];
  earned: number;
  xp: Record<string, number>;
  combo: number;
  fx: { type: string; at: number; from?: number; cue?: string; impact?: number }[];
  seq: number;
  rng: number;
  nextId: number;
  roundKills: number;
  collected: number;
  held: number;
  bonus: number;
  revived: boolean;
  fallen: Fighter[];
  crypt?: Fighter[];
  leader: string;
  mark?: string;
  ban?: number[];
  hazard?: string;
  lastTrain?: number;
  storm?: string;
  royalUntil?: number;
  charged?: boolean;
  volley: number;
  usedCards?: string[];
};
