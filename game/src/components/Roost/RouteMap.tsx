import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import {
  Bird,
  Castle,
  Check,
  CircleHelp,
  Mail,
  KeyRound,
  Crosshair,
  Croissant,
  Crown,
  Flag,
  Flame,
  Hourglass,
  Skull,
  Landmark,
  LocateFixed,
  ShieldCheck,
  Store,
  Swords,
  VenetianMask,
  Waves,
  Wheat,
  type LucideIcon,
} from 'lucide-react';
import { prefersCalm } from '../../settings';
import s from './RouteMap.module.css';

type Stop = {
  id: string;
  title: string;
  kind: string;
  elite?: boolean;
  challenge?: number;
  fugitive?: boolean;
  event?: number;
};
type RouteProps = {
  rows: Stop[][];
  current: number;
  path: number[];
  selected: number;
  onSelect: (index: number) => void;
  district: number;
  preview?: { step: number; choice: number } | null;
  onScout?: (step: number, choice: number) => void;
  onReturn?: () => void;
};

const symbols: Record<string, LucideIcon> = {
  heist: Wheat,
  hunt: Crosshair,
  hold: Castle,
  survive: Hourglass,
  escort: ShieldCheck,
  frenzy: Flame,
  turf: Flag,
  clear: Swords,
  boss: Crown,
  bakery: Croissant,
  nest: Bird,
  market: Store,
  fountain: Waves,
  statue: Landmark,
  alley: VenetianMask,
  mystery: CircleHelp,
};

// Offset the winding lanes without moving them when a different stop is chosen.
const bends = [0, 3, -4, -2, 3, 1, -3, 4, 0, -3, 3, -1];
function lane(sector: number, index: number, size: number, district: number) {
  if (size === 1) return 50;
  return ((index + 0.5) * 100) / size + bends[(sector + district * 3 + index * 5) % bends.length];
}

