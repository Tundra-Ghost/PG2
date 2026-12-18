import { memo, useId } from 'react';
import { strike, type Drawing } from './keepsakes/metal';
import { ticket, fare, signal, bell } from './keepsakes/station';
import { silver, ember, gilt } from './keepsakes/negatives';
import { east, west, windowGlass } from './keepsakes/light';
import { encore, nightline, extra } from './keepsakes/paper';
import { cabinet, aerial } from './keepsakes/machinery';
import s from './Keepsake.module.css';

const mural: Drawing = paint => (
  <g transform="rotate(-12 120 120)" stroke="#1c1521" strokeWidth="3">
    <rect x="55" y="49" width="130" height="158" rx="13" fill={paint('bronze')}/>
    <path d="M56 69H184V181H56Z" fill={paint('turquoise')}/>
    <path d="M60 102Q67 124 85 120C99 91 123 139 134 111L135 163Q109 184 84 148Z" fill={paint('brass')}/>
    <path d="M130 120Q117 79 146 86Q155 87 155 99L169 107 151 111Q159 158 125 161" fill={paint('brass')}/>
    <circle cx="143" cy="97" r="3" fill="#fff"/>
    <path d="M91 133Q100 149 122 124Q127 148 99 152Z" fill={paint('paper')}/>
    <ellipse cx="120" cy="51" rx="65" ry="20" fill={paint('chrome')}/>
    <ellipse cx="120" cy="52" rx="57" ry="13" fill={paint('turquoise')}/>
    <path d="M70 54Q74 108 80 93L84 66Q90 80 90 55" fill={paint('turquoise')} stroke="none"/>
    <path d="M51 93Q-6 163 62 196M187 87Q225 177 176 198" stroke={paint('brass')} strokeWidth="8" fill="none"/>
  </g>
);

const miniatures = {
  mural,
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
