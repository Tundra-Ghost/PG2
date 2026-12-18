import { FilmPreference } from './FilmPreference';
import { LightArchive } from './LightTable';
import { NightLine } from './NightLine';
import { PiecePortrait } from './PiecePortrait';
import { districtStyle } from './ArenaArt';
import { challenges, destinies, rivals, rivalMemory, vault } from './winter';
import w from './Winter.module.css';
import { SigilIcon } from './SigilBadge';
import { useState } from 'react';
import { ArrowRight, BookOpen, Lock, Check, Bird, Handshake, Swords } from 'lucide-react';
import { cursed, districts, evolutions, mutations, goals, heroes, modes, relics, traits } from './lore';
import {
  dateKey,
  district,
  fresh,
  launch,
  type Meta,
  type Mode,
  type Run,
} from './campaign';
import type { Goal, Kind, Relic } from './types';
import { Treasure } from './Treasure';
import { Portrait, Performance } from './Cast';
import { cast } from './CastData';
import { heroSigils } from './sigils';
import { playSigils } from './SigilAudio';
import type { CSSProperties } from 'react';
import { Heart, Wheat, Clock3, Trophy, TriangleAlert } from 'lucide-react';
import c from './Captains.module.css';

import s from './Roost.module.css';

export const glyph: Record<Kind, string> = {
  king: '♚',
  pawn: '♟︎',
  knight: '♞',
  bishop: '♝',
  queen: '♛',
  rook: '♜',
};
const allRelics = Object.keys(relics) as Relic[];
const diff = ['Street', 'Rival', 'Ruthless', 'Black Crown'];
export const time = (seconds: number) => Math.floor(seconds / 3600) + 'h ' + (Math.floor(seconds / 60) % 60) + 'm';
function Recollection({ meta }: { meta: Meta }) {
  const id = meta.lastRival;
  if (id === undefined || !rivalMemory(meta, id)) return null;
  return (
    <p className={w.tip}>
      <b>{rivals[id].name}</b> · “{rivalMemory(meta, id)}”
    </p>
  );
}
function Legacy({ meta }: { meta: Meta }) {
  const achievements = meta.challenges ?? [];
  return (
    <>
      <div>
        <small>Permanent collection</small>
        <h2>Your legacy</h2>
      </div>
      <div className={w.totals}>
        {[
          [meta.wins, 'Tables freed'],
          [meta.feathers, 'Feathers'],
          [meta.clears, 'Crowns'],
          [meta.best, 'Best run'],
        ].map(([value, label]) => (
          <span key={label}>
            <b>{value}</b>
            {label}
          </span>
        ))}
      </div>
      {meta.daily && <p>Last daily victory · {meta.daily}</p>}
      <p>
        Win tables for feathers. Boss victories recruit captains. You keep new choices and finishes between runs.
        Your flock always starts at zero XP.
      </p>
      <details className={w.ledger} open>
        <summary>
          The Winter Crown · {destinies.filter(([name]) => meta.endings.includes(name)).length} / 5 endings
        </summary>
        {destinies.map(([name], i) => (
          <span key={name} data-open={meta.endings.includes(name)}>
            {meta.endings.includes(name) ? <Check /> : <Lock />}
            <span>
              <b>{name}</b> ·{' '}
              {
                [
                  'Share the store',
                  'Keep the keys',
                  'Keep two alliances',
                  'Make two sacrifices',
                  'Complete both secret routes',
                ][i]
              }
            </span>
          </span>
        ))}
        {meta.endings
          .filter((e) => !destinies.some(([name]) => name === e))
          .map((e) => (
            <span key={e}>◆ {e} · Original campaign</span>
          ))}
      </details>
      <details className={w.ledger}>
        <summary>Rivals · Lifetime record</summary>
        {rivals.map((bird, i) => {
          const history = meta.rivalHistory?.[i];
          return (
            <span key={bird.name}>
              <Bird />
              <span>
                <b>{bird.name}</b> ·{' '}
                {history ? (
                  <>
                    {history.wins} won · {history.losses} lost · {history.aid} acts of aid · {history.feuds} feuds
                    <br />“{rivalMemory(meta, i)}”
                  </>
                ) : (
                  'No encounters yet'
                )}
              </span>
            </span>
          );
        })}
      </details>
      <details className={w.ledger}>
        <summary>Winter lights · {meta.letters?.length ?? 0} / 8 letters</summary>
        <LightArchive lit={meta.letters}/>
      </details>
      <details className={w.ledger}>
        <summary>Elite trials · {achievements.length} / 12</summary>
        <p>
          Choose the skull in sectors 4 or 10. Completing the extra objective earns three feathers and a bounty.
        </p>
        {challenges.map((c, i) => (
          <span key={c.title} data-open={achievements.includes(i)}>
            {achievements.includes(i) ? <Check /> : <Lock />}
            <span>
              <b>{c.title}</b> · {c.task} +{c.crumbs} crumbs
            </span>
          </span>
        ))}
      </details>
      <details className={w.ledger}>
        <summary>Secret routes · {meta.detours?.length ?? 0} / 2</summary>
        <p>
          Win a flawless wager to meet the silver thief at sector 9, or find the thief in the final district. Win
          the pursuit to open the Forgotten Aviary. Complete three elite trials in one run to open the Clockwork
          Belfry.
        </p>
        {[8, 9].map((i) => (
          <span key={i} data-open={meta.detours?.includes(i)}>
            {meta.detours?.includes(i) ? <Check /> : <Lock />}
            {districts[i][0]}
          </span>
        ))}
      </details>
      <details className={w.ledger}>
        <summary>Relics, formations & finishes</summary>
        <p>New relics join future reward pools once unlocked.</p>
        {vault.map((v) => (
          <span key={v.id} data-open={v.unlocked(meta)} className={s.item}>
            <Treasure id={v.id} />
            <span>
              <b>
                {relics[v.id][0]} · {v.unlocked(meta) ? 'In circulation' : v.needs}
              </b>
              <br />
              {relics[v.id][1]}
            </span>
          </span>
        ))}
        <p>
          Formations · Twin knights at 8 feathers, Fortified at 24, Choir after the Aviary, Rookery after the
          Belfry.
        </p>
        <p>Finishes · Jade at 10 feathers, Rose at 35, Moonstone after the silver thief.</p>
        <p>
          Unlock more evolutions at 12 and 32 feathers. Rival, Ruthless and Black Crown difficulties open after 10,
          35 and 60 wins.
        </p>
      </details>
      <NightLine />
    </>
  );
}

