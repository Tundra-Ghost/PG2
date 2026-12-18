import { GuildEntry, type Invite } from '../Arcana/Corner';
import { useAlbum } from '../Arcana/album';
import type { Combo } from './winterRules';
import { LightArchive } from './LightTable';
import { showBriefing } from './showBriefing';
import { Tag } from './laundry/Tag';
import type { AppSettings } from '../../settings';
import type { Satchel } from './laundry/ledger';
import { Signal } from '../Radio/Signal';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { BookOpen, Clapperboard, Search, X, HardDrive, ScrollText, Play, Volume2 } from 'lucide-react';
import { districts, heroes, relics, traits, cursed, goals, evolutions, mutations } from './lore';
import { modifiers, combinations } from './winterRules';
import { rivals, challenges, rivalMemory } from './winter';
import { screenplay } from './Screenplay';
import { SigilIcon } from './SigilBadge';
import { sigils, type Sigil } from './sigils';
import { playSigils } from './SigilAudio';
import { districtStyle } from './ArenaArt';
import type { Meta, Run } from './campaign';
import type { Relic } from './types';
import { Trials, usePracticeIndex } from './Trials';
import s from './Journal.module.css';

import type { Archive } from './archive';

const TravelPanel = lazy(() => import('./TravelPanel'));

