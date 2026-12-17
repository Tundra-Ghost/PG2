import { useMemo } from 'react';
import { Zap } from 'lucide-react';
import { Portrait } from './Cast';
import { districts } from './lore';
import { lessonFor, type Lesson, type Topic } from './TableLesson';
import type { Battle, Kind } from './types';
import s from './TableBriefing.module.css';

// Carved pieces stay distinct even on devices without chess glyphs.
const pieces: Record<Kind, string> = {
  king: 'M10 1h4v3h3v2h-3v3Q20 6 21 11L17 19H7L3 11Q4 6 10 9V6H7V4h3ZM6 20h12v3H6Z',
  queen: 'M4 17 1 6l6 4 1-7 4 6 4-6 1 7 6-4-3 11ZM5 19h14v4H5Z',
  pawn: 'M9 11a5 5 0 1 1 6 0L17 13 15 15Q15 18 19 20V22H5V20Q9 18 9 15L7 13Z',
  rook: 'M4 3H8V6H10V3H14V6H16V3H20V10L17 12V18L20 20V22H4V20L7 18V12L4 10Z',
  knight: 'M4 20Q14 15 12 12L6 15 2 12 8 5 7 1 13 4Q21 3 21 22H4ZM9 8v1h1V8Z',
  bishop: 'M12 1Q1 10 9 14L6 16H18L15 14Q21 11 16 6L12 11 11 10 15 5ZM7 18H17L21 22H3Z',
};

type Cell = { at: number; x: number; y: number };
const tile = 38;

// Focus a 4×3 window on the actual board. Only the explicitly captioned
// no-pawn example uses a demonstration position.
function closeUp(b: Battle, lesson: Lesson) {
  const width = lesson.example ? 3 : b.w,
    height = lesson.example ? 3 : b.h;
  const cols = Math.min(4, width),
    rows = Math.min(3, height);
  const { focus } = lesson;
  const x = focus % width,
    y = Math.floor(focus / width);
  const windowStart = (pos: number, max: number, span: number, project: (i: number) => number) => {
    let start = Math.min(max - span, Math.max(0, pos - 1));
    const fixed = [pos];
    for (const square of [lesson.step, lesson.follow]) {
      if (square === undefined) continue;
      const n = project(square);
      if (Math.max(n, ...fixed) - Math.min(n, ...fixed) >= span) continue;
      start = Math.min(n, Math.max(start, n - span + 1));
      fixed.push(n);
    }
    return start;
  };
  const left = windowStart(x, width, cols, (i) => i % width),
    top = windowStart(y, height, rows, (i) => Math.floor(i / width));
  const cells: Cell[] = Array.from({ length: cols * rows }, (_, i) => {
    const col = i % cols,
      row = Math.floor(i / cols);
    return { at: left + col + (top + row) * width, x: col * tile + tile / 2, y: row * tile + tile / 2 };
  });
  return { cells, cols, rows, left, top, width, height };
}

