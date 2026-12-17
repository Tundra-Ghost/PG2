import { openings, interludes } from './winter/captains';
import { tables } from './winter/tables';
import { branches } from './winter/branches';
import { endings } from './winter/endings';
import type { Sequence } from './winter/direction';

export type { Shot, Sequence } from './winter/direction';

export const screenplay: Record<string, Sequence> = {
  ...openings,
  ...tables,
  ...branches,
  ...interludes,
  ...endings,
};
