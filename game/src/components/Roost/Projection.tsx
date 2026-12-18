import type { Cut, Prop } from './CinemaCues';
import type { Moment } from './winter/direction';
import { objects, tableaux } from './PlateIndex';
import props from '../../assets/roost/props0.webp';
import first from '../../assets/roost/plates0.webp';
import second from '../../assets/roost/plates1.webp';
import third from '../../assets/roost/plates2.webp';
import fourth from '../../assets/roost/plates3.webp';
import fifth from '../../assets/roost/plates4.webp';
import s from './Cinema.module.css';

const scenes = [first, second, third, fourth, fifth];

// A transparent render of the director's hold pose. Never render a second
// performer here. A silent insert can show just the object, with no cast.
export function Projection({ cut }: { cut: Cut }) {
  const { moment } = cut.shot;
  if (!moment && !cut.projection) return null;
  return (
    <span
      className={moment ? s.tableau : s.object}
      data-plate={moment ?? cut.projection}
      style={moment ? tableau(moment) : plate(cut.projection!)}
    />
  );
}

export function plate(prop: Prop) {
  return frame(props, 5, objects[prop]);
}
export function tableau(moment: Moment) {
  const id = tableaux[moment];
  return frame(scenes[Math.floor(id / 12)], 3, id);
}
function frame(url: string, columns: number, id: number) {
  const tile = id % (4 * columns);
  return {
    backgroundImage: 'url("' + url + '")',
    backgroundSize: columns * 100 + '% 400%',
    backgroundPosition:
      ((tile % columns) * 100) / (columns - 1) + '% ' + (Math.floor(tile / columns) * 100) / 3 + '%',
  };
}
