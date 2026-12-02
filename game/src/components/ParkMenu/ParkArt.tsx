/**
 * Park art made with PixelLab (prompts in docs/art/sprite-list.md). Each object is a
 * horizontal WebP sprite sheet of idle frames, played back and forth with CSS steps.
 * The ParkMenu chunk is lazy-loaded, so none of this downloads until the park opens.
 * All art is decorative; the labels carry the meaning.
 */
import type { CSSProperties } from 'react';
import benchIdle from '../../assets/park/bench-idle.webp';
import belltowerIdle from '../../assets/park/belltower-idle.webp';
import breadStallIdle from '../../assets/park/bread-stall-idle.webp';
import chessTableIdle from '../../assets/park/chess-table-idle.webp';
import clocktowerIdle from '../../assets/park/clocktower-idle.webp';
import cloudsImg from '../../assets/park/clouds.webp';
import coopIdle from '../../assets/park/coop-idle.webp';
import lostFoundIdle from '../../assets/park/lost-found-idle.webp';
import noticeBoardIdle from '../../assets/park/notice-board-idle.webp';
import parkBackImg from '../../assets/park/park-back.webp';
import parkGroundImg from '../../assets/park/park-ground.webp';
import skylineImg from '../../assets/park/skyline.webp';
import styles from './ParkMenu.module.css';

export interface SheetSpec {
  src: string;
  /** Size of one frame in art pixels. */
  w: number;
  h: number;
  frames: number;
  /** One pass through the frames, in ms (the loop plays forward then back). */
  ms: number;
}

/** Idle sheets for the eight menu objects (sprite-list.md section 2). */
export const SHEETS = {
  bench: { src: benchIdle, w: 96, h: 64, frames: 5, ms: 1600 },
  belltower: { src: belltowerIdle, w: 48, h: 128, frames: 5, ms: 1400 },
  chess: { src: chessTableIdle, w: 96, h: 96, frames: 3, ms: 700 },
  clocktower: { src: clocktowerIdle, w: 64, h: 160, frames: 5, ms: 1500 },
  coop: { src: coopIdle, w: 80, h: 80, frames: 5, ms: 1800 },
  notice: { src: noticeBoardIdle, w: 64, h: 80, frames: 3, ms: 1100 },
  stall: { src: breadStallIdle, w: 96, h: 96, frames: 4, ms: 1300 },
  lost: { src: lostFoundIdle, w: 48, h: 48, frames: 5, ms: 1600 },
} satisfies Record<string, SheetSpec>;

export type SheetId = keyof typeof SHEETS;

/** One animated object. Its on-screen width is set on the parent (`--pw` times the scale in CSS). */
export function Sprite({ id }: { id: SheetId }) {
  const s: SheetSpec = SHEETS[id];
  const style = {
    aspectRatio: `${s.w} / ${s.h}`,
    backgroundImage: `url(${s.src})`,
    backgroundSize: `${s.frames * 100}% 100%`,
    animationDuration: `${s.ms}ms`,
    animationTimingFunction: `steps(${s.frames}, jump-none)`,
  } as CSSProperties;
  return <span className={styles.sprite} style={style} />;
}

export const LAYERS = {
  skyline: skylineImg,
  back: parkBackImg,
  ground: parkGroundImg,
  clouds: cloudsImg,
};
