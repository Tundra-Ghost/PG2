/**
 * Park art made with PixelLab (prompts in docs/art/sprite-list.md). Each object is a
 * horizontal WebP sprite sheet of idle frames, played back and forth with CSS steps.
 * The ParkMenu chunk is lazy-loaded, so none of this downloads until the park opens.
 * The sprites are drawn inside the menu buttons; each button's sign text is its name.
 */
import type { CSSProperties } from 'react';
import benchHover from '../../assets/park/bench-hover.webp';
import benchIdle from '../../assets/park/bench-idle.webp';
import belltowerHover from '../../assets/park/belltower-hover.webp';
import belltowerIdle from '../../assets/park/belltower-idle.webp';
import breadStallHover from '../../assets/park/bread-stall-hover.webp';
import breadStallIdle from '../../assets/park/bread-stall-idle.webp';
import chessTableHover from '../../assets/park/chess-table-hover.webp';
import chessTableIdle from '../../assets/park/chess-table-idle.webp';
import clocktowerHover from '../../assets/park/clocktower-hover.webp';
import clocktowerIdle from '../../assets/park/clocktower-idle.webp';
import cloudsImg from '../../assets/park/clouds.webp';
import coopHover from '../../assets/park/coop-hover.webp';
import coopIdle from '../../assets/park/coop-idle.webp';
import lostFoundIdle from '../../assets/park/lost-found-idle.webp';
import noticeBoardIdle from '../../assets/park/notice-board-idle.webp';
import fountainImg from '../../assets/park/fountain.webp';
import lampPostImg from '../../assets/park/lamp-post.webp';
import parkVergeImg from '../../assets/park/park-verge.webp';
import parkFrontImg from '../../assets/park/park-front.webp';
import scrapbookStump from '../../assets/park/scrapbook-stump.webp';
import treeImg from '../../assets/park/tree.webp';
import parkBackImg from '../../assets/park/park-back.webp';
import parkBackWindowsImg from '../../assets/park/park-back-windows.webp';
import parkGroundImg from '../../assets/park/park-ground.webp';
import skylineImg from '../../assets/park/skyline.webp';
import skylineWindowsImg from '../../assets/park/skyline-windows.webp';
import styles from './ParkMenu.module.css';

export interface SheetSpec {
  src: string;
  /** Size of one frame in art pixels. */
  w: number;
  h: number;
  frames: number;
  /** One pass through the frames, in ms (the loop plays forward then back). */
  ms: number;
  /** One still frame shown on hover (desktop), e.g. Viktor looks up or the lamp brightens. */
  hover?: string;
}

/** Idle sheets for the eight menu objects (sprite-list.md section 2). */
export const SHEETS = {
  bench: { src: benchIdle, w: 96, h: 64, frames: 5, ms: 1600, hover: benchHover },
  belltower: { src: belltowerIdle, w: 48, h: 128, frames: 5, ms: 1400, hover: belltowerHover },
  chess: { src: chessTableIdle, w: 96, h: 96, frames: 3, ms: 700, hover: chessTableHover },
  clocktower: { src: clocktowerIdle, w: 64, h: 160, frames: 5, ms: 1500, hover: clocktowerHover },
  coop: { src: coopIdle, w: 80, h: 80, frames: 5, ms: 1800, hover: coopHover },
  notice: { src: noticeBoardIdle, w: 64, h: 80, frames: 3, ms: 1100 },
  stall: { src: breadStallIdle, w: 96, h: 96, frames: 4, ms: 1300, hover: breadStallHover },
  lost: { src: lostFoundIdle, w: 48, h: 48, frames: 5, ms: 1600 },
  stump: { src: scrapbookStump, w: 64, h: 64, frames: 1, ms: 1000 },
} satisfies Record<string, SheetSpec>;

export type SheetId = keyof typeof SHEETS;

/** One animated object. Its on-screen width is set on the parent (`--pw` times the scale in CSS). */
export function Sprite({ id }: { id: SheetId }) {
  const s: SheetSpec = SHEETS[id];
  const style = {
    aspectRatio: `${s.w} / ${s.h}`,
    '--sheet': `url(${s.src})`,
    '--frames': s.frames,
    ...(s.hover ? { '--hover': `url(${s.hover})` } : {}),
  } as unknown as CSSProperties;
  // The sheet sits on an inner strip that steps with a transform, so the browser can play it
  // without restyling the page every frame (background-position cannot be composited).
  const strip = (
    s.frames > 1
      ? { animationDuration: `${s.ms}ms`, animationTimingFunction: `steps(${s.frames}, jump-none)` }
      : // A single still frame needs no animation (and steps(1, jump-none) is invalid).
        { animationName: 'none' }
  ) as CSSProperties;
  return (
    <span className={styles.sprite} style={style} data-hover={s.hover ? '' : undefined}>
      {/* The clip sits on its own box, so the focus outline drawn on .sprite is never cut. */}
      <span className={styles.frameWindow}>
        <span className={styles.strip} style={strip} />
      </span>
    </span>
  );
}

export const LAYERS = {
  skyline: skylineImg,
  /** Night only: lit windows over the skyline and the near houses (game/scripts/park-windows.py). */
  skylineWindows: skylineWindowsImg,
  back: parkBackImg,
  backWindows: parkBackWindowsImg,
  ground: parkGroundImg,
  clouds: cloudsImg,
  front: parkFrontImg,
  verge: parkVergeImg,
};

/** Still scenery props (sprite-list.md section 6, second run). */
export const PROPS = {
  fountain: fountainImg,
  lamp: lampPostImg,
  tree: treeImg,
};
