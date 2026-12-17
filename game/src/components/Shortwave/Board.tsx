import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { AppSettings } from '../../settings';
import Arena from '../Roost/Arena';
import type { Battle, Fighter } from '../Roost/types';
import type { Aim } from '../Roost/PowerScout';
import type { Sigil } from '../Roost/sigils';
import { address, forecast, HEARTS, LAST, SIDE, TOWER, type Signal, type Target, type News } from './signal';
import type { Part } from './equipment';
import s from './Board.module.css';

const partCue: Record<Part, Sigil> = {
  mast: 'sprintstep',
  spring: 'sidestep',
  rail: 'lane',
  coil: 'lightning',
  cage: 'escort',
  loaf: 'refuge',
  valve: 'alarm',
  cell: 'rocket',
  echo: 'ambrosia',
  delay: 'overtime',
  spare: 'hatch',
  fuse: 'shunt',
};
const impact: Partial<Record<News['kind'], Sigil>> = {
  pickup: 'census',
  pulse: 'lightning',
  loss: 'dagger',
  block: 'bulwark',
  spawn: 'hatch',
  boss: 'pounce',
  jam: 'lightning',
};

// Project this standalone game into the existing arena's render format.
// No campaign state, turn resolver, AI, or save is touched.
function project(
  a: Signal,
  plan: Target[],
  replying: boolean,
  frozen: boolean,
  playedEffects: number,
): Battle {
  const tower: Fighter = {
    id: 'mast',
    kind: 'king',
    at: TOWER,
    enemy: false,
    hp: a.hp,
    maxHp: HEARTS,
    xp: 0,
  };
  const fx: Battle['fx'] = [];
  for (const item of a.news.slice(playedEffects)) {
    const { at, from } = item;
    if (at === undefined) continue;
    if (item.kind === 'step') fx.push({ type: 'move', at, from });
    if (['capture', 'boss', 'loss', 'block'].includes(item.kind)) fx.push({ type: 'strike', at, from });
    if (item.kind === 'jam' || item.kind === 'pulse') fx.push({ type: 'boom', at });
    const cue = item.part ? partCue[item.part] : impact[item.kind];
    if (cue) fx.push({ type: 'activation', at, from, cue });
  }
  return {
    w: SIDE,
    h: SIDE,
    units: [...a.units, tower],
    leader: tower.id,
    holes: [],
    targets: [],
    spec: {
      seed: a.seed,
      level: 1,
      hero: 0,
      district: 7,
      difficulty: 1,
      goal: 'survive',
      elite: false,
      units: [],
      relics: [],
    },
    turn: a.beat + 1,
    limit: 0,
    meter: 0,
    mayhem: 0,
    power: a.charge,
    terrain: {},
    phase: replying ? 'enemy' : 'player',
    bread: a.bread,
    danger: frozen || replying ? [] : plan.map((x) => x.to),
    kills: a.kills,
    log: [],
    casualties: [],
    objective: '',
    progress: '',
    warning: '',
    earned: 0,
    xp: {},
    combo: 0,
    fx,
    seq: a.moves * 2 + (replying ? 0 : 1),
    rng: 0,
    nextId: 0,
    roundKills: 0,
    collected: a.loaves,
    held: 0,
    bonus: 0,
    revived: false,
    fallen: [],
    volley: 0,
  };
}

interface Point {
  x: number;
  y: number;
  size: number;
}
function arrows(a: Point, b: Point) {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const size = Math.min(a.size, b.size);
  const span = Math.max(7, d - size * 0.46);
  const head = Math.min(span * 0.52, size * 0.18);
  return {
    transform:
      'translate(' +
      a.x +
      ' ' +
      a.y +
      ') rotate(' +
      (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI +
      ') translate(' +
      size * 0.24 +
      ' 0)',
    d: 'M0 0H' + span + 'm-' + head + ' -' + head + 'L' + span + ' 0l-' + head + ' ' + head,
  };
}

interface Props {
  signal: Signal;
  settings: AppSettings;
  disabled: boolean;
  playedEffects: number;
  tilted: boolean;
  frozen: boolean;
  selected: number | null;
  legal: number[];
  inspect: number | null;
  paused: boolean;
  onPick: (at: number) => void;
}
export default function Board({
  signal,
  settings,
  disabled,
  playedEffects,
  selected,
  inspect,
  paused,
  legal,
  tilted,
  frozen,
  onPick,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [cells, setCells] = useState<Point[]>([]);
  const plan = useMemo(() => forecast(signal), [signal]);
  const battle = useMemo(
    () => project(signal, plan, disabled, frozen, playedEffects),
    [signal, plan, disabled, frozen, playedEffects],
  );
  // The flat and WebGL projections have different rims. Follow the actual
  // square hit zones, even if a WebGL context is lost mid-game.
  useLayoutEffect(() => {
    const root = host.current!;
    const buttons = root.querySelectorAll<HTMLButtonElement>('[data-square]');
    if (!buttons.length) return;
    function measure() {
      const { x, y } = root.getBoundingClientRect();
      const points = Array.from(buttons, (btn) => {
        const r = btn.getBoundingClientRect();
        return { x: r.x - x + r.width / 2, y: r.y - y + r.height / 2, size: Math.min(r.width, r.height) };
      });
      setCells(points);
    }
    const layout = new MutationObserver(measure);
    layout.observe(buttons[0], { attributes: true, attributeFilter: ['style'] });
    layout.observe(buttons[LAST], { attributes: true, attributeFilter: ['style'] });
    const resize = new ResizeObserver(measure);
    resize.observe(root);
    measure();
    return () => {
      layout.disconnect();
      resize.disconnect();
    };
  }, []);
  const annotations: Record<number, Aim> = {};
  const risk: Record<number, string> = {};
  for (let i = LAST; i < LAST + SIDE; i++)
    annotations[i] = { text: 'Tower line · enemies here damage the tower' };
  for (const { from, to } of plan) {
    annotations[from] = { text: (frozen ? 'Paused · next target ' : 'Attacking ') + address(to) };
    const target = signal.units.find((u) => u.at === to);
    if (!frozen && (target || to >= LAST || legal.includes(to))) risk[to] = 'Incoming from ' + address(from);
  }
  return (
    <div className={s.grid} ref={host} data-frozen={frozen || undefined}>
      <Arena
        battle={battle}
        settings={settings}
        selected={selected}
        legal={legal}
        risk={risk}
        powers={annotations}
        onPick={onPick}
        tilt={tilted ? 35 : 0}
        paused={paused}
      />
      {cells[TOWER]?.size > 0 && (
        <svg className={s.plan} width="100%" height="100%" aria-hidden="true">
          <path
            d={
              'M' + cells[LAST].x + ' ' + (cells[LAST].y - cells[LAST].size * 0.48) + ' H' + cells[LAST + 6].x
            }
            className={s.line}
          />
          {!disabled &&
            plan.map(({ id, from, to }) => {
              const path = arrows(cells[from], cells[to]);
              return (
                <g
                  key={id}
                  data-danger={risk[to] ? 'yes' : undefined}
                  data-focus={inspect === null ? undefined : inspect === from || inspect === to}
                >
                  <path {...path} className={s.shadow} />
                  <path {...path} className={s.route} />
                </g>
              );
            })}
        </svg>
      )}
    </div>
  );
}
