// Copy for the local column printed after each verdict. Rows follow the
// captains in lore.ts, columns follow the five destinies in winter.ts.
const reports = [
  [
    'Pip and Lark delivered the first spring loaf together. A suspiciously neat bite was missing from the heel.',
    'Pip gave the twelve couriers permanent jobs. Lark returned her badge with a petition to open the doors.',
    'Pip volunteers eleven minutes a day. Lark gives twelve and insists she has no idea what a competition is.',
    'Pip flew point on the long road south. Lark took the breakfast shift and sent word that the coffee was awful.',
    'The night run landed on time. Pip kept all twelve signatures and framed the slip over the kitchen sink.',
  ],
  [
    'The Duchess melted the old crown into teaspoons. The smallest café in the park now has the city’s best silver.',
    'The Duchess has banned almonds from council meetings. Her first emergency decree runs to nine pages.',
    'The Duchess read the new treaty aloud at every table. She stopped for questions after every sentence.',
    'The Duchess travelled south in the last carriage, writing a constitution on the backs of the tickets.',
    'The Duchess found her first draft under a chair. She crossed out “in perpetuity” and went home for tea.',
  ],
  [
    'Mortimer and Dot reopened the platform dance hall. Thursday admission costs one slice of bread with the crust on.',
    'Mortimer reserved four places at the royal table. Dot turned hers down. She has plans on Thursdays.',
    'Dot reclaimed her minutes and spent them teaching Mortimer the quickstep. The floorboards have lodged a protest.',
    'Mortimer carried four plates south, unpacked them beside the railway and stayed until the last dancer left.',
    'A warmer shelter kept the platform flock alive. Mortimer still brings Dot a loaf every Thursday.',
  ],
  [
    'The Rat King lost the housing election to a traffic cone. He took a job in the kitchens and gets Sundays off.',
    'The Rat King moved the throne into the station. The old palace is now a fourteen-family housing cooperative.',
    'The Rat King gave his key to the nursery. The smallest tenant wears it on a string and sleeps very soundly.',
    'The Rat King drove the last train south. Every seat was warm, including the one reserved for the traffic cone.',
    'The Rat King never lent his deputy the seal. The cake arrived anyway, with enough icing for fourteen families.',
  ],
  [
    'Bishop Beak installed an oven in the west porch. The noon service now regularly attracts a queue.',
    'Bishop Beak cut the coronation sermon to three words. “Watch me closely.” The recording plays every morning.',
    'Bishop Beak taught the choir the third note. The youngest singers insist on wearing paper hats.',
    'Bishop Beak led the flight south by singing low enough for the birds on the train to hear.',
    'Bishop Beak spent the coronation morning carrying blankets. The crown stayed in its box.',
  ],
  [
    'The Magpie donated the locket to the city and stole it back on visiting day. The clerk winked.',
    'The Magpie put Rose Bell’s name on every coin. The coin with the tiny spelling mistake is already priceless.',
    'The Magpie recorded every vote in the locket. She saved the first three seconds for her mother’s laugh.',
    'The Magpie brought one valuable south. On quiet nights the whole flock gathers to hear Rose Bell sing.',
    'Rose Bell took her daughter to the zoo on Wednesday. They came home with three spoons and an excellent alibi.',
  ],
  [
    'The Architect installed window boxes on the ring road. The first pea harvest held up traffic for an hour.',
    'The Architect built a royal storehouse with a thousand locks. The nursery has already found the bypass.',
    'The Architect placed a stop switch beside every crib. Testing coincided with the royal bath, as usual.',
    'The Architect took the engine apart for scrap. Its copper warmed the southbound train all night.',
    'The Architect filed new plans for a district furnace. Under “fuel” somebody had written “absolutely no birds”.',
  ],
  [
    'The Lunatic painted a duck on the first sack of flour. By spring the park had a thriving mural society.',
    'The Lunatic had every clock removed from the palace. One still ticks inside the wall behind the bed.',
    'The Lunatic keeps the names of the volunteers in a book of geese. Every single one is drawn from life.',
    'The Lunatic watched the sun set from a different town each evening and never crossed a day off the map again.',
    'The Lunatic slept through Wednesday. Pip came round on Thursday with coffee and a book full of blank pages.',
  ],
] as const;

export function captainAftermath(hero: number, verdict: number): string {
  return reports[hero]?.[verdict] ?? '';
}
