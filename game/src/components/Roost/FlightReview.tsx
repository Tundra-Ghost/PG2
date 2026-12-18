import { escortReview } from './escort';
import { showBriefing } from './showBriefing';
import { lazy, Suspense, useState, useRef, useLayoutEffect } from 'react';
import { ArrowLeft, ArrowRight, Heart, Layers, RotateCcw, Wheat, X } from 'lucide-react';
import type { AppSettings } from '../../settings';
import { playCardFlip, playClick } from '../../sound';
import { illustration } from '../ModCard/illustration';
import { launch, route, stop, type Run } from './campaign';
import { buyEncore, encoreOffer } from './encore';
import { combos, modifiers } from './hand';
import { goals } from './lore';
import { mission, objectiveHint } from './objectives';
import { lesson } from './ArenaScout';
import { blastOrigin, decisiveLoss, defeatReason, finalBlow, label, square } from './scouting';
import type { Battle } from './types';
import base from './Roost.module.css';
import s from './FlightReview.module.css';

const Arena = lazy(() => import('./Arena'));

type Props = {
  run: Run;
  settings: AppSettings;
  paused: boolean;
  commit: (r: Run) => void;
  restart?: () => void;
  back: () => void;
};

function Deal({
  run,
  deal,
  close,
  commit,
}: Pick<Props, 'run' | 'commit'> & {
  deal: NonNullable<ReturnType<typeof encoreOffer>>;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    showBriefing(el);
    return () => el.close();
  }, []);
  return (
    <dialog className={s.dialog} ref={dialog} onCancel={close} aria-labelledby="encore-name">
      <header>
        <div>
          <small>Second deal · District boss</small>
          <h2 id="encore-name">Encore</h2>
        </div>
        <button type="button" aria-label="Close preview" onClick={close}>
          <X aria-hidden />
        </button>
      </header>
      <p>
        Choose three of these five. Both deals stay unlocked for this boss, even if you fall again. The board
        stays the same.
      </p>
      <ul>
        {deal.alternate.map((id) => {
          const [name, role, description, art] = modifiers[id];
          return (
            <li key={id}>
              <span className={s.art} style={illustration('MOD-' + art)} aria-hidden />
              <div>
                <b>{name}</b> ·{' '}
                <em>
                  {role}
                  {deal.original.includes(id) ? ' · Both deals' : ''}
                </em>
                <p>{description}</p>
              </div>
            </li>
          );
        })}
      </ul>
      {combos(deal.alternate).map((combo) => (
        <p key={combo.id} className={s.combo}>
          <b>{combo.name}</b> · {combo.pair.map((id) => modifiers[id][0]).join(' + ')}
          <br />
          {combo.desc}
        </p>
      ))}
      <footer>
        {!deal.paid && (
          <span>
            <Wheat size={17} aria-hidden />
            {run.crumbs} crumbs ·{' '}
            {deal.affordable
              ? run.crumbs - deal.price + ' left after purchase'
              : deal.price - run.crumbs + ' more needed'}
          </span>
        )}
        <button
          type="button"
          className={base.gold}
          disabled={!deal.affordable}
          onClick={() => {
            playCardFlip();
            commit(buyEncore(run));
          }}
        >
          {deal.paid ? 'Retry with Encore' : 'Unlock & retry · ' + deal.price + ' crumbs'}
        </button>
        <button type="button" onClick={close}>
          Back to review
        </button>
      </footer>
    </dialog>
  );
}

