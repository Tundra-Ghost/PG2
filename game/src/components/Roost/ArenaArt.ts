import type { CSSProperties } from 'react';
import oldCity from '../../assets/roost/districts.webp';
import winter from '../../assets/roost/winter.webp';

/** Shared atlas coordinates for the combat view, route map and cinematics. */
export function districtTexture(d: number) {
  const newer = d >= 6 && d < 10;
  const i = newer ? d - 6 : d >= 0 && d < 6 ? d : 0;
  return { url: newer ? winter : oldCity, cols: 2, rows: newer ? 2 : 3, column: i % 2, row: Math.floor(i / 2) };
}
export function districtStyle(d: number): CSSProperties {
  const { url, cols, rows, column, row } = districtTexture(d);
  return {
    '--scene': 'url("' + url + '")',
    '--col': (100 * column) / (cols - 1) + '%',
    '--row': (100 * row) / (rows - 1) + '%',
    '--district-size': cols * 100 + '% ' + rows * 100 + '%',
    // Both environment sheets are 1536 × 1024. Centre one cell under
    // the viewport with a little overscan so the next district stays out.
    '--district-ratio': (1.5 * rows) / cols,
    '--district-rows': rows,
    '--district-x': (cols - 1) / 2 - column,
    '--district-y': (rows - 1) / 2 - row,
  } as CSSProperties;
}
