import type { CSSProperties } from 'react';
import arcana from '../../assets/menu/arcana.webp';
import powers from '../../assets/menu/powers.webp';
import wonders from '../../assets/menu/wonders.webp';
import curses from '../../assets/menu/curses.webp';
import spells from '../../assets/menu/spells.webp';
import veil from '../../assets/menu/veil.webp';
import armies from '../../assets/menu/armies.webp';

const families = { B: curses, C: spells, D: veil, E: armies };

// Each sheet holds 16 paintings in reading order. Keep a small bleed at
// the edges so adjacent paintings never show through when cards resize.
function tile(sheet: string, slot: number): CSSProperties {
  return {
    backgroundImage: 'url(' + sheet + ')',
    backgroundSize: '405% 405%',
    backgroundPosition: ((slot % 4) * 100) / 3 + '% ' + (Math.floor(slot / 4) * 100) / 3 + '%',
  };
}

export function illustration(id: string): CSSProperties {
  const match = /^MOD-([A-E])(\d{3})$/.exec(id);
  if (!match) return tile(arcana, 14);
  const [, family, digits] = match;
  const n = Number(digits);
  if (family === 'A') return n <= 12 ? tile(arcana, n - 1) : tile(wonders, n - 13);
  if (n <= 4) return tile(powers, 'BCDE'.indexOf(family) * 4 + n - 1);
  if (n <= 20) return tile(families[family as keyof typeof families], n - 5);
  if (n === 21 && (family === 'B' || family === 'E')) return tile(wonders, family === 'B' ? 8 : 9);
  return tile(arcana, 14);
}