export function CampaignStatus({ r }: { r: Run }) {
  const winter = r.winter!;
  return (
    <details className={w.ledger}>
      <summary>
        Campaign status · {winter.allies.length} {winter.allies.length === 1 ? 'ally' : 'allies'} ·{' '}
        {winter.secrets.length} / 2 secrets
      </summary>
      <div className={w.itinerary}>
        {winter.route.map((d, i) => (
          <span key={i} aria-current={i === r.chapter ? 'step' : undefined}>
            {d < 0 ? <span className={w.unknown}>?</span> : <span style={districtStyle(d)} />}
            <span>{d < 0 ? 'Fork' : districts[d][0]}</span>
          </span>
        ))}
      </div>
      <p>
        {winter.elites.length} / 12 elite trials · {r.blessings} sacrifices · {winter.secrets.length}/2 secret
        districts freed
      </p>
      <p>
        Catch the silver thief to open the Aviary. Win three elite bonuses for the Belfry. Both detours return to
        the main route.
      </p>
      <p>
        Letters decide who backs you. An ally lends a relic for their table. A foe raises the difficulty by one and
        the bounty by 20 crumbs.
      </p>
      {rivals.map((v, i) => (
        <span key={v.name} data-open={winter.allies.includes(i)}>
          {winter.allies.includes(i) ? <Handshake /> : winter.foes.includes(i) ? <Swords /> : <Bird />}
          <span>
            <b>{v.name}</b> ·{' '}
            {winter.allies.includes(i)
              ? 'Ally · ' + relics[v.gift][0]
              : winter.foes.includes(i)
                ? 'Rival · Revenge'
                : 'Neutral · ' + v.title}
          </span>
        </span>
      ))}
      <p>
        At the final council, two allies enable a treaty. Two sacrifices allow you to burn the store. Free both
        secret districts to break the cycle.
      </p>
    </details>
  );
}

