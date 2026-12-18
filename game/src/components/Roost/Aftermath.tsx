import { Corner, type Invite } from '../Arcana/Corner';
import { showBriefing } from './showBriefing';
import { Counter } from './laundry/Counter';
import { Signal } from '../Radio/Signal';
import { LightTable, reliefReview } from './LightTable';
import { lightDistrict, projectOffer } from './winterLights';
import { PiecePortrait } from './PiecePortrait';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Feather, Sparkles, TriangleAlert, Wheat } from 'lucide-react';
import { playCardFlip, playClick } from '../../sound';
import { roostCue } from './audio';
import {
  canUpgrade,
  courierPrice,
  deals,
  district,
  next,
  note,
  relicShelf,
  stop,
  trade,
  type Deal,
  type Meta,
  type Run,
} from './campaign';
import { districts, stops } from './lore';
import { Recap } from './Recap';
import { sigils } from './sigils';
import { Treasure } from './Treasure';
import { battleGains, growth, reviewOffer, unitName, type Preview } from './aftermathView';
import s from './Aftermath.module.css';

type Props = {
  onOpen: Invite;
  calm: boolean;
  r: Run;
  meta: Meta;
  focus: string;
  inspect: (id: string) => void;
  inventory: () => void;
  commit: (run: Run, meta?: Meta) => void;
};

function Units({ r, focus, inspect }: Pick<Props, 'r' | 'focus' | 'inspect'>) {
  const rewards = r.phase === 'loot';
  return (
    <div className={s.units}>
      {battleGains(r).map(({ unit, earned, prior }) => {
        const ready = canUpgrade(unit);
        const progress = growth(unit);
        const line = (
          <>
            <span className={s.piece} aria-hidden="true">
              <PiecePortrait unit={unit} size="1.32em" />
            </span>
            <span className={s.record}>
              <b>{unitName(unit, r.squad)}</b>
              <span>
                {earned > 0 && prior + ' → '}
                {unit.xp} XP{earned > 0 && <em> +{earned}</em>}
              </span>
              {!progress && <span>{unit.mutation ? 'Fully trained' : 'No upgrade path'}</span>}
              {progress && (
                <span className={s.track}>
                  <i style={{ width: Math.min(100, (100 * unit.xp) / progress.goal) + '%' }} />
                </span>
              )}
              {progress && (
                <span>
                  {ready
                    ? '✦ ' + progress.stage + ' ready'
                    : progress.remaining + ' XP to ' + progress.stage.toLowerCase()}
                </span>
              )}
              {r.injured.includes(unit.id) && <span className={s.rest}>Resting</span>}
            </span>
          </>
        );
        return rewards ? (
          <div className={s.unit} key={unit.id} data-ready={ready}>
            {line}
          </div>
        ) : (
          <button
            className={s.unit}
            key={unit.id}
            aria-pressed={focus === unit.id}
            onClick={() => {
              playClick();
              inspect(unit.id);
            }}
          >
            {line}
          </button>
        );
      })}
    </div>
  );
}

