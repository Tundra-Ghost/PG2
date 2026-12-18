import type { Fighter, Kind } from './types';

/** Profile carvings for the wood table. The board and inspection pane use
 * the same master outline, even on systems without a chess font. One unit
 * here is 1/100th of a square. Keep the corners free for hazard markers. */
type Carving = { shape: string; engraving: string; polish: string };
type Face = Kind | 'hidden';
const designs: Record<Face, Carving> = {
  pawn: {
    shape:
      'M24 85L26 76Q28 71 34 69Q42 58 41 48C21 39 29 15 50 15C71 15 79 39 59 48Q58 58 66 69Q72 71 74 76L76 85Z',
    engraving: 'M38 48Q50 51 62 48M32 71Q50 68 68 71',
    polish: 'M37 31Q39 23 49 23M46 55Q46 61 42 65',
  },
  rook: {
    shape: 'M18 85L20 76L28 69L32 42L23 36L21 15H33V26H44V15H56V26H67V15H79L77 36L68 42L72 69L80 76L82 85Z',
    engraving: 'M27 38H73M31 68H69M50 56V49',
    polish: 'M39 45L37 62M26 78H54',
  },
  knight: {
    shape:
      'M17 85L20 75L28 69C28 55 32 34 51 26L47 10Q64 12 70 23L76 20L74 33L88 50Q87 61 76 62L59 53Q54 62 68 71L78 76L80 85Z',
    engraving: 'M28 71H68M37 59Q37 45 49 36M59 52L54 49M67 37L69 39',
    polish: 'M33 48Q37 36 49 31M26 79H55',
  },
  bishop: {
    shape:
      'M18 85L23 75L36 69Q42 62 40 54C16 42 37 23 45 16Q44 8 50 8Q56 8 55 16C63 23 84 42 60 54Q58 62 64 69L77 75L82 85Z',
    engraving: 'M34 53Q50 55 66 53M35 70H65M49 41L62 25',
    polish: 'M38 38Q39 32 47 25M30 77H55',
  },
  queen: {
    shape:
      'M17 85L20 76L32 68L31 53L14 22L35 36L34 15L46 31L50 10L57 31L69 15L66 36L87 22L69 53L68 68L80 76L83 85Z',
    engraving: 'M31 52Q50 46 69 52M32 68Q50 64 68 68M50 56V59',
    polish: 'M36 44L30 39M27 78H51M39 55V61',
  },
  king: {
    shape:
      'M17 85L21 75L31 69L35 55C6 31 33 19 47 35V24H37V15H46V7H54V15H63V24H53V35C67 19 94 31 65 55L69 69L79 75L83 85Z',
    engraving: 'M33 54Q50 49 67 54M31 69Q50 65 69 69M50 36V47',
    polish: 'M34 44Q28 37 34 35M27 78H51M42 58V62',
  },
  hidden: {
    shape: 'M50 9C65 9 82 30 80 54L87 78Q50 93 13 78L20 54C18 30 35 9 50 9Z',
    engraving: 'M38 40C37 24 64 24 62 40Q62 46 54 50Q49 53 49 57M49 67V69',
    polish: 'M27 52Q28 34 39 24',
  },
};

const paths = new Map<Face, { shape: Path2D; engraving: Path2D; polish: Path2D }>();
function profile(face: Face) {
  let master = paths.get(face);
  if (!master) {
    const d = designs[face];
    master = { shape: new Path2D(d.shape), engraving: new Path2D(d.engraving), polish: new Path2D(d.polish) };
    paths.set(face, master);
  }
  return master;
}
type Player = Pick<Fighter, 'kind'> & Partial<Pick<Fighter, 'enemy' | 'hidden'>>;
export function carve(c: CanvasRenderingContext2D, unit: Player, contrast: boolean) {
  const { shape, engraving, polish } = profile(unit.hidden ? 'hidden' : unit.kind);
  const dark = !!unit.enemy;
  c.save();
  c.translate(-0.5, -0.5);
  c.scale(0.01, 0.01);
  c.lineJoin = c.lineCap = 'round';
  const edge = dark ? '#fff4d7' : '#241528';
  const cut = dark ? '#c3c4e6' : '#875022';
  if (!contrast) {
    c.save();
    c.translate(0, 3);
    c.strokeStyle = '#1a091c88';
    c.lineWidth = 12;
    c.stroke(shape);
    c.restore();
  }
  c.strokeStyle = contrast ? (dark ? 'white' : 'black') : edge;
  c.lineWidth = contrast ? 11 : 9;
  c.stroke(shape);
  if (contrast) c.fillStyle = dark ? 'black' : 'white';
  else {
    const stone = c.createLinearGradient(20, 30, 78, 57);
    const stops = dark
      ? ['#141228', '#4a4b6c', '#191931', '#070717', '#28213e']
      : ['#d39c62', '#fffef3', '#fff6d8', '#e9bc84', '#ffdf9b'];
    for (let i = 0; i < stops.length; i++) stone.addColorStop(i / 4, stops[i]);
    c.fillStyle = stone;
  }
  c.fill(shape);
  c.lineWidth = unit.hidden ? 7 : 4.2;
  c.strokeStyle = contrast ? (dark ? 'white' : 'black') : cut;
  c.stroke(engraving);
  if (!contrast) {
    c.strokeStyle = dark ? '#b9bee7aa' : '#fffef5e0';
    c.lineWidth = 3.4;
    c.stroke(polish);
  }
  c.restore();
}
