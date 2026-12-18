import { PiecePortrait } from './PiecePortrait';
import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Lock, Package, Users } from 'lucide-react';
import type { AppSettings } from '../../settings';
import { useModalSheet } from '../../a11y/useModalSheet';
import {
  canUpgrade,
  mutate,
  canCleanse,
  cleanse,
  cleanseCost,
  evolve,
  type Run,
  type Meta,
} from './campaign';
import { cards, cursed, evolutions, mutations, relics, traits } from './lore';
import { CampaignStatus } from './Library';
import { SigilIcon } from './SigilBadge';
import { Treasure } from './Treasure';
import type { Sigil } from './sigils';
import type { Unit } from './types';
import { Drill } from './Drill';
import s from './Roost.module.css';
import f from './Flock.module.css';

type Props = { r: Run; meta: Meta; settings: AppSettings; set: (x: Run) => void; close: () => void };
function name(u: Unit) {
  const trait = u.mutation ?? u.evo;
  return trait ? traits[trait][0] : u.kind;
}
function Arsenal({ r, set }: Pick<Props, 'r' | 'set'>) {
  const [ask, confirm] = useState('');
  return (
    <section className={f.kit}>
      <h3>Supplies · {r.hand.length} / 5</h3>
      {!r.hand.length && <p>No supplies yet. Pick them up after a win or buy them at a shop.</p>}
      <div className={f.list}>
        {r.hand.map((k, i) => (
          <div key={i}>
            <Treasure id={k} />
            <span>
              <b>{cards[k][0]}</b>
              {cards[k][1]}
            </span>
          </div>
        ))}
      </div>
      <h3>Relics · {r.relics.length}</h3>
      {!r.relics.length && <p>Relics work automatically. Win one at a table or buy one on the route.</p>}
      {r.winter && r.relics.some((k) => cursed.includes(k)) && (
        <p>
          {r.winter.cleansedAt === r.chapter
            ? 'Cleansing used this chapter.'
            : 'Cleanse one curse per chapter between battles.'}{' '}
          · {r.crumbs} crumbs
        </p>
      )}
      <div className={f.list}>
        {r.relics.map((k) => (
          <div key={k}>
            <Treasure id={k} />
            <span>
              <b>
                {cursed.includes(k) ? 'Cursed · ' : ''}
                {relics[k][0]}
              </b>
              {relics[k][1]}
              {r.winter &&
                cursed.includes(k) &&
                (ask === k ? (
                  <div className={f.confirm}>
                    <button onClick={() => confirm('')}>Cancel</button>
                    <button
                      disabled={!canCleanse(r)}
                      onClick={() => {
                        set(cleanse(r, k));
                        confirm('');
                      }}
                    >
                      Remove · {cleanseCost} crumbs
                    </button>
                  </div>
                ) : (
                  <button disabled={!canCleanse(r)} onClick={() => confirm(k)}>
                    Cleanse · {cleanseCost} crumbs
                  </button>
                ))}
            </span>
          </div>
        ))}
      </div>
      {r.winter && <CampaignStatus r={r} />}
    </section>
  );
}

