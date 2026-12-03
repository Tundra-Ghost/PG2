/**
 * The Groundskeeper's Seasons and numbers (docs/story/tower-3.md section 9).
 * Data only, so the balance run can change numbers without touching groundskeeper.ts.
 */

export type Season = 1 | 2 | 3;

export interface SeasonDef {
  name: string;
  /** Seedlings in a row. */
  rowSize: number;
  /** Wilted rows leave compost. */
  compost: boolean;
  /** Plantings alternate a Fairy Ring and a row, ring first. */
  rings: boolean;
  /** The Season starts once she has lost this many points... */
  lost: number;
  /** ...or at this round. */
  round: number;
}

export const SEASONS: Readonly<Record<Season, SeasonDef>> = {
  1: { name: 'Spring Planting', rowSize: 2, compost: false, rings: false, lost: 0, round: 0 },
  2: { name: 'Summer Growth', rowSize: 3, compost: true, rings: false, lost: 8, round: 16 },
  3: { name: 'Mushroom Season', rowSize: 2, compost: false, rings: true, lost: 16, round: 30 },
};

/** Numbers the balance run tunes. */
export const GROUNDSKEEPER_TUNING = {
  /** The first row is planted at the start of this round (the end of round 3). */
  firstPlantRound: 4,
  /** Rounds from one planting to the next (when the board is clear by then). */
  every: 5,
  /** Rounds a hedge stands. */
  hedgeRounds: 3,
  /** Rounds compost lasts after a Summer row wilts. */
  compostRounds: 2,
  /** Rounds a Fairy Ring is up. */
  ringRounds: 2,
  /** Viktor's tramples in one Season that start the next. */
  trample: 4,
};

/** Her lines for the strip and the chat (section 10). `viktor51` is the Madness 51+ line. */
export const PLANTING_LINES = {
  planted: { her: 'A little hedge, just here. For privacy.', viktor: 'Privacy from whom.', viktor51: 'Privacy from me. She wants privacy from me.' },
  grows: { her: "There. Isn't that nice.", viktor: 'It is in front of my bishop.' },
  trample: { her: 'Oh.', viktor: 'It was an accident.' },
  wilt: { her: 'Out you come. Good job.', viktor: 'Thank you.' },
  compost: { her: 'Back into the ground. Nothing wasted.', viktor: 'My knight is stuck in compost.' },
  ring: { her: "Don't step inside, dear. Or do. It's very safe.", viktor: 'Nothing in this greenhouse is safe.' },
  nowhere: { her: 'Hm. Full up.', viktor: 'Good.' },
} as const;

/** Season lines (section 10). */
export const SEASON_LINES: Readonly<Record<Season, readonly { speaker: string | null; text: string }[]>> = {
  1: [
    { speaker: 'Groundskeeper', text: "I'll just put a few things in while we play. You don't mind." },
    { speaker: 'Viktor', text: 'I mind.' },
    { speaker: 'Groundskeeper', text: "You'll like them when they're up." },
  ],
  2: [
    { speaker: null, text: 'The glass roof opens a crack. Warm air. Everything on the frame leans toward the light.' },
    { speaker: 'Groundskeeper', text: "Oh, it's coming on now. Look at that." },
    { speaker: 'Viktor', text: 'It is coming on to my side.' },
    { speaker: 'Groundskeeper', text: "Plants don't have sides, dear." },
  ],
  3: [
    { speaker: null, text: 'The lights go amber. Mushrooms push up through the frame. Something smells of autumn.' },
    { speaker: 'Groundskeeper', text: 'Everything goes over in the end, Viktor. And then the mushrooms come.' },
    { speaker: 'Viktor', text: 'I am not going over.' },
    { speaker: 'Groundskeeper', text: "No. You're very stubborn. That's a good root." },
  ],
};

/** Summer by trampling has its own lines. */
export const TRAMPLE_SUMMER_LINES: readonly { speaker: string | null; text: string }[] = [
  { speaker: 'Groundskeeper', text: '(looking at the flattened seedlings for a long moment) "Four."' },
  { speaker: 'Viktor', text: 'They were in my way.' },
  { speaker: 'Groundskeeper', text: 'They were in their bed. (puts on her gloves, slowly)' },
  { speaker: 'Basil', text: '(sits up in the flowerpot for the first time)' },
];
