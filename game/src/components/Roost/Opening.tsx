import { escortPace } from './escort';
import { showBriefing } from './showBriefing';
import { lazy, Suspense, useMemo, useRef, useLayoutEffect, useState } from 'react';
import { ArrowLeft, ArrowLeftRight, RotateCcw, Crosshair } from 'lucide-react';
import { playClick, playCastle } from '../../sound';
import type { AppSettings } from '../../settings';
import type { Run } from './campaign';
import type { Rule } from './winterRules';
import { legal } from './battle';
import { opening, mobileAlly, planOpening } from './formation';
import { label, square, warnings } from './scouting';
import { districts } from './lore';
import s from './Opening.module.css';
import common from './Roost.module.css';

const Arena = lazy(() => import('./Arena'));

export function Opening({
  run,
  picks,
  settings,
  commit,
  close,
}: {
  run: Run;
  picks: Rule[];
  settings: AppSettings;
  commit: (r: Run) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const modal = ref.current!;
    showBriefing(modal);
    return () => modal.close();
  }, []);
  const [at, select] = useState<number | null>(null);
  const pair = run.battle!.openingSwap;
  // Preview on the same board renderer, without replaying opening effects.
  const b = useMemo(() => ({ ...opening(run, picks), fx: [], seq: pair ? 1 : 0 }), [run, picks]);
  const boxed = escortPace(b)?.boxed;
  const risk = useMemo(() => warnings(b, null), [b]);
  const selected = b.units.find((u) => u.at === at);
  const reach = selected && !selected.hidden ? legal(b, selected) : [];
  const movable = b.units.filter((u) => mobileAlly(b, u));
  const ready = selected && !pair && movable.length > 1 && movable.includes(selected);
  const exposed = b.units.filter((u) => !u.enemy && risk[u.at]);
  function choose(cell: number) {
    const target = movable.find((u) => u.at === cell);
    if (ready && target && selected !== target) {
      playCastle();
      select(null);
      commit(planOpening(run, [selected.id, target.id]));
      return;
    }
    playClick();
    select(at === cell ? null : cell);
  }
  const advice = pair
    ? 'Undo to try another pair.'
    : movable.length < 2
      ? 'No pair available.'
      : ready
        ? 'Tap a marked ally to swap. Tap the selected piece to cancel.'
        : 'Tap two squad pieces to trade places. Leaders and summons stay put.';
  const swap = pair
    ?.map((id) => run.battle!.units.find((u) => u.id === id))
    .map((u) => u && label(b, u))
    .join(' ↔ ');
  const ground =
    at !== null &&
    (b.holes.includes(at)
      ? 'Chasm'
      : b.terrain[at] ||
        (b.targets.includes(at) ? 'Objective' : b.bread.includes(at) ? 'Bread' : 'Open ground'));
  return (
    <dialog
      className={s.modal}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="scout-title"
    >
      <div className={s.warRoom}>
        <header className={s.title}>
          <small>
            {districts[b.spec.district][0]} · {b.w} × {b.h} · {picks.length}/3 modifiers
          </small>
          <h2 id="scout-title">Scout the board</h2>
          <p>{boxed ? 'King boxed in. Find an ally you can move on turn one.' : b.objective}</p>
        </header>
        <div className={common.arena + ' ' + s.field}>
          <Suspense fallback={<div className={common.wait}>Unfolding the board…</div>}>
            <Arena
              battle={b}
              selected={at}
              legal={[]}
              risk={risk}
              inspect={reach}
              formation={{
                allies: movable.filter((u) => (pair ? pair.includes(u.id) : ready)).map((u) => u.at),
                planned: !!pair,
                friendlyReach: !!selected && !selected.enemy,
              }}
              inspectLabel="In reach of selected piece"
              onPick={choose}
              settings={settings}
              tilt={50}
            />
          </Suspense>
        </div>
        <div className={s.details} aria-live="polite" aria-atomic="true">
          <div className={s.threat}>
            <Crosshair aria-hidden size={19} />
            <div>
              <strong>
                {selected
                  ? (selected.enemy ? 'Rival · ' : 'Your ') + label(b, selected)
                  : at !== null
                    ? ground + ' · ' + square(b, at)
                    : exposed.length
                      ? 'In danger · ' + exposed.map((u) => square(b, u.at)).join(', ')
                      : 'Read the opening'}
              </strong>
              <p>
                {selected
                  ? selected.hidden
                    ? 'Its moves are concealed.'
                    : [
                        risk[selected.at],
                        selected.hp + ' HP' + (selected.shield ? ' + shield' : ''),
                        reach.length + (reach.length === 1 ? ' reachable square' : ' reachable squares'),
                      ]
                        .filter(Boolean)
                        .join(' · ')
                  : at !== null && b.danger.includes(at)
                    ? b.warning
                    : b.warning || 'Tap a piece to see its reach. Rivals can change course.'}
              </p>
            </div>
          </div>
          <div className={s.plan}>
            <ArrowLeftRight aria-hidden size={19} />
            <div>
              <strong>{swap || 'One free swap'}</strong>
              <p>{advice}</p>
            </div>
            {pair && (
              <button
                onClick={() => {
                  playCastle();
                  select(null);
                  commit(planOpening(run));
                }}
              >
                <RotateCcw size={16} />
                Undo
              </button>
            )}
          </div>
        </div>
        <button
          autoFocus
          className={s.back + ' ' + common.gold}
          onClick={() => {
            playClick();
            close();
          }}
        >
          <ArrowLeft size={18} />
          {pair ? 'Keep swap & return' : 'Back to hand'}
        </button>
      </div>
    </dialog>
  );
}