function FinalBoard({
  battle: b,
  settings,
  paused,
}: Pick<Props, 'settings' | 'paused'> & { battle: Battle }) {
  const deaths = b.deaths ?? [];
  const latest = decisiveLoss(b) ?? deaths.filter((d) => !d.enemy).at(-1);
  const [current, select] = useState(latest ?? deaths.at(-1));
  const [where, pick] = useState<number | null>(current?.at ?? null);
  const log = useRef<HTMLDivElement>(null);
  const showReason = useRef(false);
  useLayoutEffect(() => {
    if (!showReason.current) return;
    showReason.current = false;
    log.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  });
  const trigger = current && blastOrigin(b, current);
  const index = current ? deaths.indexOf(current) : -1;
  const change = (step: number) => {
    const event = deaths[(index + step + deaths.length) % deaths.length];
    playClick();
    showReason.current = true;
    select(event);
    pick(event.at);
  };
  const occupant = b.units.find((u) => u.at === where);
  const tile =
    where === null
      ? ''
      : [
          occupant ? label(b, occupant) : square(b, where),
          objectiveHint(b, where),
          b.bread.includes(where) ? 'Bread' : b.terrain[where],
        ]
          .filter(Boolean)
          .join(' · ');
  return (
    <section className={s.table} aria-label="Final position">
      <small>
        {trigger
          ? 'Tap the flame on ' + square(b, trigger.at) + ' to trace the blast'
          : 'Final position · Tap a square to inspect'}
      </small>
      <div className={s.board}>
        <Suspense fallback={<span>Loading the final position…</span>}>
          <Arena
            review
            blastStart={trigger?.at}
            battle={b}
            selected={where}
            legal={[]}
            settings={settings}
            paused={paused}
            tilt={49}
            onPick={(at) => {
              showReason.current = true;
              pick(at);
              select(trigger?.at === at ? trigger : deaths.filter((d) => d.at === at).at(-1));
              playClick();
            }}
          />
        </Suspense>
      </div>
      <div className={s.log} ref={log}>
        {!!deaths.length && (
          <button type="button" aria-label="Earlier capture" onClick={() => change(index < 0 ? 0 : -1)}>
            <ArrowLeft aria-hidden />
          </button>
        )}
        <div role="status">
          {current ? (
            <>
              <b>
                Turn {current.turn} · {current.enemy ? 'Rival' : 'Your'} {current.target} on{' '}
                {square(b, current.at)}
              </b>
              <p>
                {current.source} · {current.reason}
              </p>
            </>
          ) : (
            <p>{tile || 'Select a piece to see where it finished.'}</p>
          )}
        </div>
        {!!deaths.length && (
          <button type="button" aria-label="Later capture" onClick={() => change(1)}>
            <ArrowRight aria-hidden />
          </button>
        )}
      </div>
    </section>
  );
}

export default function FlightReview({ run, settings, paused, commit, restart, back }: Props) {
  const [show, preview] = useState(false);
  const b = run.battle!;
  const retry = run.phase === 'lost';
  const canRoute = retry && route(run)[run.step].length > 1;
  const guide = mission(b);
  const blow = finalBlow(b);
  const deal = encoreOffer(run);
  const boss = b.spec.goal === 'boss';
  const wager = run.receipt.includes('Wager');
  return (
    <section className={s.review} aria-labelledby="loss-heading">
      {show && deal && <Deal run={run} deal={deal} close={() => preview(false)} commit={commit} />}
      <div className={s.report}>
        <small>
          {boss && run.mode === 'campaign' ? stop(run).title : goals[b.spec.goal][0]} · Turn{' '}
          {blow?.event.turn ?? Math.min(b.turn, b.limit)}
        </small>
        <h1 id="loss-heading">{retry ? 'Table lost' : 'Run over'}</h1>
        <p className={s.cause}>{blow?.cause ?? defeatReason(b)}</p>
        <div className={s.tally}>
          <span>
            <Heart size={18} aria-hidden />
            {run.life} {run.life === 1 ? 'life' : 'lives'} left
          </span>
          <span>{guide.status}</span>
          {wager && <span>{run.receipt}</span>}
        </div>
        <div className={s.tip}>
          <small>{blow ? 'Last hit · ' + blow.event.reason.split(' · ').at(-1) : guide.caption}</small>
          <p>{blow ? lesson(blow.event.reason) : (escortReview(b) ?? guide.lesson)}</p>
        </div>
        <div className={s.actions}>
          {retry ? (
            <>
              <button type="button" className={base.gold} onClick={() => commit(launch(run))}>
                <RotateCcw size={17} aria-hidden />
                Retry
              </button>
              <button
                type="button"
                onClick={() => commit({ ...run, phase: 'map', battle: undefined, wager: false })}
              >
                {canRoute ? 'Change route' : 'Review approach'}
              </button>
              {deal && (
                <button
                  type="button"
                  className={s.preview}
                  onClick={() => {
                    playCardFlip();
                    preview(true);
                  }}
                >
                  <Layers size={18} aria-hidden />
                  Preview Encore · {deal.paid ? 'Unlocked' : deal.price + ' crumbs'}
                </button>
              )}
            </>
          ) : (
            <>
              {restart && (
                <button type="button" className={base.gold} onClick={restart}>
                  Restart district
                </button>
              )}
              <button type="button" onClick={back}>
                Run menu
              </button>
            </>
          )}
        </div>
        {retry && (
          <p className={s.note}>
            Retry is free. Pick three again from the original deal. {wager ? 'Your wager has ended.' : ''}
            {b.spec.courierCharge ? ' The courier charge was for one attempt.' : ''}
          </p>
        )}
      </div>
      <FinalBoard battle={b} settings={settings} paused={paused || show} />
    </section>
  );
}
