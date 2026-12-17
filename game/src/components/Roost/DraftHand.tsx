import { useState, type CSSProperties } from 'react';
import { Check, ArrowRight } from 'lucide-react';
import { illustration } from '../ModCard/illustration';
import { playCardFlip, playClick } from '../../sound';
import { type Run } from './campaign';
import { type Battle } from './types';
import { combos, chooseRule, lockHand, modifiers, offer } from './hand';
import { playSigils } from './SigilAudio';
import { SigilIcon } from './SigilBadge';
import { sigils } from './sigils';
import s from './DraftHand.module.css';

export function DraftHand({ r, commit }: { r: Run; commit: (run: Run) => void }) {
  const b = r.battle!,
    options = offer(b),
    picked = r.draft!.filter((id) => options.includes(id)),
    full = picked.length === 3;
  const hp =
    b.units.find((u) => u.id === b.leader)!.hp +
    Number(picked.includes('escort')) -
    Number(picked.includes('contract'));
  const turns =
    b.limit +
    (Number(picked.includes('overtime')) - 2 * Number(picked.includes('rush'))) *
      (b.spec.goal === 'survive' ? -1 : 1);
  const [focus, inspect] = useState<string>();
  const linked = combos(b.handVersion === 2 ? options : []);
  const activeCombo = combos(b.handVersion === 2 ? picked : [])[0];
  const preview =
    activeCombo ??
    linked.find((c) => c.id === focus) ??
    linked.find((c) => c.pair.some((id) => picked.includes(id))) ??
    linked[0];
  return (
    <section className={s.draft} aria-label="Modifier draft">
      <header>
        <small>
          {b.w} × {b.h} · {turns} {b.spec.goal === 'survive' ? 'waves' : 'turns'} · Leader {hp} HP · Chaos{' '}
          {Math.max(b.meter, picked.includes('pressure') ? 24 : 0)}%
        </small>
        <h1>Draft your hand</h1>
        <p>{b.objective}</p>
      </header>
      <div className={s.deck}>
        {options.map((id, i) => {
          const [name, role, desc, art, family] = modifiers[id];
          const active = picked.includes(id);
          const linkedCombo = linked.find((c) => c.pair.some((x) => x === id));
          return (
            <button
              key={id}
              data-rule={id}
              onPointerEnter={() => inspect(linkedCombo?.id)}
              onFocus={() => inspect(linkedCombo?.id)}
              title={linkedCombo?.desc}
              data-linked={linkedCombo?.id === preview?.id}
              aria-pressed={active}
              disabled={full && !active}
              className={s.card}
              style={{ '--accent': sigils[id].color, '--i': i } as CSSProperties}
              onClick={() => {
                if (active) playClick();
                else
                  playSigils([
                    id,
                    ...combos(b.handVersion === 2 ? [...picked, id] : [])
                      .filter((c) => c.pair.some((k) => k === id))
                      .map((c) => c.id),
                  ]);
                commit(chooseRule(r, id));
              }}
            >
              <span className={s.art} style={illustration('MOD-' + art)}>
                <span>{active ? <Check /> : <SigilIcon id={id} />}</span>
              </span>
              <span className={s.copy}>
                <small>
                  {family} · {role}
                </small>
                <strong>{name}</strong>
                <span>{desc}</span>
                {linkedCombo && (
                  <em className={s.link}>
                    <SigilIcon id={linkedCombo.id} />
                    {linkedCombo.name}
                  </em>
                )}
              </span>
            </button>
          );
        })}
      </div>
      <footer>
        <div aria-live="polite">
          <b>{picked.length} / 3</b> · {full ? 'Tap to unpick' : 'Choose three of five'}
        </div>
        <span aria-live="polite">
          {!preview && 'Active for this encounter. Your relics stay equipped.'}
          {preview && (
            <>
              <b>
                {activeCombo ? 'Active' : full ? 'Optional pair' : 'Pair'} · {preview.name}
              </b>{' '}
              · {preview.desc}
            </>
          )}
        </span>
        <button
          disabled={!full}
          onClick={() => {
            playCardFlip();
            commit(lockHand(r));
          }}
        >
          Lock hand <ArrowRight size={18} />
        </button>
      </footer>
    </section>
  );
}
export function HandList({ b }: { b: Battle }) {
  if (!b.rules?.length) return null;
  return (
    <section className={s.list}>
      <h3>Active this fight</h3>
      {combos(b.handVersion === 2 ? b.rules : []).map(({ id, name, desc }) => (
        <div key={id}>
          <SigilIcon id={id} />
          <p>
            <b>{name}</b> · {desc}
          </p>
        </div>
      ))}
      {b.rules.map((id) => (
        <div key={id}>
          <SigilIcon id={id} />
          <p>
            <b>{modifiers[id][0]}</b> · {modifiers[id][2]}
          </p>
        </div>
      ))}
    </section>
  );
}
