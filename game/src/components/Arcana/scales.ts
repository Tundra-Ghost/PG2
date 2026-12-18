// The guild gives each of its eight witnesses a fixed weight. Bonuses look at
// the seats only, never another bonus, so a preview and an audit cannot diverge.
interface Weight {
  base: number;
  seal: string;
  detail: string;
  bonus: (from: number, to: number) => number;
}
export const weights: readonly Weight[] = [
  {
    base: 5,
    seal: '→ 2',
    detail: 'Give 2 to the next card on the right.',
    bonus: (from, to) => (to === from + 1 ? 2 : 0),
  },
  {
    base: 3,
    seal: '3 ←',
    detail: 'Give 3 to the next card on the left.',
    bonus: (from, to) => (to === from - 1 ? 3 : 0),
  },
  {
    base: 4,
    seal: 'R +4',
    detail: 'Gain 4 in the right window.',
    bonus: (from, to) => (from === 2 && to === from ? 4 : 0),
  },
  {
    base: 2,
    seal: '2 ↔ 2',
    detail: 'Give 2 to each neighbour.',
    bonus: (from, to) => (Math.abs(from - to) === 1 ? 2 : 0),
  },
  {
    base: 5,
    seal: 'M +2',
    detail: 'Gain 2 in the middle window.',
    bonus: (from, to) => (from === 1 && to === from ? 2 : 0),
  },
  {
    base: 4,
    seal: 'L +3',
    detail: 'Gain 3 in the left window.',
    bonus: (from, to) => (from === 0 && to === from ? 3 : 0),
  },
  {
    base: 3,
    seal: '⇆ 3',
    detail: 'From either end, give 3 to the other end.',
    bonus: (from, to) => (Math.abs(from - to) === 2 ? 3 : 0),
  },
  { base: 6, seal: 'Fixed', detail: 'Six in any window. Gives no bonus.', bonus: () => 0 },
];

export type Round = 0 | 1 | 2;
export type Seats = (number | null)[];
export type Deal = { round: Round; hand: number[]; bids: number[] };
export const needed = (r: Round) => (r === 0 ? 2 : 3);
export const blankSeats = (): Seats => [null, null, null];

export function weigh(seats: Seats, to: number) {
  const id = seats[to];
  const gifts: { id: number; amount: number }[] = [];
  let total = 0;
  if (id != null) {
    total = weights[id].base;
    seats.forEach((other, from) => {
      if (other === null) return;
      const amount = weights[other].bonus(from, to);
      if (amount) gifts.push({ id: other, amount });
      total += amount;
    });
  }
  return { id, total, gifts };
}

export const meets = (round: Round, value: number, bid: number) =>
  round === 2 ? value === bid : value > bid;

function clears(round: Round, bids: number[], values: number[]) {
  let n = 0;
  for (let i = 0; i < 3; i++) if (meets(round, values[i], bids[i])) n++;
  return n >= needed(round);
}

function lines(hand: number[]) {
  const out: { ids: number[]; values: number[]; assists: number }[] = [];
  for (const a of hand)
    for (const b of hand)
      if (a !== b)
        for (const c of hand) {
          if (c === a || c === b) continue;
          const ids = [a, b, c];
          const result = ids.map((_, i) => weigh(ids, i));
          out.push({
            ids,
            values: result.map((x) => x.total),
            assists: result.reduce((n, x) => n + x.gifts.length, 0),
          });
        }
  return out;
}

export function solutions({ hand, round, bids }: Deal) {
  return lines(hand)
    .filter((x) => clears(round, bids, x.values))
    .map((x) => x.ids);
}

// Prefer a solution that preserves the placements already made, then one
// that uses the most cards in hand on the scales. Reveal only one placement.
export function suggest(deal: Deal, seats: Seats) {
  function cost(ids: number[]) {
    return ids.reduce((n, id, i) => n + (seats[i] === id ? 0 : seats.includes(id) ? 3 : 4), 0);
  }
  const line = solutions(deal).sort((a, b) => cost(a) - cost(b))[0];
  const place = line.findIndex((id, i) => id !== seats[i]);
  if (place === -1) return;
  return { place, id: line[place], reading: weigh(line, place) };
}

// Moving a card within a full row is a swap. A sixth card cannot
// sneak into the dealing room via keyboard or an abandoned drag.
export function seat(deal: Deal, current: Seats, id: number, place: number) {
  if (!deal.hand.includes(id) || !Number.isInteger(place) || place < 0 || place > 2 || current[place] === id)
    return current;
  const next = current.slice();
  const from = next.indexOf(id);
  if (from !== -1) next[from] = next[place];
  next[place] = id;
  return next;
}

function stream(seed: number) {
  let x = seed | 0 || 0x43726565;
  return (n: number) => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return Math.floor(((x >>> 0) / 4294967296) * n);
  };
}
function shuffle<T>(xs: T[], rand: (max: number) => number) {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}

export function deal(round: Round, seed: number): Deal {
  const rand = stream(Math.imul(seed, 0x9e3779b1) ^ Math.imul(round + 1, 0x1b873593));
  const low = [8, 2, 1][round],
    high = [24, 6, 1][round];
  for (let attempt = 0; attempt < 8; attempt++) {
    const hand = shuffle(
      weights.map((_, i) => i),
      rand,
    ).slice(0, 5);
    const orders = shuffle(lines(hand), rand);
    for (const { values, assists } of orders) {
      if (assists < round) continue;
      const bids = values.map((v) => (round === 2 ? v : Math.max(2, v - 1 - rand(2))));
      if (round === 0) bids[rand(3)] = 5 + rand(3);
      if (new Set(bids).size !== 3) continue;
      const won = orders.filter((x) => clears(round, bids, x.values));
      if (won.length < low || won.length > high) continue;
      if (
        round !== 0 &&
        won.some((x) =>
          clears(
            round,
            bids,
            x.ids.map((i) => weights[i].base),
          ),
        )
      )
        continue;
      return { round, hand, bids };
    }
  }
  // Bound generation time on slow phones. These fixed deals pass the same
  // difficulty and assistance checks as generated deals.
  return reserve(round);
}

export function reserve(round: Round): Deal {
  return round === 0
    ? { round, hand: [2, 1, 7, 6, 3], bids: [8, 2, 7] }
    : round === 1
      ? { round, hand: [3, 6, 4, 1, 2], bids: [5, 2, 6] }
      : { round, hand: [1, 0, 4, 2, 5], bids: [4, 10, 3] };
}