export function Flock({ r, meta, settings, set, close }: Props) {
  const panel = useModalSheet<HTMLElement>(true, close);
  const [id, pick] = useState((r.squad.find(canUpgrade) ?? r.squad[1] ?? r.squad[0]).id);
  const [kit, pack] = useState(false);
  const [selected, select] = useState('');
  const [learned, announce] = useState('');
  const active = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const p = r.squad.find((u) => u.id === id) ?? r.squad[0];
  const options = p.mutation ? [] : p.evo ? (mutations[p.evo] ?? []) : (evolutions[p.kind] ?? []);
  const ready = canUpgrade(p) && r.phase !== 'fight';
  const cap = p.evo ? 14 : 6;
  const n = r.mode === 'daily' ? 4 : 2 + Number(meta.feathers >= 12) + Number(meta.feathers >= 32);
  const option = options.includes(selected) ? selected : undefined;
  const preview = option ?? (learned && learned === (p.mutation ?? p.evo) ? undefined : options[0]);
  const study = preview ? (p.evo ? { ...p, mutation: preview } : { ...p, evo: preview }) : p;
  const locked = option && options.indexOf(option) >= n;
  const next = r.squad.find((u) => u.id !== id && canUpgrade(u));
  function choose(u: Unit) {
    pick(u.id);
    select('');
    announce('');
  }
  useLayoutEffect(() => {
    content.current?.scrollTo({ top: 0 });
    active.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [id, kit]);
  function learn() {
    if (!option || locked || !ready) return;
    const upgraded = p.evo ? mutate(r, id, option) : evolve(r, id, option);
    if (upgraded === r) return;
    set(upgraded);
    announce(option);
    select('');
  }
  return (
    <div className={s.shade}>
      <section className={f.panel} ref={panel} role="dialog" aria-modal="true" aria-label="Flock">
        <header>
          <h2>Your flock</h2>
          <button type="button" onClick={() => pack(!kit)}>
            {kit ? <Users size={17} aria-hidden /> : <Package size={17} aria-hidden />}
            {kit ? 'Training' : 'Inventory'}
          </button>
          <button onClick={close}>Done</button>
        </header>
        {!kit && (
          <nav className={f.members} aria-label="Flock members">
            {r.squad.map((u, i) => {
              const rest = r.injured.includes(u.id);
              const status = rest
                ? 'Resting'
                : canUpgrade(u)
                  ? 'Ready'
                  : evolutions[u.kind] && !u.mutation
                    ? u.xp + ' XP'
                    : 'Final form';
              return (
                <button
                  key={u.id}
                  ref={u.id === id ? active : undefined}
                  data-member={u.id}
                  aria-pressed={u.id === id}
                  data-ready={canUpgrade(u)}
                  onClick={() => choose(u)}
                >
                  <span aria-hidden>
                    <PiecePortrait unit={u} />
                  </span>
                  <span>
                    <b>{name(u)}</b>
                    <small>
                      #{i + 1} · {status}
                    </small>
                  </span>
                </button>
              );
            })}
          </nav>
        )}
        <div className={f.scroll} ref={content}>
          {kit ? (
            <Arsenal r={r} set={set} />
          ) : (
            <div className={f.split}>
              {study.evo ? (
                <Drill
                  unit={study}
                  settings={settings}
                  campaign={r.battle ? !!r.battle.spec.material : r.mode === 'campaign'}
                />
              ) : (
                <section className={f.standard}>
                  <span aria-hidden>
                    <PiecePortrait unit={p} />
                  </span>
                  <h3>{p.kind}</h3>
                  <p>
                    {p.kind === 'king'
                      ? 'One step in any direction. Keep your captain alive.'
                      : 'Slide any distance along a clear rank, file or diagonal.'}
                  </p>
                </section>
              )}
              <section className={f.training}>
                <div className={f.rank}>
                  <h3>
                    {p.kind} · {p.xp} XP
                  </h3>
                  <span>
                    {!options.length
                      ? 'Final form'
                      : (p.evo ? 'Mutation' : 'Evolution') +
                        (canUpgrade(p) ? ' ready' : ' at ' + cap + ' XP')}
                  </span>
                </div>
                {!!options.length && (
                  <progress
                    aria-label={p.evo ? 'Mutation' : 'Evolution'}
                    value={Math.min(p.xp, cap)}
                    max={cap}
                  />
                )}
                {r.injured.includes(id) && <p>Resting for one battle. This bird returns automatically.</p>}
                {[p.evo, p.mutation].map(
                  (k) =>
                    k && (
                      <div key={k} className={f.earned}>
                        <SigilIcon id={k as Sigil} />
                        <span>
                          <b>{traits[k][0]}</b> · {traits[k][1]}
                        </span>
                      </div>
                    ),
                )}
                {!!options.length ? (
                  <div className={f.options}>
                    {options.map((key, i) => (
                      <button
                        type="button"
                        key={key}
                        data-trait={key}
                        data-preview={preview === key}
                        aria-pressed={option === key}
                        onClick={() => {
                          select(key);
                          announce('');
                        }}
                      >
                        <span>
                          <SigilIcon id={key as Sigil} />
                          <b>{traits[key][0]}</b>
                        </span>
                        {traits[key][1]}
                        {i >= n && (
                          <small>
                            <Lock size={13} aria-hidden /> {i === 2 ? 12 : 32} feathers
                          </small>
                        )}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p>This piece has reached its final form.</p>
                )}
                <p>Move or capture for XP · Evolve at 6 · Mutate at 14</p>
              </section>
            </div>
          )}
        </div>
        {!kit && (
          <footer>
            <span role="status">
              {learned ? (
                <>
                  <Check size={18} aria-hidden /> {traits[learned][0]} learned
                </>
              ) : locked ? (
                'Preview only · ' + meta.feathers + ' feathers earned'
              ) : r.phase === 'fight' ? (
                'Upgrade between battles.'
              ) : ready ? (
                option ? (
                  'Permanent for this run.'
                ) : (
                  'Choose an upgrade to preview it.'
                )
              ) : options.length ? (
                cap - p.xp + ' XP until the next upgrade.'
              ) : (
                'Training complete.'
              )}
            </span>
            {option && ready && !locked ? (
              <button className={s.gold} data-commit-trait={option} onClick={learn}>
                {p.evo ? 'Mutate' : 'Evolve'} · {traits[option][0]}
                <ArrowRight size={17} aria-hidden />
              </button>
            ) : next && (!ready || learned) && r.phase !== 'fight' ? (
              <button onClick={() => choose(next)}>
                Next ready <ArrowRight size={17} aria-hidden />
              </button>
            ) : null}
          </footer>
        )}
      </section>
    </div>
  );
}
