import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Ticket, X } from 'lucide-react';
import { illustration } from '../../ModCard/illustration';
import { playClick } from '../../../sound';
import { courierPrice, district, type Meta, type Run } from '../campaign';
import { canChangeDeal } from '../encore';
import { combos, modifiers, offer, type Exchange, type Rule } from '../hand';
import { atPress, counter, orders, press, takeTicket, washCost } from '../laundry';
import { stitch } from './Tide';
import s from './Counter.module.css';

/** The ticket sits outside ordinary merchandise so the answer to a letter
 * can never accidentally fire when the player takes it. */
export function Counter({ r, meta, commit }: { r: Run; meta: Meta; commit: (r: Run, m: Meta) => void }) {
  const state = counter(r);
  if (!state) return null;
  return (
    <div className={s.counter} data-ticket={state}>
      <div className={s.stamp} aria-hidden>
        <Ticket size={25} />
      </div>
      <div role="status">
        <b>
          {state === 'open'
            ? 'Night laundry'
            : state === 'used'
              ? 'Ticket punched'
              : 'Ticket in your Journal'}
        </b>
        <span>
          {state === 'used'
            ? 'One exchange per district.'
            : `Swap a draft card in this district for ${washCost(r)} crumbs. Pay only when you swap.`}
        </span>
      </div>
      {state === 'open' && (
        <button
          type="button"
          onClick={() => {
            stitch('ticket', r.chapter - 2);
            commit(...takeTicket(r, meta));
          }}
        >
          Take free ticket
        </button>
      )}
    </div>
  );
}

function Swatch({ id, picked, after = false }: { id: Rule; picked: boolean; after?: boolean }) {
  const [title, role, text, art] = modifiers[id];
  return (
    <section className={s.swatch} data-enter={after}>
      <i aria-hidden style={illustration('MOD-' + art)} />
      <div>
        <small>
          {after ? 'In' : 'Out'} · {role}
          {picked ? ' · Picked' : ''}
        </small>
        <b>{title}</b>
        <span>{text}</span>
      </div>
    </section>
  );
}

function Preview({
  r,
  choices,
  close,
  accept,
}: {
  r: Run;
  choices: Exchange[];
  close: () => void;
  accept: (x: Exchange) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [index, flip] = useState(0);
  const [armed, arm] = useState(false);
  const choice = choices[index];
  const [out, id] = choice;
  const cards = offer(r.battle!);
  const next = cards.map((card) => (card === out ? id : card));
  const picked = r.draft!.includes(out);
  const after = r.crumbs - washCost(r);
  const courier =
    r.battle!.spec.goal !== 'boss' && !r.winter?.chargedDistricts?.includes(district(r))
      ? courierPrice(r)
      : 0;
  const relief = 40 + 20 * r.chapter;
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => arm(true), 330);
    return () => clearTimeout(timer);
  }, [index]);
  const pair = combos(next).find((c) => c.pair.some((k) => k === id));
  const broken = combos(cards).find((c) => c.pair.some((k) => k === out));
  const previous = r.draft!.length === 3 && combos(r.draft!).some((c) => c.pair.some((k) => k === out));
  return (
    <dialog
      ref={ref}
      className={s.window}
      aria-labelledby="ticket-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className={s.top}>
        <div>
          <small>Night laundry · One use</small>
          <h2 id="ticket-title">Exchange a card</h2>
        </div>
        <button type="button" onClick={close} aria-label="Close exchange">
          <X />
        </button>
      </div>
      {choices.length > 1 && (
        <div className={s.samples} role="group" aria-label="Replacement cards">
          {choices.map(([from, to], i) => (
            <button
              key={from + to}
              aria-pressed={index === i}
              type="button"
              onClick={() => {
                if (index === i) return;
                arm(false);
                flip(i);
                stitch('dial', i);
              }}
            >
              {index === i && <Check aria-hidden size={16} />}
              {modifiers[to][0]}
            </button>
          ))}
        </div>
      )}
      <div className={s.compare} aria-live="polite" aria-atomic="true">
        <Swatch id={out} picked={picked} />
        <Swatch id={id} picked={picked} after />
        <div className={s.consequence}>
          {picked && <b>{modifiers[id][0]} takes the same picked slot. </b>}
          {broken && (
            <span data-warning>
              {previous ? 'Breaks your' : 'Removes'} {broken.name} combo.{' '}
            </span>
          )}
          {pair ? (
            <span>
              Pair with {modifiers[pair.pair.find((x) => x !== id)!][0]} for <b>{pair.name}</b>. {pair.desc}
            </span>
          ) : (
            <span>
              Keep{' '}
              {combos(next)
                .map((c) => c.name)
                .join(' and ')}{' '}
              available.
            </span>
          )}
        </div>
      </div>
      <div className={s.bill}>
        <b>
          {r.crumbs} crumbs <ArrowRight size={16} aria-label="leaves" />{' '}
          {after < 0 ? 0 - after + ' short' : after + ' left'}
        </b>
        {after >= 0 && after < relief + courier && (
          <span data-warning>
            {courier
              ? `Courier and district gift together cost ${courier + relief}.`
              : `The district gift costs ${relief}.`}
          </span>
        )}
        <span>
          This attempt only. {canChangeDeal(r) ? 'Locks this deal until your next attempt. ' : ''}No refunds.
        </span>
      </div>
      <div className={s.footer}>
        <button type="button" onClick={close}>
          Keep hand
        </button>
        <button type="button" disabled={!armed || after < 0} onClick={() => accept(choice)}>
          Swap for {washCost(r)}
        </button>
      </div>
    </dialog>
  );
}

export function LaundryDraft({ r, commit }: { r: Run; commit: (r: Run) => void }) {
  const [open, show] = useState(false);
  if (!atPress(r)) return null;
  const current = r.battle!.restitch;
  const choices = orders(r);
  if (!choices.length && !current) return null;
  return (
    <div className={s.service}>
      {current ? (
        <span role="status">
          <Check size={16} aria-hidden /> {modifiers[current[1]][0]} in · {washCost(r)} crumbs spent
        </span>
      ) : (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => {
            playClick();
            show(true);
          }}
        >
          <Ticket aria-hidden size={18} /> Preview swap · {washCost(r)} crumbs
        </button>
      )}
      {open && choices.length > 0 && (
        <Preview
          r={r}
          choices={choices}
          close={() => {
            playClick();
            show(false);
          }}
          accept={(order) => {
            const revised = press(r, order);
            if (revised === r) return;
            stitch('wash', r.chapter - 2);
            show(false);
            commit(revised);
          }}
        />
      )}
    </div>
  );
}
