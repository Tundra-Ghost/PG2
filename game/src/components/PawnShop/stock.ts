// The number engraved on each antique doubles as its mass on the final machine.
// Keep the cabinet independent from game currencies, profile and unlock data.
export const stock = {
  mirror: {
    name: 'The understudy',
    action: 'Turn the mirror',
    ticket: 'One pocket mirror. One bird. Two feeds a day.',
    reveal: '“The other pigeon” has been collecting a second salary since the park opened.',
    clue: 'Look for the oval that knows your title.',
    place: 'Your profile · Overview',
    weight: 3,
    tint: '#8ff4ed',
  },
  sand: {
    name: 'Borrowed minute',
    action: 'Invert the glass',
    ticket: 'Sixty seconds, lightly used. Previous owner always played blitz.',
    reveal: 'The sand falls up. We have credited the minute to yesterday.',
    clue: 'Try the place where yesterday’s wins still count.',
    place: 'More · Statistics · Stats',
    weight: 1,
    tint: '#eda8ff',
  },
  thread: {
    name: 'The emperor’s coat',
    action: 'Pull the loose thread',
    ticket: 'Invisible silk. Fitted to a very important chest.',
    reveal: 'A single feather. The tailor swears the rest is still in the fitting room.',
    clue: 'The tailor signed the small print below your outfits.',
    place: 'Skins · Below the outfit editor',
    weight: 2,
    tint: '#9adeff',
  },
  cup: {
    name: 'The consolation cup',
    action: 'Ring the cup',
    ticket: 'Awarded for the finest loss in the city. Handle with care.',
    reveal: 'The runner-up lives inside. Rent is cheaper on the second floor.',
    clue: 'Even losers get a little gold near the trophy count.',
    place: 'More · Achievements',
    weight: 5,
    tint: '#ffce77',
  },
  post: {
    name: 'Return to sender',
    action: 'Break the seal',
    ticket: 'Unopened letter to the keeper of the old receipts.',
    reveal: '“We regret to inform you that your application to become a homing pigeon has come back.”',
    clue: 'Some books keep feathers and stamps instead of words.',
    place: 'More · Scrapbook',
    weight: 7,
    tint: '#ff9688',
  },
  die: {
    name: 'An honest die',
    action: 'Roll for the price',
    ticket: 'Six sides. Seven witnesses. The dealer insists it’s fair.',
    reveal: 'Seven on a single die. The dealer would like a word with the witnesses.',
    clue: 'The dealer left something near the vault’s card count.',
    place: 'Cards · Above the cards',
    weight: 9,
    tint: '#c4ec8c',
  },
} as const;
export type Curio = keyof typeof stock;
export const lots = Object.keys(stock) as Curio[];

export function nextMissing(from: Curio, found: ReadonlySet<Curio>) {
  const start = lots.indexOf(from);
  for (let n = 1; n <= lots.length; n++) {
    const key = lots[(start + n) % lots.length];
    if (!found.has(key)) return key;
  }
}