function Insignia() {
  return (
    <svg className={s.wings} viewBox="0 0 160 64" fill="currentColor" aria-hidden="true">
      {[0, 1].map((side) => (
        <g key={side} transform={side ? 'translate(160 0) scale(-1 1)' : undefined}>
          <path d="M4 13Q22 19 35 17T61 22L49 27Q16 24 4 13Z M13 22Q22 25 50 29L48 34Q22 32 13 22Z M22 31L48 36 51 41Q28 38 22 31Z M32 40L52 43 56 48Q40 45 32 40Z" />
          <path
            d="M7 10Q32 17 46 14L60 19 M40 47Q53 51 62 50"
            fill="none"
            stroke="currentColor"
            strokeWidth=".8"
          />
        </g>
      ))}
    </svg>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');

export default function RouteMap({
  rows,
  current,
  path,
  selected,
  onSelect,
  district,
  preview,
  onScout,
  onReturn,
}: RouteProps) {
  const scroll = useRef<HTMLDivElement | null>(null);
  const scouting = useRef<HTMLDivElement | null>(null);
  const here = useRef<HTMLDivElement | null>(null);
  const summit = useRef<HTMLDivElement | null>(null);
  function center(target: HTMLDivElement | null, smooth: boolean) {
    const pane = scroll.current;
    if (!pane || !target) return;
    const top =
      target.offsetTop +
      target.offsetHeight / 2 -
      Math.min(pane.clientHeight * 0.72, pane.clientHeight - target.offsetHeight / 2);
    pane.scrollTo({ top, behavior: smooth && !prefersCalm() ? 'smooth' : 'auto' });
  }
  useLayoutEffect(() => {
    const pane = scroll.current;
    if (!pane) return;
    const place = () => center(preview ? scouting.current : here.current, false);
    place();
    const observer = new ResizeObserver(place);
    observer.observe(pane);
    return () => observer.disconnect();
  }, [current, district, rows.length, preview]);

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const count = rows[current].length;
    const next = (index + (event.key === 'ArrowLeft' ? -1 : 1) + count) % count;
    event.preventDefault();
    here.current?.querySelectorAll('button')[next]?.focus();
    onSelect(next);
  }
  return (
    <section className={s.map} aria-label="District route" data-secret={rows.length === 3 || undefined}>
      <div className={s.guide}>
        <span>
          {rows.length === 3 ? 'Detour' : 'Sector'} <strong>{pad(current + 1)}</strong> / {pad(rows.length)}
        </span>
        <div className={s.marks} aria-hidden="true">
          {rows.map((_, i) => (
            <i key={i} data-state={i === current ? 'here' : i < current ? 'done' : 'next'} />
          ))}
        </div>
        <button
          type="button"
          title="View final sector"
          aria-label="View final sector"
          onClick={() =>
            onScout && current < rows.length - 1 ? onScout(rows.length - 1, 0) : center(summit.current, true)
          }
        >
          <Crown />
        </button>
        <button
          type="button"
          title="Return to current sector"
          aria-label="Return to current sector"
          onClick={() => {
            if (preview) onReturn?.();
            center(here.current, true);
          }}
        >
          <LocateFixed />
        </button>
      </div>
      <div
        ref={scroll}
        className={s.scroll}
        tabIndex={0}
        role="region"
        aria-label="Route choices. Scroll up to scout future sectors."
      >
        <div className={s.chart}>
          {rows
            .map((row, i) => {
              const next = rows[i + 1];
              const currentRow = i === current;
              const x = (j: number) => lane(i, j, row.length, district);
              return (
                <div
                  key={i}
                  className={s.sector}
                  ref={(node) => {
                    if (currentRow) here.current = node;
                    if (i === preview?.step) scouting.current = node;
                    if (!next) summit.current = node;
                  }}
                  data-current={currentRow || undefined}
                >
                  {next && (
                    <svg className={s.tracks} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      {row.flatMap((_, j) =>
                        next.map((__, k) => {
                          const dest = lane(i + 1, k, next.length, district);
                          const line = `M${x(j)} 77 C${x(j)} 40 ${dest} 60 ${dest} 23`;
                          const played = path[i] === j;
                          const state =
                            i < current
                              ? played && (i + 1 === current || path[i + 1] === k)
                                ? 'done'
                                : 'unused'
                              : currentRow && selected === j
                                ? 'lit'
                                : 'ahead';
                          return (
                            <g key={j + '-' + k} data-state={state}>
                              <path d={line} className={s.bed} />
                              <path d={line} className={s.rail} />
                            </g>
                          );
                        }),
                      )}
                    </svg>
                  )}
                  <div className={s.index} aria-hidden="true">
                    {pad(i + 1)}
                  </div>
                  {row.map((stop, j) => {
                    const picked = currentRow && j === selected;
                    const passed = path[i] === j && i < current;
                    const state = currentRow
                      ? picked
                        ? 'chosen'
                        : 'open'
                      : i < current
                        ? passed
                          ? 'passed'
                          : 'missed'
                        : 'ahead';
                    const Icon = stop.fugitive
                      ? KeyRound
                      : stop.event !== undefined
                        ? Mail
                        : (symbols[stop.kind] ?? Swords);
                    const attrs = {
                      'data-state': state,
                      'data-kind': stop.kind,
                      'data-scout': (preview?.step === i && preview.choice === j) || undefined,
                      'data-elite': stop.elite || undefined,
                      'data-thief': stop.fugitive || undefined,
                      style: { left: x(j) + '%' },
                      className: s.node,
                      title: stop.title,
                      'aria-label':
                        'Sector ' +
                        (i + 1) +
                        ', ' +
                        stop.title +
                        (stop.challenge !== undefined ? ', elite trial' : stop.elite ? ', elite' : '') +
                        (stop.event !== undefined ? ', rival letter' : '') +
                        (passed ? ', completed' : ''),
                    };
                    const face = (
                      <>
                        <span className={s.medal}>
                          {(currentRow || stop.kind === 'boss') && <Insignia />}
                          <span className={s.halo} />
                          <span className={s.coin}>
                            <Icon className={s.symbol} />
                          </span>
                          {passed ? <Check className={s.check} /> : stop.elite && <Skull className={s.skull} />}
                        </span>
                        <span className={s.name}>{stop.title}</span>
                      </>
                    );
                    return currentRow ? (
                      <button
                        key={stop.id}
                        {...attrs}
                        type="button"
                        aria-pressed={picked}
                        onClick={() => onSelect(j)}
                        onKeyDown={(e) => navigate(e, j)}
                      >
                        {face}
                      </button>
                    ) : i > current && onScout ? (
                      <button
                        {...attrs}
                        type="button"
                        tabIndex={-1}
                        key={stop.id}
                        aria-label={'Preview ' + attrs['aria-label']}
                        onClick={() => onScout(i, j)}
                      >
                        {face}
                      </button>
                    ) : (
                      <div key={stop.id} {...attrs} role="img">
                        {face}
                      </div>
                    );
                  })}
                </div>
              );
            })
            .reverse()}
        </div>
      </div>
    </section>
  );
}
