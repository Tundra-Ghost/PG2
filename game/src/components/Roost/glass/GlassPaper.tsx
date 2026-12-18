import { memo, useId } from 'react';
import {
  band,
  crest,
  cream,
  flight,
  gold,
  oculus,
  pane,
  pinions,
  polar,
  radialFrame,
  singer,
  star,
  type Cut,
} from './GlassCuts';
import type { Arrangement } from './GlassScore';

function lines(cuts: Cut[]) {
  return cuts.map(({ d, fill, edge, width, turn, opacity }, i) => (
    <path
      key={i}
      d={d}
      fill={fill}
      stroke={edge}
      strokeWidth={width}
      opacity={opacity}
      transform={turn ? 'rotate(' + turn + ')' : undefined}
    />
  ));
}
const Frame = memo(() => lines(radialFrame()));
const Rim = memo(() => lines(band()));
const Disc = memo(({ sun }: { sun: boolean }) => lines(oculus(sun)));
const Bird = memo(() => lines(singer()));
const Wing = memo(() => lines(pinions()));
const Panel = memo(({ i, restored }: { i: number; restored: boolean }) => lines(pane(i, restored)));
const Emblem = memo(({ i, restored }: { i: number; restored: boolean }) => lines(crest(i, restored)));

/** The lead cartoon is also the playable first frame, including when WebGL
 * is unavailable or a device asks for reduced motion mid-performance. */
export function GlassPaper({ frame }: { frame: Arrangement }) {
  const id = 'glass' + useId().replace(/:/g, '');
  const { petals, dawn, orbit, fan, lift } = frame;
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="-400 -400 800 800"
      aria-hidden
      focusable="false"
      strokeLinejoin="round"
    >
      <defs>
        <radialGradient id={id}>
          <stop stopColor="#fffbc1" />
          <stop offset=".45" stopColor="#ffd161" stopOpacity=".64" />
          <stop offset="1" stopColor="#ff9926" stopOpacity="0" />
        </radialGradient>
      </defs>
      <Frame />
      <g transform={'rotate(' + orbit * -60 + ')'}>
        <Rim />
      </g>
      {petals.map(({ i, x, y, active, restored }) => (
        <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
          <g transform={'rotate(' + (60 * i + (i % 2 ? -1 : 1) * lift * 6) + ')'}>
            <Panel i={i} restored={restored} />
          </g>
          {active && (
            <>
              <circle r="124" fill={'url(#' + id + ')'} />
              <circle r="75" fill="none" stroke={cream} strokeWidth="7" />
              <circle r="82" fill="none" stroke={gold} strokeWidth="2" />
              <path d={star} transform="translate(-52 -55) scale(1.4)" fill="white" />
              <path d={star} transform="translate(50 55)" fill="white" />
            </>
          )}
          <Emblem i={i} restored={restored} />
        </g>
      ))}
      <Disc sun={false} />
      {dawn > 0 && (
        <g opacity={dawn}>
          <Disc sun />
        </g>
      )}
      {fan > 0 &&
        [-1, 1].map((sign) => (
          <g
            key={sign}
            opacity={Math.min(1, fan * 3)}
            transform={
              'translate(' +
              sign * 14 +
              ' 9) scale(' +
              sign +
              ' 1) rotate(' +
              (26 - fan * 65) +
              ') scale(' +
              (0.26 + 0.74 * fan) +
              ')'
            }
          >
            <Wing />
          </g>
        ))}
      <g transform={'translate(0 ' + -12 * fan + ')'}>
        <Bird />
      </g>
      {lift > 0 &&
        Array.from({ length: 12 }, (_, j) => {
          const [x, y] = polar(j * 30 + orbit * 260, 327 - (j % 3) * 14);
          return (
            <path
              key={j}
              d={flight}
              transform={'translate(' + x + ' ' + y + ') rotate(' + (-12 + j * 3) + ')'}
              opacity={lift}
              fill={cream}
              stroke={gold}
              strokeWidth="1.6"
            />
          );
        })}
    </svg>
  );
}
