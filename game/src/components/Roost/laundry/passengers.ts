import { ADMIRAL, MOSS } from '../winter/direction';

export type Shot = {
  actor: 'ada' | typeof MOSS | typeof ADMIRAL;
  line: string;
  focus: 'ticket' | 'gate' | 'water' | 'ledger' | 'dawn' | 'roof';
};
type Focus = Shot['focus'];
const ada = (line: string, focus: Focus = 'ticket'): Shot => ({ actor: 'ada', line, focus });
const moss = (line: string, focus: Focus = 'gate'): Shot => ({ actor: MOSS, line, focus });
const gull = (line: string, focus: Focus = 'water'): Shot => ({ actor: ADMIRAL, line, focus });

export const titles = [
  'The other side of a capture',
  'The names in the hem',
  'One fare short',
  'The evidence',
  'The morning edition',
  'A blank page',
];

export const story: Shot[][] = [
  [
    ada('Ada Vale. Rook, night shift. I think you still have my coat.'),
    moss('I find rooms for pieces from unfinished games. Then the drain started knocking.'),
    ada(
      'Those are the ones you beat. Every capture upstairs sends a bird down here in a black paper coat.',
      'water',
    ),
    moss(
      'Steam lifts the ink. Take them on a steaming square and they can fly again. Can you reach the little one?',
      'water',
    ),
  ],
  [
    ada('That’s my stitch. Two gold threads for a family. One for somebody living alone.', 'ledger'),
    moss('A family of six in the clock tower. You put them down as one rook.', 'roof'),
    ada('They had no papers. The Crown paid rations to a rook. I thought I was terribly clever.', 'ledger'),
    moss('Then every time a rook fell, somebody came to turn the key.', 'gate'),
  ],
  [
    gull('Last boat. Fare is one name per passenger. I’ll take a good false one in a pinch.'),
    ada('I put my own name on the back of the register. Along with the order to empty the rooms.', 'ledger'),
    gull('You’ve got the Black Crown’s signature? I could fill every courthouse in town.', 'gate'),
    ada('Hold it to the light. You can see the addresses through the page.', 'roof'),
  ],
  [
    moss('All aboard. The little one wants to know if the kitchens still do toast.', 'water'),
    ada(
      'The same ink holds the warrant and every address I hid. Wash one side and the other goes too.',
      'ledger',
    ),
    gull('I can take the register to the Gazette. Or we can let the river have it.', 'water'),
  ],
  [
    gull(
      'First edition sold out before we tied up. Second edition wrapped the fish. Public opinion’s a delicate thing.',
      'dawn',
    ),
    moss('The court opened every door. Three families asked me to help them move again tonight.', 'roof'),
    ada('They printed my name under the signature. I asked for a correction. They’d spelt it wrong.', 'dawn'),
  ],
  [
    moss('The inspectors came at eight. I gave them thirty-six pages of beautiful, clean paper.', 'dawn'),
    gull('They let the Crown’s clerk walk. Nothing in writing, they said.', 'roof'),
    ada('I still remember every address. I’m going door to door with the toast.', 'dawn'),
  ],
];
export const speaker = (s: Shot) =>
  s.actor === 'ada' ? 'Ada Vale' : s.actor === MOSS ? 'Keeper Moss' : 'Admiral Gull';
export const endings = ['Send it to the Gazette', 'Wash the register'];
