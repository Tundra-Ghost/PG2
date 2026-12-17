import type { CSSProperties } from 'react';
import { cursed, relics } from './lore';
import type { Relic } from './types';
import { sigils, type Sigil } from './sigils';
import { SigilIcon } from './SigilBadge';
import w from './Winter.module.css';
import s from './Roost.module.css';

const atlas: Record<string, number> = {
  ...Object.fromEntries(
    Object.keys(relics)
      .slice(0, 15)
      .map((id, i) => [id, i]),
  ),
  heal: 9,
  blast: 6,
  time: 8,
  train: 10,
  life: 15,
  rest: 1,
  supply: 15,
  keep: 3,
  share: 0,
  trade: 11,
  retire: 3,
  cash: 3,
  queen: 12,
  knight: 4,
  bishop: 13,
  rook: 9,
  pawn: 1,
  ally: 5,
};
export function Treasure({ id }: { id: string }) {
  // The original illustrated atlas has 16 cells. Winter relics use the
  // same engraved seal and hue as their in-battle ability effects.
  if (!(id in atlas) && id in relics && id in sigils) {
    const key = id as Sigil;
    return (
      <span
        className={`${s.treasure} ${w.sigil}`}
        aria-hidden="true"
        data-curse={cursed.includes(id as Relic) || undefined}
        style={{ '--glow': sigils[key].color } as CSSProperties}
      >
        <SigilIcon id={key} />
      </span>
    );
  }
  const tile = atlas[id] ?? 7;
  return (
    <span
      className={s.treasure}
      aria-hidden="true"
      style={{ backgroundPosition: ((tile % 4) * 100) / 3 + '% ' + (Math.floor(tile / 4) * 100) / 3 + '%' }}
    />
  );
}
