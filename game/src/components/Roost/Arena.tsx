import { favourDetails, favourLeft } from './royalFavour';
import type { Aim } from './PowerScout';
import { guardedLoaf, keepsSteps } from './battle';
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { motionScale, prefersCalm, type AppSettings } from '../../settings';
import { Hourglass, Crosshair, ArrowLeftRight, Crown, Skull, Flame } from 'lucide-react';
import { squareName } from './ArenaProjection';
import { mountArena } from './ArenaScene';
import { clockNotice } from './scouting';
import type { Forecast } from './ArenaScout';
import type { Battle, Fighter } from './types';
import s from './Arena.module.css';

export interface ArenaProps {
  battle: Battle;
  /** Loss review can inspect the final squares without enabling game actions. */
  review?: boolean;
  blastStart?: number;
  selected: number | null;
  legal: number[];
  risk?: Record<number, string>;
  inspect?: number[];
  inspectLabel?: string;
  formation?: { allies: number[]; planned: boolean; friendlyReach: boolean };
  powers?: Record<number, Aim>;
  lightning?: boolean;
  onCancelPower?: () => void;
  forecasts?: Record<number, Forecast>;
  preview?: number | null;
  attackers?: number[];
  onPreview?: (at: number | null) => void;
  onPick: (at: number) => void;
  settings: AppSettings;
  tilt: number;
  paused?: boolean;
}

/** Deliberately suppress all identifying details under a magician's cup,
 * including the boss's current HP, so the text view also preserves the trick. */
function description(b: Battle, i: number, u: Fighter | undefined, legal: boolean) {
  const tags = [squareName(i, b.w, b.h)];
  if (b.holes.includes(i)) return tags[0] + ', chasm';
  if (u?.hidden) tags.push('Hidden opponent');
  else if (u) {
    tags.push(u.enemy ? 'Enemy' : 'Your', u.boss ? 'boss' : '', u.evo ?? '', u.mutation ?? '', u.kind);
    if (u.boss && b.bossPhase === 2) tags.push('phase two');
    if (b.charged && u.kind === 'pawn') tags.push('explosive band');
    if (u.movement) tags.push('moves as ' + u.movement + (keepsSteps(b, u) ? ' and king' : ''));
    if (u.kind === 'pawn' && b.turn <= (b.royalUntil ?? 0)) tags.push('royal');
    if (b.spec.material || u.maxHp > 1 || u.shield) {
      tags.push(u.hp < u.maxHp ? u.hp + ' of ' + u.maxHp + ' health, wounded' : u.hp + ' health');
    }
    if (u.shield) tags.push('shield');
    if (favourLeft(b, u)) tags.push('Royal favour.', favourDetails(b, u));
    if (u.cooldown) tags.push(u.cooldown + ' turn cooldown');
  }
  if (b.terrain[i]) tags.push(b.terrain[i]);
  if (b.bread.includes(i)) tags.push(guardedLoaf(b, i) ? 'bread, first pickup grants shield' : 'bread');
  if (b.targets.includes(i)) {
    if (b.spec.goal === 'turf') tags.push(!u ? 'Open flag' : u.enemy ? 'Rival flag' : 'Your flag');
    else tags.push('objective');
  }
  if (b.danger.includes(i)) tags.push('danger', b.hazard ?? '');
  if (b.delayed?.includes(i)) tags.push(clockNotice(b, i));
  if (legal) tags.push('available');
  return tags.filter(Boolean).join(' ');
}

/** One slot per corner. Armour replaces the coin's rim instead of taking
 * another corner. The drop and amber enamel both signal a wounded piece. */
function Health({ unit: u }: { unit: Fighter }) {
  if (u.maxHp === 1 && !u.shield) return null;
  const hurt = u.hp < u.maxHp;
  return (
    <span
      className={s.hp}
      data-health={u.hp}
      data-wide={u.hp >= 10 || undefined}
      data-enemy={u.enemy}
      data-wounded={hurt || undefined}
      data-shield={Boolean(u.shield) || undefined}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" preserveAspectRatio="none">
        {u.shield ? (
          <path d="M1.6 2H22.4V12Q22.4 18.5 12 22.4Q1.6 18.5 1.6 12Z" />
        ) : (
          <circle cx="12" cy="12" r="10.3" />
        )}
        {hurt && (
          <path className={s.drop} d="M2 10C1 14 -2 15 -2 19A4 4 0 0 0 6 19Q6 15 2 10Z" />
        )}
      </svg>
      <span>{u.hp}</span>
    </span>
  );
}

