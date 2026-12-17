import type { Meta, Run } from './campaign';

// The order follows the eight possible main districts, not chapter number.
// The Aviary and Belfry are detours with their own rewards.
export const projects = [
  {
    title: 'The bench kitchen',
    request: 'A soup pot sits cold under the park bench. Buy grain for the night shift.',
    witness: 'Nell, park cook',
    letter: 'We turned the NO FEEDING sign over. On the back, in gold, it says SECOND HELPINGS.',
  },
  {
    title: 'Platform zero',
    request: 'The last train is packed. Put a warm supper on the empty platform.',
    witness: 'Mossy, ticket clerk',
    letter: 'A rat held our place in the line. Tomorrow the pigeons are taking the early shift.',
  },
  {
    title: 'The penny scales',
    request: 'The Exchange has a spare trading floor. Stock a public grain counter.',
    witness: 'Kit, night auditor',
    letter: 'The little ones took turns weighing each other. For a whole hour nobody had a price.',
  },
  {
    title: 'The open window',
    request: 'The alley fledglings hide when the signs go dark. Leave a lit bakery window.',
    witness: 'Lux, sign painter',
    letter: 'We put a little red arrow above the window. Three rooftops over, somebody painted another.',
  },
  {
    title: 'The sixth bell',
    request: 'The bellringers missed their ration again. Send bread up the tower stairs.',
    witness: 'Alba, bellringer',
    letter: 'I taught the youngest one a new peal. Six quick notes. It means the stairs are clear.',
  },
  {
    title: 'A table for two',
    request: 'Two old sentries still guard the empty hatch. Invite them down for supper.',
    witness: 'Corvin, former sentry',
    letter: 'I kept my helmet on until dessert. By then the little ones had made a nest in it.',
  },
  {
    title: 'The seed library',
    request: 'The Glasshouse has one packet of rye left. Feed the gardeners so they can sow it.',
    witness: 'Fern, keeper of seeds',
    letter: 'A green thread came up today. A whole crowd stood around it, very politely, in silence.',
  },
  {
    title: 'The floating pantry',
    request: 'The river islands are cut off by ice. Fill the ferry’s last empty hold.',
    witness: 'Pike, deckhand',
    letter: 'We left the first sack on the pier. On the way back we found it full of thank-you notes.',
  },
] as const;

export function projectOffer(r: Run) {
  const w = r.winter;
  if (
    r.mode !== 'campaign' ||
    !w?.lights ||
    w.detour ||
    r.phase !== 'loot' ||
    r.step !== 12 ||
    r.battle?.phase !== 'won' ||
    r.battle.spec.goal !== 'boss'
  )
    return;
  const id = w.route[r.chapter];
  if (!projects[id] || r.battle.spec.district !== id) return;
  const cost = 40 + 20 * r.chapter;
  return { ...projects[id], id, cost, paid: w.lights.includes(id), after: r.crumbs - cost, final: id === 5 };
}

export function lightDistrict(r: Run, meta: Meta): [Run, Meta] {
  const source = projectOffer(r);
  if (!source || source.after < 0 || source.paid || !r.winter?.lights) return [r, meta];
  return [
    {
      ...r,
      crumbs: source.after,
      winter: { ...r.winter, lights: [...r.winter.lights, source.id] },
    },
    {
      ...meta,
      letters: Array.from(new Set([...(meta.letters ?? []), source.id])),
    },
  ];
}

const editions = [
  'By morning the kitchens had joined the public tables. Nobody asked for a receipt.',
  'In the hours before the new seal went on, the kitchens made one last delivery beyond the gates.',
  'Each bird who signed the pact had eaten at a table kept open by the flock.',
  'Fleeing birds steered by the last warm windows. The kitchen crews went south with them.',
  'A letter dated next winter was found beneath the clock. The ink smells of toast.',
];

export function reliefNews(r: Run) {
  const saved = r.winter?.lights;
  if (!saved?.length || r.verdict === undefined) return;
  const last = projects[saved[saved.length - 1]];
  if (!last) return;
  return {
    headline: saved.length === 6 ? 'A light in every district' : last.title,
    story: editions[r.verdict],
    witness: last.witness,
    letter: last.letter,
  };
}
