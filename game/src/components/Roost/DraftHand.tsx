import { useAlbum } from '../Arcana/album';
import { escortPace } from './escort';
import { LaundryDraft } from './laundry/Counter';
import { canChangeDeal, changeDeal } from './encore';
import { useState, type CSSProperties } from 'react';
import { Check, ArrowRight, Clock3, Heart, Flame, Link2, Wheat, Feather } from 'lucide-react';
import { illustration } from '../ModCard/illustration';
import { playCardFlip, playClick } from '../../sound';
import { stop, type Run } from './campaign';
import { challenges } from './bonus';
import { type Battle } from './types';
import { combos, chooseRule, lockHand, modifiers, offer, type Rule } from './hand';
import { canScout, opening } from './formation';
import { Opening } from './Opening';
import { PracticeMission } from './Trials';
import { ScanEye } from 'lucide-react';
import type { AppSettings } from '../../settings';
import { playSigils } from './SigilAudio';
import { SigilIcon } from './SigilBadge';
import { sigils } from './sigils';
import s from './DraftHand.module.css';

// Show only the price that applies to this objective. In Stampede, paying
// with time means facing more waves, the reverse of the other objectives.
function effect(id: Rule, b: Battle) {
  const waves = b.spec.goal === 'survive';
  switch (id) {
    case 'contract':
      return (
        <>
          <b className={s.cost}>−1 leader HP</b> for <b>+12 crumbs</b> on victory.
        </>
      );
    case 'rush':
      return (
        <>
          <b className={s.cost}>{waves ? '+2 waves' : '−2 turns'}</b> for <b>+10 crumbs</b> on victory.
        </>
      );
    case 'escort':
      return <b>+1 leader HP</b>;
    case 'overtime':
      return <b>{waves ? 'Defend for one fewer wave.' : '+1 turn to finish this fight.'}</b>;
    case 'pressure':
      return (
        <>
          Start at <b className={s.cost}>24% chaos</b>. Get bread and charges sooner.
        </>
      );
    case 'frost':
      return (
        <>
          −5 chaos per action or pass. <b className={s.cost}>Later recharge.</b>
        </>
      );
    case 'fuse':
      return (
        <>
          First pawn to fall explodes. <b className={s.cost}>Hits allies too.</b>
        </>
      );
    case 'poison':
      return <>First hit pierces a shield or gives you a charge.</>;
    case 'payday':
      return (
        <>
          <b>+8 crumbs</b> for winning by turn 6.
        </>
      );
    case 'iron':
      return (
        <>
          <b>+12 crumbs</b> for winning with no losses.
        </>
      );
    default:
      return modifiers[id][2];
  }
}

function Change({ from, to, inverse = false }: { from: number; to: number; inverse?: boolean }) {
  if (from === to) return <strong>{from}</strong>;
  const beneficial = inverse ? to < from : to > from;
  return (
    <strong className={beneficial ? s.gain : s.cost}>
      <del>{from}</del> → <span key={to}>{to}</span>
    </strong>
  );
}