/** FX remain in a saved battle until the next action. Only play new strikes,
 * including lethal hits on now-empty tiles. Don't replay them on rewind. */
function useImpact({ battle: b, paused, review, settings, preview }: ArenaProps) {
  const previous = useRef(b);
  const [hits, setHits] = useState<Map<number, number>>();
  const quiet = paused || review || settings.reduceMotion || preview != null;
  const duration = Math.round(730 * motionScale(settings.animationSpeed));
  useLayoutEffect(() => {
    const prior = previous.current;
    previous.current = b;
    if (!b.spec.material || b.seq <= prior.seq || b.spec.seed !== prior.spec.seed || quiet || prefersCalm()) {
      setHits(undefined);
      return;
    }
    const totals = new Map<number, number>();
    for (const { type, at, impact } of b.fx) {
      if (type !== 'strike' || !impact || impact <= 0) continue;
      if (prior.units.some((u) => u.at === at && u.hidden) || b.units.some((u) => u.at === at && u.hidden)) continue;
      totals.set(at, (totals.get(at) ?? 0) + impact);
    }
    if (!totals.size) {
      setHits(undefined);
      return;
    }
    setHits(totals);
    const timer = window.setTimeout(() => setHits(undefined), duration);
    return () => window.clearTimeout(timer);
  }, [b, quiet, duration]);
  return { hits, duration };
}

