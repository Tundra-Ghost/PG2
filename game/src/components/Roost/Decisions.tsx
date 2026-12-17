import { LightRoute } from './LightTable';
import { useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  Bird,
  Check,
  Crown,
  Flame,
  Handshake,
  Hourglass,
  LockKeyhole,
  Route,
  Sparkles,
} from 'lucide-react';
import { choices, decide, finale, type GateChoice, type Meta, type Run } from './campaign';
import { districtStyle } from './ArenaArt';
import { districts } from './lore';
import { Portrait } from './Cast';
import { playCardFlip, playClick } from '../../sound';
import s from './Roost.module.css';
import w from './Winter.module.css';

const signs = [Bird, Crown, Handshake, Flame, Hourglass];
const horizons = [0, 5, 7, 4, 9];

function Road({ option, selected, pick }: { option: GateChoice; selected: boolean; pick: () => void }) {
  const { district, verdict, secret, blocked, title, detail } = option;
  const zone = district ?? horizons[verdict!];
  const Icon = verdict !== undefined ? signs[verdict] : secret ? Sparkles : Route;
  return (
    <button
      type="button"
      className={w.road}
      disabled={!!blocked}
      aria-pressed={selected}
      data-secret={secret}
      onClick={pick}
    >
      <span aria-hidden="true" className={w.pane} style={districtStyle(zone)}>
        {district !== undefined && (
          <span className={w.face}>
            <Portrait id={district + 8} />
          </span>
        )}
        <span className={w.medal}>{blocked ? <LockKeyhole /> : selected ? <Check /> : <Icon />}</span>
      </span>
      <span className={w.blurb}>
        <small>
          {verdict !== undefined ? 'Ending 0' + (1 + verdict) : secret ? 'Secret · 3 battles' : 'Main route'}
        </small>
        <b>{title}</b>
        {district !== undefined && <em>{districts[district][1]}</em>}
        <span>{detail}</span>
        {blocked && (
          <strong>
            <LockKeyhole size={14} aria-hidden />
            {blocked}
          </strong>
        )}
      </span>
    </button>
  );
}

export function Decisions({ r, meta, commit }: { r: Run; meta: Meta; commit: (r: Run, meta?: Meta) => void }) {
  const [id, select] = useState('');
  const list = choices(r);
  const winter = r.winter!;
  const council = winter.council;
  const fork = list.filter((c) => !c.secret).length === 2;
  const choice = list.find((c) => c.id === id);
  const title = council
    ? 'Who holds the keys?'
    : fork
      ? 'Choose your path'
      : finale(r)
        ? 'The last gate'
        : 'A hidden passage';
  const subtitle = council
    ? 'This decision seals the fate of the city.'
    : finale(r)
      ? 'The secret routes close when you face the Black Crown.'
      : fork
        ? 'Take one main route. The other closes for this run.'
        : 'Take a detour now or come back at the next gate.';
  return (
    <section className={w.crossing} aria-label={title}>
      <header className={s.brand}>
        <small>The Winter Crown ◆ {council ? 'Council of flocks' : 'District ' + (r.chapter + 1) + ' / 6'}</small>
        <h1>{title}</h1>
      </header>
      <p>
        {subtitle} {fork && list.some((c) => c.secret) && 'Secret detours return here.'}
      </p>
      {council && <LightRoute r={r} council />}
      <div className={w.roads} style={{ '--count': list.length } as CSSProperties}>
        {list.map((c) => (
          <Road
            key={c.id}
            option={c}
            selected={id === c.id}
            pick={() => {
              playClick();
              select(c.id);
            }}
          />
        ))}
      </div>
      <div className={w.seal}>
        <button
          type="button"
          className={s.gold}
          disabled={!choice}
          onClick={() => {
            if (!choice) return;
            playCardFlip();
            commit(...decide(r, meta, choice.id));
          }}
        >
          {choice
            ? (council ? 'Seal · ' : choice.secret ? 'Detour · ' : 'Enter · ') + choice.title
            : 'Select a ' + (council ? 'fate' : 'route')}{' '}
          <ArrowRight size={19} aria-hidden />
        </button>
      </div>
    </section>
  );
}
