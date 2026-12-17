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
export function illustration(id: string): CSSProperties {
  const [sheet, slot] = painting(id);
  return {
    backgroundImage: 'url(' + sheet + ')',
    backgroundSize: '405% 405%',
    backgroundPosition: ((slot % 4) * 100) / 3 + '% ' + (Math.floor(slot / 4) * 100) / 3 + '%',
  };
}

export function painting(id: string): [string, number] {
  const match = /^MOD-([A-E])(\d{3})$/.exec(id);
  if (!match) return [arcana, 14];
  const [, family, digits] = match;
  const n = Number(digits);
  if (family === 'A') return n <= 12 ? [arcana, n - 1] : [wonders, n - 13];
  if (n <= 4) return [powers, 'BCDE'.indexOf(family) * 4 + n - 1];
  if (n <= 20) return [families[family as keyof typeof families], n - 5];
  if (n === 21 && (family === 'B' || family === 'E')) return [wonders, family === 'B' ? 8 : 9];
  return [arcana, 14];
}