type Entry = { group: string; id: string; title: string; body: string; tag: string };
const entries: Entry[] = [
  ...Object.entries(modifiers).map(([id, [title, role, body, , family]]) => ({
    id,
    title,
    body,
    group: 'Cards',
    tag: family + ' · ' + role,
  })),
  ...combinations.map(({ id, name, desc, pair }) => ({
    id,
    title: name,
    body: desc,
    group: 'Combinations',
    tag: pair.map((key) => modifiers[key][0]).join(' + '),
  })),
  ...Object.entries(relics).map(([id, [title, body]]) => ({
    id,
    title,
    body,
    group: 'Relics',
    tag: cursed.includes(id as Relic) ? 'Cursed relic' : 'Run relic',
  })),
  ...Object.entries(evolutions).flatMap(([piece, ids]) =>
    ids.flatMap((evo) =>
      [evo, ...mutations[evo]].map((id) => ({
        id,
        title: traits[id][0],
        body: traits[id][1],
        group: 'Evolutions',
        tag: id === evo ? piece + ' · 6 XP' : piece + ' · ' + traits[evo][0] + ' · 14 XP',
      })),
    ),
  ),
  ...Object.entries(goals).map(([id, [title, body]]) => ({
    id,
    title,
    body,
    group: 'Missions',
    tag: 'Objective',
  })),
  ...challenges.map((c) => ({
    id: 'elite-' + c.title,
    title: c.title,
    body: c.task + ' Earn ' + c.crumbs + ' extra crumbs on victory.',
    group: 'Missions',
    tag: 'Elite · ' + goals[c.goal][0],
  })),
];
const sections = ['All', ...new Set(entries.map((e) => e.group))];
export default function Journal({
  onOpen,
  r,
  meta,
  close,
  play,
  films,
  archive,
  settings,
  pause,
  mark,
  volatile,
  apply,
}: {
  onOpen: Invite;
  archive: Archive;
  settings: AppSettings;
  pause: () => () => void;
  mark: (entry: Satchel) => void;
  volatile: boolean;
  apply?: (next: Archive) => boolean;
  films: boolean;
  r?: Run;
  meta: Meta;
  close: () => void;
  play: (id: string, hero: number) => void;
}) {
  const index = usePracticeIndex();
  const stamps = useAlbum();
  const panel = useRef<HTMLDialogElement>(null);
  const [tab, select] = useState<'Journey' | 'Scenes' | 'Guide' | 'Practice' | 'Saves'>(
    films ? 'Scenes' : 'Journey',
  );
  const [query, filter] = useState('');
  const [scope, set] = useState('All');
  const w = r?.winter;
  useEffect(() => {
    const dialog = panel.current!;
    showBriefing(dialog);
    return () => dialog.close();
  }, []);
  const seen = meta.seen?.filter((id) => screenplay[id]) ?? [];
  const results = entries.filter(
    (e) =>
      (scope === 'All' || scope === e.group) &&
      [e.title, e.body, e.tag].join(' ').toLowerCase().includes(query.toLowerCase().trim()),
  );
  return (
    <dialog
      className={s.journal}
      ref={panel}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label="Campaign journal"
    >
      <header>
        <div>
          <small>The Winter Crown</small>
          <h2>Journal</h2>
        </div>
        <button
          style={{ marginLeft: 'auto' }}
          aria-pressed={tab === 'Saves'}
          onClick={() => select(tab === 'Saves' ? 'Journey' : 'Saves')}
        >
          <HardDrive size={17} /> Saves
        </button>
        <button onClick={close} aria-label="Close journal">
          <X />
        </button>
      </header>
      <nav>
        {(['Journey', 'Scenes', 'Guide', 'Practice'] as const).map((name, i) => {
          const Icon = [ScrollText, Clapperboard, BookOpen, Play][i];
          return (
            <button aria-pressed={tab === name} key={name} onClick={() => select(name)}>
              <Icon size={18} />
              {name}
            </button>
          );
        })}
      </nav>
      <section key={tab}>
        {tab === 'Saves' && (
          <Suspense fallback={<p role="status">Opening saves…</p>}>
            <TravelPanel archive={archive} apply={apply} />
          </Suspense>
        )}
        {tab === 'Journey' && (
          <>
            <Signal />
            <GuildEntry onOpen={onOpen} />
            <div className={s.banner}>
              <small>
                {r ? heroes[r.hero][0] + ' · ' + r.wins + ' tables freed' : 'The covenant of the six tables'}
              </small>
              <h3>{r ? 'The road to the Crown' : 'Free the city'}</h3>
              <p>
                {r
                  ? 'Six tables bind the city. The roads you leave behind stay closed until your next run.'
                  : 'A city is trading its flock for a winter’s worth of bread. Choose a captain to begin. Try a practice turn before you set out.'}
              </p>
            </div>
            <details className={s.post}>
              <summary>Winter lights · {meta.letters?.length ?? 0} / 8 letters</summary>
              <LightArchive journal lit={meta.letters} />
            </details>
            {(meta.laundry || meta.clears > 0) && (
              <Tag
                book={meta.washBook}
                seed={r?.seed ?? meta.wins}
                mark={mark}
                settings={settings}
                pause={pause}
                volatile={volatile}
              />
            )}
            {w && (
              <>
                <div className={s.roads}>
                  {w.route.map((d, i) => (
                    <article key={i} data-current={r?.chapter === i} style={districtStyle(d)}>
                      <small>Chapter {i + 1}</small>
                      <strong>{d === -1 ? 'Unchosen road' : districts[d][0]}</strong>
                    </article>
                  ))}
                </div>
                <div className={s.story}>
                  <h3>Word on the street</h3>
                  {rivals.map((bird, i) => (
                    <p key={bird.name}>
                      <b>{bird.name}</b> · {bird.title}
                      <br />
                      {w.allies.includes(i)
                        ? 'Ally · lends ' + relics[bird.gift][0]
                        : w.foes.includes(i)
                          ? 'Hostile · stronger rivals, higher bounty'
                          : 'Neutral · look for a sealed letter'}
                      {rivalMemory(meta, i) && (
                        <>
                          <br />
                          <em>{rivalMemory(meta, i)}</em>
                        </>
                      )}
                    </p>
                  ))}
                  <p>Hidden tables · {w.secrets.length} / 2</p>
                  <p>
                    {w.thief
                      ? 'The thief’s key is yours.'
                      : 'Win a flawless wager, then catch the silver thief.'}{' '}
                    {w.elites.length >= 3
                      ? 'The bells have answered.'
                      : 'Finish three elite challenges · ' + w.elites.length + ' / 3'}
                  </p>
                </div>
              </>
            )}
            <button onClick={() => select(r ? 'Scenes' : 'Practice')}>
              {r ? 'Revisit a scene' : 'Practice without spending a life'}
            </button>
          </>
        )}
        {tab === 'Scenes' && (
          <>
            <p>
              {seen.length} / {Object.keys(screenplay).length} scenes unlocked · Replays never change your
              run.
            </p>
            {!seen.length && <p>Complete or skip a campaign scene to add it here.</p>}
            <div className={s.films}>
              {seen
                .slice()
                .reverse()
                .map((id) => {
                  const clip = screenplay[id],
                    length = Math.ceil(clip.beats.reduce((n, b) => n + b.seconds, 0));
                  const captain = id.startsWith('hero-')
                    ? Number(id.split('-')[1])
                    : id.startsWith('interlude-')
                      ? Math.floor(Number(id.split('-')[1]) / 2)
                      : (r?.hero ?? 0);
                  return (
                    <button key={id} style={districtStyle(clip.location)} onClick={() => play(id, captain)}>
                      <small>
                        {districts[clip.location][0]} · {Math.floor(length / 60)}:
                        {String(length % 60).padStart(2, '0')}
                      </small>
                      <strong>
                        <Play size={15} /> {clip.title}
                      </strong>
                    </button>
                  );
                })}
            </div>
          </>
        )}
        {tab === 'Guide' && (
          <>
            <div className={s.find}>
              <Search size={20} />
              <input
                aria-label="Search field guide"
                type="search"
                value={query}
                onChange={(e) => filter(e.currentTarget.value)}
                placeholder="Search rules and builds"
              />
              <select aria-label="Category" value={scope} onChange={(e) => set(e.currentTarget.value)}>
                {sections.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            <small aria-live="polite">
              {results.length} {results.length === 1 ? 'entry' : 'entries'}
            </small>
            {results.length === 0 && (
              <button
                onClick={() => {
                  filter('');
                  set('All');
                }}
              >
                Clear filters
              </button>
            )}
            {scope === 'Combinations' && !query && (
              <p>Win a table with a pair in your draft to earn its engraving. A star on either card marks a pair you’ve collected.</p>
            )}
            <div className={s.catalog}>
              {results.map((e) => (
                <article key={e.group + e.id}>
                  {e.id in sigils && e.group !== 'Missions' && (
                    <button aria-label={'Hear ' + e.title} onClick={() => playSigils([e.id as Sigil])}>
                      <SigilIcon id={e.id as Sigil} />
                      <Volume2 size={14} />
                    </button>
                  )}
                  <small>{e.tag}</small>
                  <strong>{e.title}</strong>
                  <p>{e.body}</p>
                  {e.group === 'Combinations' && stamps.has(e.id as Combo) && (
                    <button
                      className={s.engraving}
                      aria-haspopup="dialog"
                      onClick={(event) => onOpen({ combo: e.id as Combo, trigger: event.currentTarget })}
                    >
                      ✧ View engraving
                    </button>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
        {tab === 'Practice' && <Trials {...index} />}
      </section>
    </dialog>
  );
}