const powers = [
  'Pick an ally to take an extra action before the rival replies.',
  'Turn an ordinary rival into an ally for two turns.',
  'Return your last fallen ally to an empty square with a shield.',
  'Call two pawns below the far rank. Leave one tile free.',
  'Shield an ally and its neighbours against the next hit.',
  'Copy moves for +3 crumbs. Kings keep their steps. Once per fight, steal a shield or copy a pawn for cover.',
  'Raise a wall on an empty tile or tear one down.',
  'Drop bread and reroll the forecast. First dropped loaf collected shields its finder.',
];
function nextAction(r: Run) {
  switch (r.phase) {
    case 'intro':
      return 'Continue the opening scene';
    case 'fight': {
      const battle = r.battle!;
      if (r.draft) return 'Finish your draft · ' + r.draft.length + ' of 3 picked';
      if (battle.phase === 'won') return 'Claim your victory';
      if (battle.phase === 'lost') return 'Review the last fight';
      return goals[battle.spec.goal][0] + ' · Turn ' + battle.turn + ' of ' + battle.limit;
    }
    case 'map':
      return 'Choose your next stop';
    case 'duel':
      return 'Face ' + districts[district(r)][1];
    case 'loot':
      return 'Pick your reward';
    case 'shop':
      return 'Finish your visit';
    case 'lost':
      return 'Regroup after your last loss';
    case 'decision':
      return r.winter?.council ? 'Decide the city’s fate' : 'Choose your next district';
    case 'ending':
      return 'Finish the chapter';
    default:
      return 'Return to the park';
  }
}
function Stage({ id, region }: { id: number; region: number }) {
  return (
    <div className={c.stage} style={districtStyle(region)} aria-hidden>
      <div className={c.halo} />
      <div className={c.actor} key={id}>
        <Performance id={id} speaking={false} />
      </div>
    </div>
  );
}
function Lineup({ pieces }: { pieces: Kind[] }) {
  return (
    <div className={c.lineup}>
      <small>Starting flock</small>
      <div>
        {[...new Set(pieces)].map((kind) => {
          const n = pieces.filter((p) => p === kind).length;
          return (
            <span key={kind}>
              <b aria-hidden><PiecePortrait unit={{kind}}/></b>
              {n > 1 ? n + ' ' : ''}
              {kind}
              {n > 1 ? 's' : ''}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function Library({
  slots,
  meta,
  onStart,
  onJournal,
  classic,
  short,
  mode,
  choose,
}: {
  slots: Partial<Record<Mode, Run>>;
  meta: Meta;
  onStart: (r: Run) => void;
  onJournal?: () => void;
  classic: () => void;
  short: () => void;
  mode: Mode;
  choose: (m: Mode) => void;
}) {
  const [captain, select] = useState(0);
  const [difficulty, rank] = useState(0);
  const [finish, paint] = useState(0);
  const [formation, deploy] = useState(0);
  const [region, city] = useState(0);
  const [goal, mission] = useState<Goal>('hunt');
  const [size, resize] = useState(6);
  const [items, carry] = useState<Relic[]>([]);
  const [lab, edit] = useState<{ kind: Kind; evo?: string; mutation?: string }[]>([
    { kind: 'king' },
    { kind: 'pawn' },
    { kind: 'pawn' },
    { kind: 'knight' },
    { kind: 'bishop' },
  ]);
  const [reset, ask] = useState(false);
  const [record, view] = useState(false);
  const practice = mode === 'sandbox',
    daily = mode === 'daily';
  const slot = slots[mode];
  const resume =
    slot && !practice && (!daily || slot.date === dateKey()) && !['victory', 'defeated'].includes(slot.phase);
  const locked = (i: number) => !practice && !daily && !meta.roster.includes(i);
  const hero = daily ? fresh('daily', 0, 0, 0).hero : captain;
  function start() {
    const r = fresh(mode, hero, difficulty, undefined, undefined, formation, meta);
    r.finish = finish;
    if (!practice) {
      onStart(r);
      return;
    }
    r.squad = lab.map((p, i) => ({ ...p, id: 'p' + i, xp: p.mutation ? 14 : p.evo ? 6 : 0 }));
    r.relics = items;
    r.hand = ['heal', 'blast', 'time'];
    onStart(
      launch(r, {
        seed: r.seed,
        district: region,
        level: Math.min(60, region * 10 + 1),
        difficulty,
        goal,
        finish,
        elite: false,
        hero,
        units: r.squad,
        relics: items,
        size,
      }),
    );
  }
  const saved = resume && !reset ? slot : undefined;
  const open = fresh(mode, hero, difficulty, 0, undefined, formation, meta);
  const preview = practice ? lab : open.squad;
  const id = saved?.hero ?? hero;
  const palette = { '--plume': '#' + cast(id).accent.toString(16).padStart(6, '0') } as CSSProperties;
  return (
    <section className={c.library} style={palette}>
      <div className={c.brand}>
        <div>
          <small>The Winter Crown</small>
          <h1>Rule the Roost</h1>
        </div>
        {mode === 'campaign' && onJournal && !record && (
          <button onClick={onJournal}>
            <BookOpen size={17} aria-hidden />
            Practice &amp; journal
          </button>
        )}
      </div>
      <div className={c.lobby}>
        <nav className={c.modes} aria-label="Run type">
          {(Object.keys(modes) as Mode[]).map((m) => (
            <button
              key={m}
              aria-pressed={mode === m && !record}
              onClick={() => {
                choose(m);
                ask(false);
                view(false);
                if (m !== 'sandbox') {
                  if (!meta.roster.includes(captain)) select(0);
                  if (meta.wins < [0, 10, 35, 60][difficulty]) rank(0);
                  if ((finish === 3 && !meta.secrets) || meta.feathers < [0, 10, 35, 0][finish]) paint(0);
                }
              }}
            >
              {modes[m][0]}
              {slots[m] &&
                (m !== 'daily' || slots[m]?.date === dateKey()) &&
                !['victory', 'defeated'].includes(slots[m]!.phase) &&
                m !== 'sandbox' && <i />}
            </button>
          ))}
          <button aria-pressed={record} onClick={() => view(!record)}>
            <BookOpen size={17} />
            Legacy
          </button>
          <button onClick={short}>Crown Run</button>
          <button onClick={classic}>Classic towers</button>
        </nav>
        {record ? (
          <div className={s.setup}>
            <Legacy meta={meta} />
            <button className={s.gold} onClick={() => view(false)}>
              Close ledger
            </button>
          </div>
        ) : (
          <div className={c.panel}>
            {saved ? (
              <>
                <div className={c.scene}>
                  <Stage id={saved.hero} region={district(saved)} />
                  <section className={c.profile}>
                    <small>
                      Saved run · {heroes[saved.hero][0]} · {diff[saved.difficulty]}
                    </small>
                    <h2>{districts[district(saved)][0]}</h2>
                    <div className={c.stats}>
                      <span>
                        <Trophy />
                        {saved.wins} won
                      </span>
                      <span>
                        <Heart />
                        {saved.life} {saved.life === 1 ? 'life' : 'lives'}
                      </span>
                      <span>
                        <Wheat />
                        {saved.crumbs} crumbs
                      </span>
                      <span>
                        <Clock3 />
                        {saved.elapsed < 60 ? 'Under 1m' : time(saved.elapsed)}
                      </span>
                    </div>
                  </section>
                </div>
                <div className={c.body}>
                  <div className={c.next}>
                    <small>Up next</small>
                    <strong>{nextAction(saved)}</strong>
                    {saved.battle && saved.phase === 'fight' && <p>{saved.battle.objective}</p>}
                  </div>
                  <div className={c.actions}>
                    <button className={s.gold} onClick={() => onStart(saved)}>
                      Continue run <ArrowRight aria-hidden />
                    </button>
                    <button onClick={() => ask(true)}>Start over</button>
                  </div>
                  <p className={c.support}>
                    {saved.squad.length} in your flock · {saved.relics.length}{' '}
                    {saved.relics.length === 1 ? 'relic' : 'relics'} · {saved.hand.length}{' '}
                    {saved.hand.length === 1 ? 'card' : 'cards'}
                  </p>
                  {saved.winter && (
                    <>
                      <CampaignStatus r={saved} />
                      {saved.mode === 'campaign' && <FilmPreference />}
                      <Recollection meta={meta} />
                    </>
                  )}
                </div>
              </>
            ) : (
              <>
                {resume && reset && (
                  <div className={c.warning} role="alert">
                    <TriangleAlert aria-hidden />
                    <p>
                      <b>Replace {heroes[slot.hero][0]}’s run?</b> You’ll lose this run in{' '}
                      {districts[district(slot)][0]} ({slot.wins} {slot.wins === 1 ? 'win' : 'wins'}). Other saves
                      and unlocks stay safe.
                    </p>
                    <button onClick={() => ask(false)}>Keep save</button>
                  </div>
                )}
                <div className={c.scene}>
                  <Stage id={hero} region={practice ? region : district(open)} />
                  <section className={c.profile} aria-live="polite">
                    <small>{daily ? dateKey() + ' · UTC' : 'Choose your captain'}</small>
                    <h2>{heroes[hero][0]}</h2>
                    <div className={c.power}>
                      <SigilIcon id={heroSigils[hero]} />
                      <strong>{heroes[hero][1]}</strong>
                    </div>
                    <p>{powers[hero]}</p>
                  </section>
                </div>
                <div className={c.body}>
                  {!daily && (
                    <div className={c.heroes} role="group" aria-label="Captains">
                      {heroes.map(([name], i) => (
                        <button
                          title={name}
                          aria-label={name}
                          key={name}
                          aria-pressed={hero === i}
                          data-locked={locked(i)}
                          onClick={() => {
                            if (i !== hero) playSigils([heroSigils[i]]);
                            select(i);
                          }}
                        >
                          <Portrait id={i} />
                          {locked(i) && <Lock size={15} aria-hidden />}
                        </button>
                      ))}
                    </div>
                  )}
                  {locked(hero) ? (
                    <div className={c.locked}>
                      <Lock aria-hidden size={17} />
                      <p>
                        Defeat {districts[[4, 3, 5, 7, 2, 6].indexOf(hero)][1]}
                        {hero === 3 ? ' or ' + districts[6][1] : hero === 7 ? ' or ' + districts[7][1] : ''} to
                        recruit {heroes[hero][0]}.
                      </p>
                    </div>
                  ) : (
                    <Lineup pieces={preview.map((p) => p.kind)} />
                  )}
                  {!daily && (
                    <div className={`${s.fields} ${c.options}`}>
                      <label>
                        Piece finish
                        <select value={finish} onChange={(e) => paint(+e.target.value)}>
                          <option value="0">Ivory</option>
                          <option value="1" disabled={!practice && meta.feathers < 10}>
                            Jade · 10 feathers
                          </option>
                          <option value="2" disabled={!practice && meta.feathers < 35}>
                            Rose · 35 feathers
                          </option>
                          <option value="3" disabled={!practice && !meta.secrets}>
                            Moonstone · Silver thief
                          </option>
                        </select>
                      </label>
                      <label>
                        Difficulty
                        <select value={difficulty} onChange={(e) => rank(+e.target.value)}>
                          {diff.map((v, i) => (
                            <option key={v} value={i} disabled={!practice && meta.wins < [0, 10, 35, 60][i]}>
                              {v} · {4 - i} {i === 3 ? 'life' : 'lives'}
                            </option>
                          ))}
                        </select>
                      </label>
                      {!practice && (
                        <label>
                          Formation
                          <select value={formation} onChange={(e) => deploy(+e.target.value)}>
                            <option value="0">Captain’s own</option>
                            <option disabled={meta.feathers < 8} value="1">
                              Twin knights · 8 feathers
                            </option>
                            <option disabled={meta.feathers < 24} value="2">
                              Fortified · 24 feathers
                            </option>
                            <option disabled={!meta.detours?.includes(8)} value="3">
                              Choir · Two bishops · Aviary
                            </option>
                            <option disabled={!meta.detours?.includes(9)} value="4">
                              Rookery · Two rooks · Belfry
                            </option>
                          </select>
                        </label>
                      )}
                    </div>
                  )}
                  {practice && (
                    <div className={s.lab}>
                      <div className={s.fields}>
                        <label>
                          District
                          <select value={region} onChange={(e) => city(+e.target.value)}>
                            {districts.map(([n], i) => (
                              <option key={n} value={i}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Objective
                          <select value={goal} onChange={(e) => mission(e.target.value as Goal)}>
                            {Object.entries(goals).map(([id, [n]]) => (
                              <option value={id} key={id}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Size
                          <select value={size} onChange={(e) => resize(+e.target.value)}>
                            {[4, 6, 8].map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <details>
                        <summary>Set your army, evolutions & mutations</summary>
                        {lab.slice(1).map((p, i) => (
                          <div key={i} className={s.fields}>
                            <select
                              aria-label={'Piece ' + i}
                              value={p.kind}
                              onChange={(e) =>
                                edit(lab.map((u, j) => (j === i + 1 ? { kind: e.target.value as Kind } : u)))
                              }
                            >
                              {Object.keys(glyph)
                                .slice(1)
                                .map((k) => (
                                  <option key={k}>{k}</option>
                                ))}
                            </select>
                            <select
                              aria-label={'Evolution ' + i}
                              value={p.evo ?? ''}
                              onChange={(e) =>
                                edit(
                                  lab.map((u, j) =>
                                    j === i + 1
                                      ? { ...u, evo: e.target.value || undefined, mutation: undefined }
                                      : u,
                                  ),
                                )
                              }
                            >
                              <option value="">No evolution</option>
                              {evolutions[p.kind]?.map((v) => (
                                <option value={v} key={v}>
                                  {traits[v][0]}
                                </option>
                              ))}
                            </select>
                            {p.evo && (
                              <select
                                aria-label={'Mutation ' + i}
                                value={p.mutation ?? ''}
                                onChange={(e) =>
                                  edit(
                                    lab.map((u, j) =>
                                      j === i + 1 ? { ...u, mutation: e.target.value || undefined } : u,
                                    ),
                                  )
                                }
                              >
                                <option value="">No mutation</option>
                                {mutations[p.evo]?.map((v) => (
                                  <option key={v} value={v}>
                                    {traits[v][0]}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        ))}
                      </details>
                      <details>
                        <summary>Relics · {items.length} selected</summary>
                        <div className={s.chips}>
                          {allRelics.map((key) => (
                            <button
                              title={relics[key][1]}
                              key={key}
                              aria-pressed={items.includes(key)}
                              onClick={() =>
                                carry(items.includes(key) ? items.filter((i) => i !== key) : [...items, key])
                              }
                            >
                              {cursed.includes(key) ? 'Cursed · ' : ''}
                              {relics[key][0]}
                            </button>
                          ))}
                        </div>
                      </details>
                    </div>
                  )}
                  <div className={c.actions}>
                    {locked(hero) ? (
                      <button
                        className={s.gold}
                        onClick={() => {
                          choose('sandbox');
                          ask(false);
                        }}
                      >
                        Try in Sandbox <ArrowRight aria-hidden />
                      </button>
                    ) : (
                      <button className={s.gold} onClick={start}>
                        {practice ? 'Test this build' : reset ? 'Replace save and start' : 'Start run'}
                        <ArrowRight size={19} aria-hidden />
                      </button>
                    )}
                  </div>
                  <p className={c.support}>
                    {mode === 'campaign' ? 'Free six districts. Dethrone the Black Crown.' : modes[mode][1]}
                  </p>
                  {mode === 'campaign' && (
                    <>
                      <p className={c.foot}>60 battles · About 3 hours · Autosaves every move</p>
                      {meta.seen?.some((id) => id.startsWith('hero-')) && <FilmPreference />}
                      <Recollection meta={meta} />
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
