import { Door } from '../Lantern/Door';
import { LampDesk, Check, Mail } from 'lucide-react';
import { courierPrice, type Run } from './campaign';
import { districts } from './lore';
import { projects, projectOffer } from './winterLights';
import { Skyline } from './Skyline';
import s from './LightTable.module.css';

type Project = NonNullable<ReturnType<typeof projectOffer>>;

export function reliefReview(r: Run, offer: Project) {
  const details = [
    'Wallet · ' + r.crumbs + ' → ' + offer.after + ' crumbs',
    'Light ' + districts[offer.id][0] + ' and keep a letter in your Journal.',
  ];
  if (!offer.final) {
    const reserve = courierPrice({ ...r, chapter: r.chapter + 1 });
    details.push(
      'Next boss courier · ' +
        reserve +
        ' crumbs · ' +
        (offer.after < reserve ? 'earn ' + (reserve - offer.after) + ' more' : 'covered'),
    );
    details.push('You can still choose a reward.');
  }
  return {
    type: offer.title,
    action: 'Send ' + offer.cost + ' crumbs',
    details,
    warning: 'This gift affects the story only. It cannot be refunded.',
  };
}

export function LightTable({ r, offer, review }: { r: Run; offer: Project; review: () => void }) {
  const w = r.winter!;
  const lights = w.lights!;
  return (
    <section className={s.table} data-relief={offer.id} aria-label="Winter relief">
      <div className={s.city}>
        <Skyline route={w.route} lit={lights} spark={offer.paid ? undefined : offer.id} />
        <small>Winter lights · {lights.length} of 6</small>
      </div>
      <div className={s.letter} aria-live="polite">
        <h3>{offer.title}</h3>
        {offer.paid ? (
          <>
            <p>“{offer.letter}”</p>
            <span>
              <Mail size={16} aria-hidden />
              {offer.witness}
            </span>
            <small>
              <Check size={16} aria-hidden />−{offer.cost} crumbs · Letter saved
            </small>
          </>
        ) : (
          <>
            <p>{offer.request}</p>
            <span>Optional · Lights the district and unlocks a letter.</span>
            <button type="button" onClick={review} disabled={offer.after < 0} aria-haspopup="dialog">
              <LampDesk size={18} aria-hidden />
              Light the table · {offer.cost} crumbs {offer.after < 0 ? ' · ' + -offer.after + ' short' : ''}
            </button>
          </>
        )}
      </div>
    </section>
  );
}

function Mailbag({ lit }: { lit: number[] }) {
  return (
    <div className={s.bag}>
      {lit.map((id) => {
        const card = projects[id];
        if (!card) return null;
        return (
          <blockquote key={id}>
            <small>
              {districts[id][0]} · {card.title}
            </small>
            <p>“{card.letter}”</p>
            <b>{card.witness}</b>
          </blockquote>
        );
      })}
    </div>
  );
}

export function LightRoute({ r, council = false }: { r: Run; council?: boolean }) {
  const w = r.winter;
  if (!w?.lights?.length) return null;
  return (
    <details className={s.route} data-council={council}>
      <summary>
        <span>
          <Mail size={16} aria-hidden /> {council ? 'Lit districts' : 'Winter lights'} · {w.lights.length} / 6
        </span>
        <Skyline route={w.route} lit={w.lights} />
      </summary>
      <Mailbag lit={w.lights} />
    </details>
  );
}

const all = [0, 1, 6, 2, 3, 7, 4, 5];
export function LightArchive({ lit = [], journal = false }: { lit?: number[]; journal?: boolean }) {
  return (
    <>
      <p>
        After a district boss, spend spare crumbs to feed the neighborhood. Letters stay here and in your Journal across runs.
        Take both paths through the city to find all eight.
      </p>
      <Skyline route={all} lit={lit} />
      {journal && <Door letters={lit} />}
      <Mailbag lit={all.filter((id) => lit.includes(id))} />
    </>
  );
}
