// One part per band. Each part changes a rule, no passive score multipliers.
export const parts = {
  coil: {
    name: 'Arc coil',
    class: 'Rook',
    rule: 'Rook captures also strike one adjacent jammer. The Queen is insulated.',
  },
  rail: {
    name: 'Crossfeed',
    class: 'Bishop',
    rule: 'Your bishop can also step one square straight in any direction.',
  },
  spring: {
    name: 'Spring mount',
    class: 'Knight',
    rule: 'Your knight can also step one square diagonally.',
  },
  mast: {
    name: 'Twin aerials',
    class: 'Rook',
    rule: 'Your rook can also step one square diagonally.',
  },
  loaf: {
    name: 'Bakery link',
    class: 'Repair',
    rule: 'A second loaf drops each wave. Every loaf also repairs 1 tower heart.',
  },
  cage: {
    name: 'Copper mesh',
    class: 'Shield',
    rule: 'Each guard starts every wave with a shield. It repels one attacker.',
  },
  cell: {
    name: 'Dynamo',
    class: 'Power',
    rule: 'Every capture by a guard earns 1 charge instead of every third capture.',
  },
  valve: {
    name: 'Hot tubes',
    class: 'Power',
    rule: 'Start every wave fully charged. Your first Pause each wave is free.',
  },
  spare: {
    name: 'Night crew',
    class: 'Backup',
    rule: 'A second rook joins the guard on f3 for the rest of the broadcast.',
  },
  echo: {
    name: 'Echo chamber',
    class: 'Pulse',
    rule: 'Pulse also hits one jammer within two squares. First Pulse each wave costs 1.',
  },
  fuse: {
    name: 'Circuit breaker',
    class: 'Tower',
    rule: 'Repair 1 heart now. Cancel the first ordinary breach each wave.',
  },
  delay: {
    name: 'Tape loop',
    class: 'Pause',
    rule: 'Your first two guard captures each wave pause the reply for free.',
  },
} as const;
export type Part = keyof typeof parts;
const decks: Part[][] = [
  ['coil', 'rail', 'spring', 'mast'],
  ['loaf', 'cage', 'cell', 'valve'],
  ['spare', 'echo', 'fuse', 'delay'],
];

export function offer(seed: number, wave: number) {
  const deck = decks[wave];
  if (!deck) return [];
  const offset = (seed >>> (wave * 2 + 1)) % deck.length;
  return [...deck.slice(offset), ...deck.slice(0, offset)].slice(0, 3);
}