export function DraftHand({
  r,
  commit,
  settings,
  pauseForPractice,
}: {
  pauseForPractice: () => () => void;
  r: Run;
  settings: AppSettings;
  commit: (run: Run) => void;
}) {
  const b = r.battle!,
    options = offer(b),
    picked = r.draft!.filter((id) => options.includes(id)),
    full = picked.length === 3;
  // Evaluate the real opening, including relics and survival wave limits.
  const projected = opening(r, picked);
  const index = r.winter && stop(r).challenge;
  const bonus = index === undefined ? undefined : challenges[index];
  const objective = escortPace(projected)?.boxed
    ? 'King boxed in. Clear a lane to rank ' + b.h + '.'
    : b.objective;
  const [scouting, scout] = useState(false);
  const hp = (state: Battle) => state.units.find((u) => u.id === state.leader)!.hp;
  const survival = b.spec.goal === 'survive';
  // Only include guaranteed victory rewards. Other gambits depend on
  // when the fight ends, the number of survivors or the plays you make.
  const bounty = 12 * Number(picked.includes('contract')) + 10 * Number(picked.includes('rush'));
  const [focus, inspect] = useState<string>();
  const engravings = useAlbum();
  const linked = combos(b.handVersion === 2 ? options : []);
  const activeCombo = combos(b.handVersion === 2 ? picked : [])[0];
  const preview =
    activeCombo ??
    linked.find((c) => c.id === focus) ??
    [...picked]
      .reverse()
      .map((id) => linked.find((c) => c.pair.some((k) => k === id)))
      .find(Boolean) ??
    linked[0];
  const missing = preview?.pair.filter((k) => !picked.includes(k)).map((k) => modifiers[k][0]);
  const hint = full
    ? 'Tap to unpick'
    : picked.length
      ? 'Choose ' + (3 - picked.length) + ' more'
      : 'Choose three of five';
  return (
    <section className={s.draft} aria-label="Modifier draft">
      {scouting && (
        <Opening run={r} picks={picked} settings={settings} commit={commit} close={() => scout(false)} />
      )}
      <header>
        <div className={s.stats} aria-live="polite" aria-label="Opening conditions">
          {canScout(r) ? (
            <button
              className={s.scout}
              onClick={() => {
                playClick();
                scout(true);
              }}
              aria-haspopup="dialog"
            >
              <ScanEye aria-hidden /> {b.openingSwap ? 'Swap set' : 'Scout'}
            </button>
          ) : (
            <span>
              {b.w} × {b.h}
            </span>
          )}
          <span>
            <Clock3 aria-hidden />
            <Change from={b.limit} to={projected.limit} inverse={survival} /> {survival ? 'waves' : 'turns'}
          </span>
          <span>
            <Heart aria-hidden />
            <span className={s.leader}>Leader</span>
            <Change from={hp(b)} to={hp(projected)} /> HP
          </span>
          <span>
            <Flame aria-hidden />
            <Change from={b.meter} to={projected.meter} inverse />% chaos
          </span>
        </div>
        <h1>Draft your hand</h1>
        <PracticeMission objective={objective} goal={b.spec.goal} settings={settings} pause={pauseForPractice} />
        {bonus && (
          <div className={s.bounty}>
            <b className={s.payout}>
              Bonus · +{bonus.crumbs} <span>crumbs &amp;</span><Wheat size={14} aria-label="crumbs and" />
              {' '}3 <span>feathers</span><Feather size={14} aria-label="feathers" />
            </b>
            <span>
              {bonus.task}
              {bonus.noItems && ' Draft and powers allowed.'}
              {bonus.spare && ' Win by turn ' + (projected.limit - bonus.spare) + '.'}
            </span>
          </div>
        )}
        <LaundryDraft r={r} commit={commit} />
        {canChangeDeal(r) && (
          <div className={s.encore}>
            <span>
              {b.encore ? 'Encore' : 'Original'} deal · {picked.length ? 'Unpick to switch' : 'Both unlocked'}
            </span>
            <button
              type="button"
              disabled={!!picked.length}
              onClick={() => {
                inspect(undefined);
                playCardFlip();
                commit(changeDeal(r));
              }}
            >
              {b.encore ? 'Use original' : 'Use Encore'}
            </button>
          </div>
        )}
        {b.spec.courierCharge && <p className={s.delivery}>Bell courier delivered · +1 power charge</p>}
      </header>
      <div className={s.deck}>
        {options.map((id, i) => {
          const [name, role, , art, family] = modifiers[id];
          const active = picked.includes(id);
          const linkedCombo = linked.find((c) => c.pair.some((x) => x === id));
          const engraved = linkedCombo && engravings.has(linkedCombo.id);
          const partner = linkedCombo?.pair.find((k) => k !== id);
          const match = partner && picked.includes(partner);
          const ready = match && !active && !full;
          const comboLabel =
            linkedCombo && partner
              ? linkedCombo.name + ' with ' + modifiers[partner][0] + ' · ' + linkedCombo.desc + (engraved ? ' · Engraved in the Journal' : '')
              : undefined;
          return (
            <button
              key={id}
              data-rule={id}
              onPointerEnter={() => inspect(linkedCombo?.id)}
              onFocus={() => inspect(linkedCombo?.id)}
              title={comboLabel}
              aria-description={comboLabel}
              data-ready={!!ready}
              data-complete={!!match && active}
              data-linked={!!linkedCombo && linkedCombo.id === preview?.id}
              aria-pressed={active}
              disabled={full && !active}
              className={s.card}
              style={
                {
                  '--accent': sigils[id].color,
                  '--pair': linkedCombo === linked[0] ? '#7ce7e0' : '#d7afff',
                  '--i': i,
                } as CSSProperties
              }
              onClick={() => {
                inspect(linkedCombo?.id);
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
              <span className={s.art} data-engraved={engraved} aria-hidden>
                <SigilIcon id={id} />
                <i style={illustration('MOD-' + art)} />
                <span key={String(active)}>{active ? <Check aria-hidden /> : <SigilIcon id={id} />}</span>
              </span>
              <span className={s.copy}>
                <small>
                  {family} · {role}
                </small>
                <strong>{name}</strong>
                <span className={s.effect}>{effect(id, b)}</span>
                {linkedCombo && (
                  <em className={s.link}>
                    {match && active ? <Check aria-hidden /> : <Link2 aria-hidden />}
                    {ready ? 'Complete ' : ''}
                    {linkedCombo.name}
                    <span className={s.pips} aria-hidden>
                      <i data-lit={active || !!match} />
                      <i data-lit={active && !!match} />
                    </span>
                  </em>
                )}
              </span>
            </button>
          );
        })}
      </div>
      <footer>
        <div className={s.progress} aria-live="polite" aria-atomic="true">
          <span aria-hidden>
            {[0, 1, 2].map((n) => (
              <i key={n} data-lit={n < picked.length} />
            ))}
          </span>
          <b>{picked.length} / 3</b>
          {full && bounty ? (
            <span className={s.bounty}>
              <Wheat size={15} aria-hidden />+{bounty} on victory
            </span>
          ) : (
            hint
          )}
        </div>
        <div
          className={s.recipe}
          aria-live="polite"
          data-active={!!activeCombo}
          data-muted={full && !activeCombo}
          style={{ '--pair': preview === linked[0] ? '#7ce7e0' : '#d7afff' } as CSSProperties}
        >
          {preview && missing ? (
            <>
              <strong>
                <SigilIcon id={preview.id} />
                {activeCombo ? 'Active · ' : full ? 'Inactive · ' : ''}
                {preview.name}
              </strong>
              {!activeCombo && (
                <span>
                  {' '}
                  · {full ? 'Needs ' : missing.length === 1 ? 'Add ' : ''}
                  {missing.join(' + ')}
                </span>
              )}
              <div>{preview.desc}</div>
            </>
          ) : (
            'Active for this encounter. Your relics stay equipped.'
          )}
        </div>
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
