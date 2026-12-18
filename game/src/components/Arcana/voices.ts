import type { Combo } from '../Roost/winterRules';

// Follow the names in the engravings and the eight witnesses form a closed circle.
export const patrons: readonly { name: string; title: string }[] = [
  { name: 'Wick', title: 'Pyrotechnician' },
  { name: 'Mrs Yew', title: 'Undertaker' },
  { name: 'Sil', title: 'Night knife' },
  { name: 'Bess', title: 'Organiser' },
  { name: 'Slate', title: 'Sentinel' },
  { name: 'Reed', title: 'Conductor' },
  { name: 'Morrow', title: 'Clocksmith' },
  { name: 'Tuppence', title: 'Collector' },
  { name: 'The Ninth', title: 'Masked dealer' },
];

export const voices: Record<Combo, string> = {
  detonator: 'Lit every pawn’s fuse off one birthday candle. First pawn to go took a feather off each of us. Mine grew back curly.',
  fireline: 'One bang and there was toast where each guard fell. Mrs Yew held hers over my birthday candle. Likes both sides done.',
  salvo: 'Pip tried blowing out my birthday candle with Wingbeat. Blew the helmets off every guard round the cake. Candle’s still lit.',

  requiem: 'I tied lilac thread to our first fallen bird. A little pawn came up the subway steps with the other end in her beak.',
  afterlife: 'Old Fen walked home from his own funeral with two hearts beating. I let out his waistcoat with lilac thread.',
  revenant: 'A knight came to carry our first casualty. Sil spotted the lilac thread on his ankle. I buried that knight in May.',

  backstab: 'In my pocket mirror the Duchess spotted a loose rivet on a guard’s back. One leap round the corner and she drove it clean through.',
  cutthroat: 'First guard down, my shield went up. In my pocket mirror I could see his mate rubbing the tip of his beak.',
  markshot: 'Bess held my mirror to catch the O in HOTEL. I put the first cut through a guard’s shield, dead centre in that ring of light.',

  convoy: 'Slate drew a loaf in yellow chalk. When we found a real one, a new pawn came running. He’d been pecking the drawing.',
  parade: 'Our smallest pawn took a guard head-on and a second pawn joined her. I drew a finish line in yellow chalk. They’re still arguing.',
  wings: 'First guard fell and two new pawns signed up. I gave them yellow chalk to put their names on the roll. They drew each other.',

  citadel: 'Issued the captain one green umbrella before first light. First blow turned it inside out. Captain in good order.',
  patrol: 'The Duchess advanced two squares and opened her green umbrella over us. Six birds under cover, seven if you count the one on her hat.',
  highwall: 'Our rook cut diagonally across the gate. Bought us one more move. I tucked Reed’s egg under the green umbrella.',

  cyclone: 'The bishop stepped due north and every guard within a wing went flying. His hymn was in C. My bent fork was in F.',
  tempest: 'The broom struck my bent fork on the upswing. A shield closed round Pip with a high, clear note I’ve chased for years.',
  nimbus: 'I held a bent fork up to the rain before dawn. Pip got a spare Wingbeat. Morrow spent all morning combing my feathers flat.',

  solstice: 'When the first guard fell, I wedged a cherry stone in the Exchange clock. Tuppence got one more round. Half the city missed lunch.',
  sprint: 'A pawn covered two squares, then two more in the same tick. Found a cherry stone under the minute hand. Left it.',
  pendulum: 'On the third stroke Pip had a Wingbeat to spare. I opened the clock to oil the works. My cherry stone had put out a root.',

  picnic: 'I brought the captain a heel of rye in a blue tin. He had one good wing left. By tea he was beating both against the lid.',
  raid: 'We doubled back for one loaf and had time to grab the other. Both fit in my blue tin if you sit on it.',
  hoarders: 'Wick took the first guard and out rolled a bun with a familiar nick. Mum used the lid of our blue tin to cut the dough.',
};
