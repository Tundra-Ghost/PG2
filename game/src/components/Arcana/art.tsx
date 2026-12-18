import { memo, useId } from 'react';
import { Etchings, plate } from './plate';
import { Border, City } from './city';
import { Breast, Profile } from './plumage';
import { powder } from './powder';
import { undertaker } from './undertaker';
import { knife } from './knife';
import { swarm } from './swarm';
import { fortress } from './fortress';
import { storm } from './storm';
import { clock } from './clock';
import { collector } from './collector';
import { dealer } from './dealer';
import './art.css';

// Each illustrator supplies three planes. Headwear follows the bill's tilt,
// while the skyline and engraved frame remain upright in either orientation.
const subjects = [
  { draw: powder, tilt: 8, mirror: false },
  { draw: undertaker, tilt: -7, mirror: true },
  { draw: knife, tilt: 11, mirror: false },
  { draw: swarm, tilt: 3, mirror: true },
  { draw: fortress, tilt: 2, mirror: true, visor: true },
  { draw: storm, tilt: 25, mirror: false },
  { draw: clock, tilt: 7, mirror: true },
  { draw: collector, tilt: -2, mirror: false },
  { draw: dealer, tilt: 2, mirror: true },
];

/** Full-bleed 320:440 illustration. Parent supplies the accessible name.
 * Set calm for thumbnails or when the player disables animation in game.
 */
export const ArcanaArt = memo(function ArcanaArt({ index, calm }: { index: number; calm: boolean }) {
  const id = useId().replace(/:/g, '');
  const i = Number.isInteger(index) && subjects[index] ? index : 0;
  const p = plate(i, 'ninth' + id + '-', calm);
  const { draw, tilt, mirror, visor } = subjects[i];
  const art = draw(p);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="100%"
      height="100%"
      viewBox="0 0 320 440"
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block' }}
      strokeLinejoin="round"
    >
      <Etchings p={p} />
      <City p={p} />
      <g transform={mirror ? 'translate(320) scale(-1 1)' : undefined}>
        {art.behind}
        <Breast p={p} />
        <g transform={'rotate(' + tilt + ' 130 147)'}>
          {!visor && <Profile p={p} />}
          {art.head}
        </g>
        {art.coat}
      </g>
      <Border p={p} />
    </svg>
  );
});
