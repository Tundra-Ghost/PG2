import { memo, useId } from 'react';
import { strike } from './keepsakes/metal';
import { ticket, fare, signal, bell } from './keepsakes/station';
import { silver, ember, gilt } from './keepsakes/negatives';
import { east, west, windowGlass } from './keepsakes/light';
import { encore, nightline, extra } from './keepsakes/paper';
import { cabinet, aerial } from './keepsakes/machinery';
import s from './Keepsake.module.css';

const miniatures = {
  ticket,
  silver,
  ember,
  gilt,
  signal,
  fare,
  east,
  west,
  encore,
  nightline,
  cabinet,
  extra,
  aerial,
  window: windowGlass,
  bell,
};
export type KeepsakeId = keyof typeof miniatures;
export const Keepsake = memo(function Keepsake({ item }: { item: KeepsakeId }) {
  const id = 'relic' + useId().replace(/[^\w-]/g, '') + '-';
  return (
    <svg
      className={s.relic}
      viewBox="-4 -4 248 248"
      focusable="false"
      aria-hidden="true"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {strike(miniatures[item], id)}
    </svg>
  );
});