function Confirm({
  deal,
  review,
  cancel,
  confirm,
}: {
  deal?: Deal;
  review: Preview;
  cancel: () => void;
  confirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // On short screens the confirmation can sit under the original tap.
  // Keep a fast second tap from accepting a sacrifice, wager or skip.
  const [armed, arm] = useState(false);
  useEffect(() => {
    const dialog = ref.current!;
    showBriefing(dialog);
    const timer = window.setTimeout(() => arm(true), 360);
    return () => {
      window.clearTimeout(timer);
      dialog.close();
    };
  }, []);
  return (
    <dialog ref={ref} className={s.dialog} aria-labelledby="offer-title" onCancel={cancel}>
      <div className={s.review}>
        {deal && (
          <div className={s.emblem}>
            <Treasure id={deal.art ?? deal.id} />
          </div>
        )}
        <small>{review.type}</small>
        <h2 id="offer-title">{deal?.title ?? review.action + '?'}</h2>
        {deal && <p>{deal.desc}</p>}
        {review.details.length > 0 && (
          <div className={s.deltas}>
            {review.details.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </div>
        )}
        {review.warning && (
          <p className={s.warning}>
            <TriangleAlert size={19} /> {review.warning}
          </p>
        )}
        <div className={s.actions}>
          <button onClick={cancel}>Cancel</button>
          <button className={s.gold} disabled={!armed} onClick={confirm}>
            {review.action} <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </dialog>
  );
}

export function Aftermath({ onOpen, calm, r, meta, focus, inspect, inventory, commit }: Props) {
  const [selected, select] = useState<string>();
  const node = stop(r);
  const loot = r.phase === 'loot';
  const offers = deals(r, focus);
  const shelf = relicShelf(r);
  const reserve = r.winter?.marketVersion === 2 && !r.winter.chargedDistricts?.includes(district(r));
  const recurring = !loot && !['mystery', 'statue'].includes(node.kind);
  const paidRelic = !!shelf && offers.some((d) => reviewOffer(r, d).type === 'Relic');
  const remaining = offers.filter((d) => !d.blocked && d.cost <= r.crumbs).length;
  const active = offers.find((d) => d.id === selected);
  const leaving = selected === 'skip';
  const ready = r.squad.filter(canUpgrade).length;
  const xp = battleGains(r).reduce((sum, g) => sum + g.earned, 0);
  const targets = offers.some((d) => ['trade', 'retire', 'train'].includes(d.id));
  const project = projectOffer(r);
  const opportunity = project && !project.paid && project.after >= 0;
  const final = project?.final;
  const leaveLabel = final ? 'Take the keys' : loot ? 'Skip reward' : 'Leave';
  const event = node.kind === 'mystery';
  const subtitle = loot ? 'Victory · ' + node.title : districts[district(r)][0];
  const story = !loot && (note(r) || stops[node.kind as keyof typeof stops]?.[1]);
  const skippable = offers.some((d) => !d.blocked && d.cost <= r.crumbs);
  const sending = selected === 'light' && opportunity;
  const review: Preview = sending
    ? reliefReview(r, project!)
    : active
      ? reviewOffer(r, active)
      : {
          type: final ? 'Council of flocks' : node.title,
          action: leaveLabel,
          details: [],
          warning: final
            ? 'You can choose any ending you earned. The city needs no payment to move on.'
            : loot
              ? 'You keep your winnings and XP, but the unclaimed reward will be lost.'
              : 'The remaining offers disappear when you move on.',
        };
  if (opportunity && !sending) review.details.push('Leaving now closes ' + project!.title + ' for this run.');
  function finish() {
    select(undefined);
    if (sending) {
      const [paid, updated] = lightDistrict(r, meta);
      if (paid !== r) {
        roostCue('lantern');
        commit(paid, updated);
      }
    } else if (leaving) {
      playClick();
      commit(next(r));
    } else if (active) {
      if (!(active.id in sigils) || active.id === 'train') roostCue('buy');
      commit(...trade(r, meta, focus, active.id));
    }
  }
  return (
    <section className={s.page}>
      <header className={s.title}>
        <small>{subtitle}</small>
        <h1>{final ? 'The Crown has fallen' : loot ? 'Table freed' : node.title}</h1>
        {final && (
          <p>
            The last fight is over. Take the keys to the council and decide who controls the winter store.
          </p>
        )}
        {story && <p>{story}</p>}
        {loot && r.battle && <Corner key={r.battle.spec.seed} battle={r.battle} onOpen={onOpen} calm={calm} />}
      </header>
      {loot && r.battle && <Signal key={r.battle.spec.seed} battle={r.battle} />}
      {r.receipt && (
        <p key={r.receipt} className={s.receipt} role="status">
          <Check size={18} /> {r.receipt}
        </p>
      )}
      {loot && r.battle && (
        <div className={s.report}>
          <details>
            <summary>
              <span>
                <Feather size={17} /> Flock XP <b>+{xp}</b>
              </span>
              <span>{r.battle.kills} taken</span>
              <span>
                {ready ? '✦ ' + ready + ' ready' : 'Progress'} <ChevronDown size={18} />
              </span>
            </summary>
            <Units r={r} focus={focus} inspect={inspect} />
          </details>
          <Recap b={r.battle} inline />
        </div>
      )}
      {project && (
        <LightTable
          r={r}
          offer={project}
          review={() => {
            playCardFlip();
            select('light');
          }}
        />
      )}
      <Counter r={r} meta={meta} commit={commit} />
      {targets && (
        <div className={s.targets}>
          <small>
            {node.kind === 'nest'
              ? 'Choose a trainee'
              : node.kind === 'statue'
                ? 'Choose an offering'
                : 'Choose a bird to retire'}
          </small>
          <Units r={r} focus={focus} inspect={inspect} />
        </div>
      )}
      {final ? null : !offers.length ? (
        <p className={s.empty}>{event ? 'Your reply has been sent.' : 'Everything here is settled.'}</p>
      ) : (
        <>
          <div className={s.rule}>
            <small>
              {loot
                ? 'Choose one reward'
                : event
                  ? 'Choose one reply'
                  : recurring
                    ? 'Multiple purchases allowed'
                    : 'Review an offer'}
            </small>
          </div>
          {recurring && (
            <div className={s.shelf} role="status">
              <span>
                <Wheat size={16} aria-hidden />
                {r.crumbs} crumbs · {remaining} available now
              </span>
              {reserve && <span>Bell courier at boss · {courierPrice(r)} crumbs</span>}
              {shelf && (
                <span>
                  {!paidRelic
                    ? 'Paid relics sold out'
                    : shelf.bought
                      ? 'Final paid relic · ' + shelf.price + ' crumbs'
                      : 'Second paid relic · ' + shelf.second + ' crumbs'}
                </span>
              )}
            </div>
          )}
          <div className={s.cards} data-count={offers.length}>
            {offers.map((deal) => {
              const { type } = reviewOffer(r, deal);
              const short = deal.cost - r.crumbs;
              const blocked = deal.blocked || (short > 0 ? short + ' crumbs short' : '');
              return (
                <button
                  key={deal.id}
                  className={s.card}
                  data-risk={type === 'Cursed relic' || type === 'Sacrifice' || type === 'Feud'}
                  disabled={!!blocked}
                  aria-haspopup="dialog"
                  onClick={() => {
                    playCardFlip();
                    select(deal.id);
                  }}
                >
                  <span className={s.emblem}>
                    <Treasure id={deal.art ?? deal.id} />
                  </span>
                  <span className={s.copy}>
                    <small>{type}</small>
                    <strong>{deal.title}</strong>
                    <span>{deal.desc}</span>
                  </span>
                  <span className={s.price}>
                    {deal.cost > 0 && (
                      <span>
                        <Wheat size={16} aria-label="Crumbs" />
                        {deal.cost} ·
                      </span>
                    )}
                    {blocked ||
                      (deal.cost || deal.id === 'swap'
                        ? 'Review'
                        : loot
                          ? 'Claim'
                          : deal.id === 'trade'
                            ? 'Sacrifice'
                            : event || deal.id === 'retire'
                              ? 'Review'
                              : 'Free')}
                    {!blocked && <ArrowRight size={17} />}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
      <footer className={s.actions}>
        {!final && (
          <button onClick={inventory}>
            <Sparkles size={16} />
            {ready ? 'Upgrade a piece' : 'Review flock'}
          </button>
        )}
        <button
          className={final ? s.gold : undefined}
          onClick={() => {
            playClick();
            if (final && !opportunity) commit(next(r));
            else if (loot || (skippable && (!r.spent.length || offers.some((d) => !d.cost && !d.blocked))))
              select('skip');
            else commit(next(r));
          }}
        >
          {recurring && remaining && r.spent.length ? 'Finish here' : leaveLabel} <ArrowRight size={16} />
        </button>
      </footer>
      {(leaving || active || sending) && (
        <Confirm
          deal={active}
          review={review}
          cancel={() => {
            playClick();
            select(undefined);
          }}
          confirm={finish}
        />
      )}
    </section>
  );
}