export default function Arena(props: ArenaProps) {
  const { battle: b, settings, selected, legal, onPick } = props;
  const { hits, duration } = useImpact(props);
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<ReturnType<typeof mountArena> | null>(null);
  const [lost, setLost] = useState(false);
  const [tab, setTab] = useState(-1);
  const leader = b.units.find((u) => u.id === b.leader)?.at;
  // A tile can break after an explosion. A review may still inspect its history.
  const reachable = (at: number) =>
    !b.holes.includes(at) || (props.review && b.deaths?.some((d) => d.at === at));
  const focused =
    tab >= 0 && tab < b.w * b.h && reachable(tab)
      ? tab
      : ((props.review ? selected : null) ?? leader ?? b.units[0]?.at ?? 0);
  useLayoutEffect(() => {
    if (!host.current) return;
    const v = mountArena(
      host.current,
      lost ? { ...props, settings: { ...settings, board3d: false } } : props,
      () => setLost(true),
    );
    view.current = v;
    return () => {
      view.current = null;
      v.dispose();
    };
  }, [b.w, b.h, b.spec.seed, b.spec.district, settings.board3d, lost]);
  useLayoutEffect(() => {
    view.current?.update(props);
  });
  const interactive = b.phase === 'player' || (props.review === true && b.phase === 'lost');
  function enter(e: MouseEvent<HTMLButtonElement>, at: number) {
    // A tall piece can extend over the square behind it. Honour a highlighted
    // landing pad first, then allow a click on a projecting crown.
    if (!props.review && e.detail && !legal.includes(at) && !b.units.some((u) => u.at === at)) {
      at = view.current?.pick(e.clientX, e.clientY) ?? at;
    }
    setTab(at);
    onPick(at);
  }
  function navigate(e: KeyboardEvent<HTMLButtonElement>, at: number) {
    if (e.key === 'Escape' && props.onCancelPower) {
      e.preventDefault();
      e.stopPropagation();
      props.onCancelPower();
      return;
    }
    if (e.key === 'Escape' && selected !== null) {
      e.preventDefault();
      onPick(selected);
      return;
    }
    const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!dx && !dy) return;
    e.preventDefault();
    let x = at % b.w,
      y = Math.floor(at / b.w);
    while (true) {
      x += dx;
      y += dy;
      if (x < 0 || y < 0 || x >= b.w || y >= b.h) return;
      const next = y * b.w + x;
      if (reachable(next)) {
        setTab(next);
        host.current
          ?.querySelector<HTMLButtonElement>('[data-square="' + next + '"]')
          ?.focus({ preventScroll: true });
        return;
      }
    }
  }
  return (
    <div
      ref={host}
      className={s.arena}
      role="group"
      aria-label="Tactical chessboard. Use arrows to navigate and Enter to choose a square."
      data-storm={Boolean(b.storm)}
      data-review={props.review || undefined}
      data-arena-grid=""
    >
      {Array.from({ length: b.w * b.h }, (_, i) => {
        const u = b.units.find((p) => p.at === i);
        const impact = hits?.get(i);
        const left = favourLeft(b, u);
        const available = legal.includes(i);
        const alert = props.risk?.[i];
        const inspected = props.inspect?.includes(i);
        const strike = props.lightning && props.preview != null ? props.preview : undefined;
        const inLine = !u && strike !== undefined && b.meter < 50 &&
          (i % b.w === strike % b.w || Math.floor(i / b.w) === Math.floor(strike / b.w));
        const casualty = strike !== undefined && props.powers?.[strike]?.danger?.includes(i);
        const swap = props.formation?.allies.includes(i) && (props.formation.planned || i !== selected);
        const forecast = props.forecasts?.[i];
        const power = props.powers?.[i];
        const source = props.attackers?.includes(i);
        const trigger = props.review
          ? props.blastStart === i
          : props.preview != null && props.forecasts?.[props.preview]?.trigger === i;
        const sidestep = props.preview != null && props.forecasts?.[props.preview]?.sidestep === i;
        const text = [
          description(b, i, u, available),
          swap ? (props.formation?.planned ? 'Swapped here' : 'Swap available') : '',
          forecast?.summary,
          power?.text,
          casualty ? 'Friendly loss' : '',
          alert,
          source ? 'Threatens preview square' : '',
          trigger ? (props.review ? 'Blast started here' : 'Blast starts here') : '',
          sidestep ? 'Boss will sidestep here' : '',
          inspected ? (props.inspectLabel ?? 'Rival move') : '',
        ]
          .filter(Boolean)
          .join(' · ');
        return (
          <button
            type="button"
            className={s.cell}
            key={i}
            data-square={i}
            data-impact={impact}
            data-lightning={casualty ? 'loss' : props.lightning && inspected ? 'hit' : inLine ? 'line' : undefined}
            data-inspect={inspected || undefined}
            data-friendly={(inspected && (!!props.powers || props.formation?.friendlyReach)) || undefined}
            data-preview={props.preview === i || undefined}
            data-source={source || undefined}
            data-counter={forecast?.counter ? true : undefined}
            data-risk={alert ? (forecast?.terminal ? 'defeat' : forecast?.loss ? 'loss' : 'risk') : undefined}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') props.onPreview?.(forecast || power ? i : null);
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') props.onPreview?.(null);
            }}
            onFocus={(e) => {
              if (e.currentTarget.matches(':focus-visible')) props.onPreview?.(forecast || power ? i : null);
            }}
            onBlur={() => props.onPreview?.(null)}
            aria-label={text}
            title={text}
            tabIndex={i === focused ? 0 : -1}
            aria-pressed={selected === i}
            aria-disabled={!reachable(i) || !interactive}
            onClick={(e) => {
              if (reachable(i) && interactive) enter(e, i);
            }}
            onKeyDown={(e) => navigate(e, i)}
          >
            {impact && (
              <span key={b.seq} className={s.impact} style={{ animationDuration: duration + 'ms' }} aria-hidden>
                −{impact}
              </span>
            )}
            {casualty && (
              <span className={s.alert} aria-hidden><Skull size="88%" /></span>
            )}
            {trigger && (
              <span className={s.origin} data-blast-start="" aria-hidden>
                <Flame size="88%" strokeWidth={2.5} />
              </span>
            )}
            {power?.cover && (
              <span className={s.cover} aria-hidden>
                ◆
              </span>
            )}
            {sidestep && (
              <span className={s.sidestep} data-boss-step="" aria-hidden="true">
                <Crown size="68%" />
              </span>
            )}
            {swap && (
              <span className={s.swap} data-planned={props.formation?.planned} aria-hidden>
                <ArrowLeftRight size="81%" />
              </span>
            )}
            {alert && (
              <span aria-hidden className={s.alert}>
                {forecast?.terminal ? <Skull size="92%" strokeWidth={2.5} /> : forecast?.loss ? '×' : '!'}
              </span>
            )}
            {u && !u.hidden && (
              <>
                {u.id === b.mark && !u.cooldown && (
                  <span className={s.marked} data-raised={swap || undefined} aria-hidden>
                    <Crosshair size="82%" strokeWidth={2.6} />
                  </span>
                )}
                {!!left && (
                  <span
                    className={s.pact}
                    data-favour={left}
                    data-shift={Boolean(alert || casualty || power?.cover || b.delayed?.includes(i)) || undefined}
                    aria-hidden
                  >
                    <Hourglass size="1em" strokeWidth={2.5} />
                    {left}
                  </span>
                )}
                <Health unit={u} />
                {u.cooldown !== undefined && u.cooldown > 0 && (
                  <span className={s.cooldown} data-raised={swap || undefined} aria-hidden>
                    {u.cooldown}
                  </span>
                )}
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
