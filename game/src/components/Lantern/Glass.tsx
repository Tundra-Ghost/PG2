import type { Beat, Frame } from './GlassTools';
import { Soup, Umbrella, Scales } from './Market';
import { Bakery, Peal, Nest } from './Signal';
import { Rye, Letters } from './Harvest';
import { Clock, LastGuest } from './Park';
import { Witness } from './Witness';
import { Scenery } from './Scenery';
import './Glass.css';

type GlassProps = {
  id: number;
  layer: 0 | 1 | 2;
  beat: Beat;
  still: boolean;
  playing: boolean;
};

type Angles = [number, number, number];
type Slide = [
  prop: (frame: Frame) => JSX.Element,
  x: number,
  ground: number,
  scale: number,
  mirror: boolean,
  head: Angles,
  body: Angles,
  wing: Angles,
];

// Registration marks for the three plates, in winterLights project order.
// Angles are in degrees, one for each hold. The helmet and crown live on
// the prop plate even while worn, so they can leave without a crossfade.
const slides: Slide[] = [
  [Soup, 216, 428, 1.08, false, [-9, 5, 19], [0, 9, -5], [0, 27, 8]],
  [Umbrella, 205, 425, 1.12, false, [17, -27, 11], [-4, 3, 1], [3, 18, 0]],
  [Scales, 427, 417, 1, true, [21, 19, -18], [-3, 0, -6], [0, 20, 11]],
  [Bakery, 219, 426, 1.03, false, [6, -15, -34], [-3, 3, -4], [0, 34, 13]],
  [Peal, 211, 412, 1.16, false, [-23, 14, -30], [-4, 5, -8], [6, 34, 4]],
  [Nest, 390, 424, 1.11, true, [-9, 14, 25], [-5, 0, 6], [0, 25, 6]],
  [Rye, 224, 422, 1.12, false, [21, 7, -22], [5, 0, -6], [1, 12, 19]],
  [Letters, 391, 420, 1.1, true, [18, 3, -36], [0, 8, -7], [0, 28, 22]],
  [Clock, 213, 425, 1.17, false, [18, 32, -27], [-4, 7, -8], [0, 24, 12]],
  [LastGuest, 216, 424, 1.16, false, [0, 37, 13], [-5, 7, -2], [0, 18, 1]],
];

export function Glass({ id, layer, beat, still, playing }: GlassProps) {
  const [Prop, x, y, size, turn, head, body, wing] = slides[id];
  return (
    <g className={playing && !still ? 'vit-live' : undefined} strokeLinecap="round" strokeLinejoin="round">
      {layer === 0 && <Scenery id={id} beat={beat} y={y} />}
      {layer === 1 && (
        <Witness
          id={id}
          beat={beat}
          x={x}
          y={y}
          size={size}
          turn={turn}
          nod={head[beat]}
          lean={body[beat]}
          wing={wing[beat]}
          tail={[0, 4, 9][beat]}
        />
      )}
      {layer === 2 && <Prop beat={beat} />}
    </g>
  );
}