function Diagram({ b, lesson }: { b: Battle; lesson: Lesson }) {
  const { cells, cols, rows, left, top, width, height } = closeUp(b, lesson);
  const { focus, blast, example, site, step } = lesson;
  const mutation = blast && !example ? b.units.find((u) => u.at === focus && !u.hidden)?.mutation : undefined;
  const origin = cells.find((c) => c.at === step);
  const end = cells.find((c) => c.at === focus)!;
  return (
    <svg
      viewBox={'-20 -7 ' + (26 + cols * tile) + ' ' + (29 + rows * tile)}
      aria-hidden="true"
      className={s.map}
    >
      <rect x="-2" y="-2" width={cols * tile + 4} height={rows * tile + 4} rx="3" fill="#ca965a" />
      {Array.from({ length: cols }, (_, i) => (
        <text key={i} x={(i + 0.5) * tile} y={rows * tile + 16}>
          {'abcdefgh'[i + left]}
        </text>
      ))}
      {Array.from({ length: rows }, (_, i) => (
        <text key={i} x="-11" y={(i + 0.5) * tile + 5}>
          {height - top - i}
        </text>
      ))}
      {cells.map(({ at, x, y }) => {
        const piece = example ? undefined : b.units.find((u) => u.at === at);
        const kind = example ? (at === 4 ? 'pawn' : at === 0 ? 'king' : undefined) : piece?.kind;
        const rival = example ? at === 4 : piece?.enemy;
        const masked = !!piece?.hidden;
        const empty = !example && b.holes.includes(at);
        const ground = example ? undefined : b.terrain[at];
        const reach = Math.max(Math.abs(x - end.x), Math.abs(y - end.y)) / tile;
        const inRange =
          reach === 1
            ? mutation !== 'fireproof' || !piece || rival
            : reach === 2 && mutation === 'shrapnel' && rival;
        const marked =
          !masked && (blast ? inRange : !site && !!(b.hazard || b.storm) && b.danger.includes(at));
        const clock = !blast && b.spec.district === 9 && b.delayed?.includes(at);
        const nested = !blast && ((b.hazard === 'abandoned' && marked) || (site && ground === site));
        const light = ((at % width) + Math.floor(at / width)) % 2 === 0;
        const shade = empty
          ? '#070b13'
          : nested
            ? '#135853'
            : marked
              ? blast
                ? '#9e472e'
                : '#913144'
              : light
                ? '#536175'
                : '#283344';
        return (
          <g key={at} transform={'translate(' + x + ' ' + y + ')'}>
            <rect width={tile} height={tile} x="-19" y="-19" fill={shade} stroke="#111622" strokeWidth=".7" />
            {!empty && marked && (
              <path
                d="M-17-11v-6h6M11 17h6v-6"
                stroke={nested ? '#82ffd9' : blast ? '#ffc570' : '#ffac8c'}
                fill="none"
                strokeWidth="2"
              />
            )}
            {ground === 'grate' && (
              <path stroke="#a7eff0" d="M-10-7H10V7H-10ZM-6-7V7M0-7V7M6-7V7" fill="#142233" strokeWidth="2" />
            )}
            {ground === 'grave' && (
              <path
                stroke="#dee0e7"
                d="M-9 10V-4A9 9 0 0 1 9-4V10ZM0-8V5M-5-3H5"
                fill="#323242"
                strokeWidth="2"
              />
            )}
            {ground === 'wall' && (
              <path
                stroke="#c1c6cd"
                d="M-15-11H15V11H-15ZM-15 0H15M-7-11V0M7-11V0M0 0V11"
                fill="#343947"
                strokeWidth="2"
              />
            )}
            {!kind && nested && !ground && (
              <path d="M-10 0-3 7 10-7" stroke="#9dfff3" strokeWidth="3" fill="none" />
            )}
            {masked ? (
              <text className={s.mask} y={9}>
                ?
              </text>
            ) : (
              kind && (
                <path
                  transform="translate(-13 -13) scale(1.08)"
                  d={pieces[kind]}
                  fill={rival ? '#151126' : '#fff3ca'}
                  stroke={rival ? '#e5d2ff' : '#1c1417'}
                  strokeWidth={1.3}
                  strokeLinejoin="round"
                />
              )
            )}
            {!masked && !!piece?.shield && (
              <path d="M-17-16h11v6l-5.5 5-5.5-5Z" stroke="#d3ffff" strokeWidth="1.5" fill="#17748e" />
            )}
            {lesson.follow === at && (
              <rect
                x="-16"
                y="-16"
                width="32"
                height="32"
                rx="4"
                fill="none"
                stroke="#6bfff0"
                strokeWidth="2.4"
              />
            )}
            {at === focus && !lesson.neutral && (
              <rect
                x="-17"
                y="-17"
                width="34"
                height="34"
                rx="3"
                fill="none"
                stroke="#ffda75"
                strokeWidth="2.5"
              />
            )}
            {clock && (
              <g transform="translate(11 -11)" stroke="#84edff" strokeWidth="1.6">
                <circle r="6.5" fill="#112c5d" />
                <path d="M0-4v4l3 2" fill="none" />
              </g>
            )}
          </g>
        );
      })}
      {origin && (
        <g
          transform={
            'translate(' +
            origin.x +
            ' ' +
            origin.y +
            ') rotate(' +
            (Math.atan2(end.y - origin.y, end.x - origin.x) * 180) / Math.PI +
            ')'
          }
          stroke="#ffdd87"
          strokeLinecap="round"
          fill="none"
          strokeWidth="3"
        >
          <circle r="5" />
          <path
            className={s.dodge}
            d={origin.x !== end.x && origin.y !== end.y ? 'M6 0H31m-6-6 6 6-6 6' : 'M6 0H22m-6-6 6 6-6 6'}
          />
        </g>
      )}
    </svg>
  );
}

const patterns: Record<string, string> = {
  roots: 'Current patch',
  sweep: 'Current sweep',
  flood: 'Current tide',
  abandoned: 'Current nests',
  rewind: 'Clock marks',
  tax: 'Current toll',
  train: 'Train tracks',
  squirrel: 'Squirrel raid',
  hex: 'Hex marks',
  arc: 'Short circuit',
  wind: 'Wind marks',
};
function caption(b: Battle, lesson: Lesson) {
  if (lesson.example) return 'Example blast';
  if (lesson.blast) return 'Blast area';
  if (lesson.step !== undefined) return 'Boss position';
  if (b.storm) return 'Mayhem';
  if (lesson.site) return 'Entry points';
  if (b.hazard && patterns[b.hazard]) return patterns[b.hazard];
  return 'On the board';
}

export function TableBriefing({ b, topic, calm }: { b: Battle; topic: Topic; calm: boolean }) {
  const lesson = useMemo(() => lessonFor(b, topic), [b, topic]);
  const powder = topic === 'powder';
  return (
    <>
      <header className={s.header}>
        <div className={s.medal}>
          {powder ? <Zap aria-hidden="true" size={27} /> : <Portrait id={8 + b.spec.district} />}
        </div>
        <div>
          <small>{powder ? 'The Covenant · 50% chaos' : districts[b.spec.district][1] + ' · Phase II'}</small>
          <h2 id="roost-table-lesson">{lesson.title}</h2>
        </div>
      </header>
      <div className={s.content} data-calm={calm || undefined}>
        <figure className={s.inset}>
          <Diagram b={b} lesson={lesson} />
          <figcaption>{caption(b, lesson)}</figcaption>
        </figure>
        <div className={s.copy}>
          <p>{lesson.rule}</p>
          <strong className={s.result}>{lesson.detail}</strong>
          <div className={s.advice}>
            <small>{lesson.turn}</small>
            <p>{lesson.tip}</p>
          </div>
        </div>
      </div>
      {topic === 'both' && (
        <p className={s.combo}>
          <Zap aria-hidden="true" size={19} />
          <span>
            <b>50% chaos</b> · Falling pawns now blast neighbours, including diagonal allies. Spread out.
          </span>
        </p>
      )}
    </>
  );
}
