import { projects } from '../Roost/winterLights';

export const districtOrder = [0, 1, 6, 2, 3, 7, 4, 5];
export const reels = [8, ...districtOrder, 9];
export const title = (id: number) =>
  id === 8 ? 'Borrowed time' : id === 9 ? 'One seat left' : projects[id].title;
export const witness = (id: number) =>
  id === 8 ? 'Rue, cinema usher' : id === 9 ? 'The Black Crown' : projects[id].witness;

// Each line accompanies a specific change of pose. Read in any route order.
// If someone finds the knot at the end of a witness plate they can also
// read Rue's private lab notes on the strip of thread.
export const film = [
  [
    'First night, I put the soup on and waited. Nobody came.',
    'Then a voice from under the bench. “Miss, we’ve read the sign.”',
    'So I turned it round. I left the letters big enough to read from underneath.',
    'Nell kept two bowls by the stove. One for me. One for whoever was following me.',
  ],
  [
    'Last train. One passenger. He had a tail as long as his ticket.',
    'I said, “Keep my place in line.” He said, “Keep mine out of the snow.”',
    'We broke the roll exactly in half. Funny. I never thought to ask his name.',
    'When the patrol came through, a wet umbrella hid ten tins of glass.',
  ],
  [
    'On Monday the Crown asked me the going rate for a hungry bird.',
    'I told the smallest one to hop up here. She asked if I was going to sell her.',
    'We put wings on the penny. My books have been a penny out ever since.',
    'The number scratched off the scales was mine. I was the smallest.',
  ],
  [
    'The flour on the sill was still warm when the watch tore down my sign.',
    'An arrow is very quick to paint. You can do it on your way out.',
    'See the one three roofs over? I can’t take credit for that.',
    'Follow the arrows round the block and you end up at the back of the palace.',
  ],
  [
    'The watch knew all our calls. Fire. Flood. Bread at the south door.',
    'So I let the youngest one make up a peal of his own.',
    'Six quick notes. The stairs are clear. He won’t tell them what the seventh means.',
    'The seventh means “Father’s home.” I used to wait up for it.',
  ],
  [
    'I took my helmet off at supper. A sentry can lose his post for that.',
    'A voice behind me said, “Corvin, turn it over.” I knew the voice.',
    'By dessert I had three new orders. Warmth, quiet and a little more bread.',
    'The sentry never said who gave the order. I knew the voice too.',
  ],
  [
    'One seed left. A week ago I’d have eaten it without a word.',
    'Today we stood around this pot so quietly I heard somebody swallow.',
    'That green curl is next year’s bread. No one’s asked me what it costs.',
    'I cut the first green shoot into a lens. For a week everything looked like spring.',
  ],
  [
    'Outward cargo, grain. Return cargo, empty sacks. That was the arrangement.',
    'This one rustled. I thought we’d taken on a stowaway.',
    'Every bird on the pier wrote back. Even the ones who could only fold.',
    'A note in the smallest hand. “Tell him the door still opens from this side.”',
  ],
  [
    'The night they closed our cinema, I found a chess clock in the gutter.',
    'I took out both flags. I put a lamp where the last few seconds used to be.',
    'Send supper to a district. The letters come back with painted glass inside. I’ll show you.',
    'My scarf used to be six feet long. I tied a bit round every tin I smuggled out.',
  ],
  [
    'I took one crumb from every bird. I never once had to ask for a seat.',
    'Tonight the usher asked me to take my crown off. She has her mother’s eyes.',
    'I left it on the chair. Rue, if I come back tomorrow, where shall I sit?',
    'I’d practiced the answer for years. In the end I just pushed the bread across the table.',
  ],
] as const;

export const replies = [
  [
    'Take my chair',
    'He sat in my chair till dawn. In the morning he carried every chair back out to the pavement.',
  ],
  [
    'Start in the kitchen',
    'He spent the night washing bowls. Nell sent the first one back. He’d missed a bit.',
  ],
  [
    'Sit with me, Dad',
    'He used to cut the heel off my bread. Tonight he gave me the whole slice and waited for me to break it.',
  ],
] as const;

// Descriptions follow the current pose. Keep the surprise of the third frame
// even for a listener who explores the picture before advancing the line.
export const pictures = [
  [
    'Nell guards a pot below a barred bowl sign.',
    'Steam rises as Nell turns the sign.',
    'Two gold bowls shine over the kitchen.',
  ],
  [
    'A rat waits in the snow by the tracks.',
    'Mossy holds out an umbrella.',
    'They share a roll under the umbrella.',
  ],
  ['A coin tips the balance.', 'A fledgling hops on the scales.', 'The coin sprouts wings and escapes.'],
  ['The bakery window glows.', 'Lux paints a red arrow.', 'A rooftop answers with an arrow of its own.'],
  [
    'Alba reaches for a bell rope.',
    'The bell swings above the stairs.',
    'Six gold notes light up the steps.',
  ],
  ['Corvin wears a sentry’s helmet.', 'The helmet lands upside down.', 'Two chicks nest inside the helmet.'],
  ['Fern tends a single seed.', 'A shoot pushes through the soil.', 'A head of rye curls toward the light.'],
  ['Pike finds a sack on the pier.', 'The sack opens.', 'Folded paper birds fly out over the river.'],
  [
    'Rue, in a red scarf, bends over a broken chess clock.',
    'Rue winds the clock.',
    'Stars shine through the clock faces.',
  ],
  [
    'The Black Crown stands alone by an empty chair.',
    'He bows his head and lifts off the crown.',
    'He leaves his crown on the chair. Scarlet threads link them.',
  ],
];
export const exits = [
  'Rue passes the chair to the bareheaded king. He carries it down the street.',
  'The king washes bowls and lifts one into the moonlight.',
  'Rue and the king split a loaf and look up at each other.',
];
