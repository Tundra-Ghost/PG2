import { useEffect, useRef, useState } from 'react';
import { Play, Clapperboard, Search, Check, ArrowLeft } from 'lucide-react';
import { Portrait } from './Cast';
import { plate, tableau } from './Projection';
import { districtStyle } from './ArenaArt';
import { heroes, districts } from './lore';
import { screenplay, type Sequence } from './Screenplay';
import { HERO, DUCHESS, captainLine } from './winter/direction';
import { curtainCall, outtakes } from './winter/Outtakes';
import { playSlate } from './SlateAudio';
import type { Meta } from './campaign';
import s from './FilmShelf.module.css';

export type Bookmark = { scene: string; lead: number; filter: string };
export type Screening = { scene: string; hero: number; sequence?: Sequence };
export type ProjectionRoom = {
  films?: Bookmark;
  play: (movie: Screening, back: Bookmark) => void;
};

const key = 'pg2-roost-slate';
let memory = -1;
function collection() {
  try {
    const value = Number.parseInt(localStorage.getItem(key) ?? '', 10);
    if (value >= 0 && value <= 255) return value | Math.max(0, memory);
  } catch {
    /* Session memory still works without storage. */
  }
  return memory;
}
function record(bit = 0) {
  memory = Math.max(0, collection()) | bit;
  try {
    localStorage.setItem(key, String(memory));
  } catch {
    /* Session only. */
  }
  return memory;
}

function starring(id: string, lead: number) {
  if (id.startsWith('hero-')) return Number(id.slice(5));
  if (id.startsWith('interlude-')) return Math.floor(Number(id.slice(10)) / 2);
  if (id.startsWith('outtake-')) return Number(id.slice(8));
  return lead;
}

function Poster({
  id,
  clip,
  hero,
  seen,
  back,
  open,
}: {
  id: string;
  clip: Sequence;
  hero: number;
  seen: boolean;
  back: boolean;
  open: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!back) return;
    const frame = requestAnimationFrame(() => {
      ref.current?.focus({ preventScroll: true });
      ref.current?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const time = Math.ceil(clip.beats.reduce((sum, b) => sum + captainLine(b, hero).seconds, 0));
  const speaks = clip.beats.some((b) => b.speaker === HERO || b.speaker === hero);
  const rival = clip.beats.find((b) => b.speaker >= 8)?.speaker;
  const actor = id.startsWith('duel-')
    ? rival
    : speaks
      ? hero
      : clip.beats.find((b) => b.speaker >= 0)?.speaker;
  const moment = id.startsWith('arrival-') && clip.beats.find((b) => b.moment)?.moment;
  const ending = id.startsWith('end-');
  const cameo = clip.beats.some((b) => b.replies?.[hero]);
  const deleted = id.startsWith('outtake-');
  return (
    <button type="button" ref={ref} className={s.poster} onClick={open} style={districtStyle(clip.location)}>
      <span className={s.view} aria-hidden="true">
        {moment ? (
          <span className={s.model} style={tableau(moment)} />
        ) : ending ? (
          <span className={s.emblem} style={plate('crown')} />
        ) : (
          actor !== undefined && (
            <span className={s.cast} data-left={actor < 8}>
              <Portrait id={actor} />
            </span>
          )
        )}
      </span>
      <span className={s.code}>
        {deleted ? heroes[hero][0] : districts[clip.location][0]}
        {seen && deleted && <Check aria-label="Played" size={16} />}
      </span>
      <span className={s.details}>
        {cameo && <span className={s.aside}>{heroes[hero][0]} · Special line</span>}
        <strong>{clip.title}</strong>
        <span>
          <Play fill="currentColor" size={12} />
          {Math.floor(time / 60)}:{String(time % 60).padStart(2, '0')}
          {!deleted && speaks && !cameo && <> · {heroes[hero][0]}</>}
        </span>
      </span>
    </button>
  );
}

export default function FilmShelf({
  meta,
  captain,
  play,
  films,
}: ProjectionRoom & { meta: Meta; captain?: number }) {
  const titles = (meta.seen ?? [])
    .filter((id) => Object.prototype.hasOwnProperty.call(screenplay, id))
    .reverse();
  const roster = heroes.map((_, id) => id).filter((id) => meta.roster.includes(id) || id === captain);
  const [lead, cast] = useState(films?.lead ?? captain ?? roster[0] ?? 0);
  const [filter, search] = useState(films?.filter ?? '');
  const [collectionMask, collect] = useState(collection);
  const [backstage, view] = useState(!!films?.scene.startsWith('outtake-'));
  const [take, mark] = useState(0);
  const found = collectionMask >= 0;
  const bonus = backstage && found;
  const award = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (films?.scene !== 'outtake-award') return;
    const frame = requestAnimationFrame(() => award.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [films]);
  function slate() {
    if (found) {
      view(!bonus);
      playSlate(bonus ? 1 : 4);
      return;
    }
    const hit = Math.min(take + 1, 4) as 1 | 2 | 3 | 4;
    playSlate(hit);
    mark(hit);
    if (hit === 4) {
      collect(record());
      view(true);
    }
  }
  const clips = bonus ? roster.map((i) => 'outtake-' + i) : titles;
  const matches = clips.filter(
    (id) =>
      bonus ||
      [screenplay[id]?.title, districts[screenplay[id].location][0], heroes[starring(id, lead)][0]]
        .join(' ')
        .toLowerCase()
        .includes(filter.trim().toLowerCase()),
  );
  return (
    <div className={s.shelf}>
      <div className={s.heading}>
        <button
          type="button"
          className={s.slate}
          data-found={found}
          onClick={slate}
          aria-label={bonus ? 'Back to scenes' : found ? 'Outtakes' : 'Clap the slate'}
        >
          {bonus ? <ArrowLeft /> : <Clapperboard key={take} />}
          {bonus ? 'Scenes' : found ? 'Outtakes' : 'Take ' + (take + 1)}
        </button>
        <div aria-live="polite">
          <strong>
            {bonus
              ? 'Cutting room floor'
              : titles.length + ' / ' + Object.keys(screenplay).length + ' scenes'}
          </strong>
          <p>
            {bonus
              ? collectionMask === 255
                ? 'The vote is unanimous.'
                : 'One reel per unlocked captain. ' +
                  collectionMask.toString(2).replace(/0/g, '').length +
                  ' / 8 played.'
              : found || !take
                ? 'Replays leave your run untouched.'
                : [
                    '',
                    '“Rolling. Try that again.”',
                    '“Still rolling. Where’s the crew?”',
                    '“One more and I quit.”',
                  ][take]}
          </p>
        </div>
      </div>
      {!bonus && !!titles.length && (
        <div className={s.tools}>
          <label>
            Lead
            <select
              aria-label="Lead in shared scenes"
              value={lead}
              onChange={(e) => cast(Number(e.target.value))}
            >
              {roster.map((i) => (
                <option key={i} value={i}>
                  {heroes[i][0]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <Search size={16} aria-hidden />
            <input
              type="search"
              aria-label="Find a scene"
              placeholder="Find a scene"
              value={filter}
              onChange={(e) => search(e.target.value)}
            />
          </label>
        </div>
      )}
      {!bonus && !!titles.length && (
        <p>Your lead stars in shared scenes. Personal stories keep their cast.</p>
      )}
      {!bonus && !titles.length && <p>Complete or skip a campaign scene to add it here.</p>}
      {!!titles.length && !matches.length && (
        <button type="button" onClick={() => search('')}>
          No matches · Clear search
        </button>
      )}
      {bonus && collectionMask === 255 && (
        <button
          type="button"
          ref={award}
          className={s.award}
          onClick={() => {
            const scene = 'outtake-award';
            playSlate(4);
            play({ scene, hero: DUCHESS, sequence: curtainCall }, { scene, lead, filter });
          }}
        >
          <span aria-hidden="true" style={plate('broom')} />
          <span>
            <strong>Best Supporting Role</strong>Play the acceptance speech
          </span>
          <Play size={17} fill="currentColor" />
        </button>
      )}
      <div className={s.grid}>
        {matches.map((scene) => {
          const hero = starring(scene, lead),
            sequence = bonus ? outtakes[hero] : undefined;
          return (
            <Poster
              key={scene}
              id={scene}
              hero={hero}
              clip={sequence ?? screenplay[scene]}
              seen={Boolean(collectionMask & (1 << hero))}
              back={films?.scene === scene}
              open={() => {
                const updated = bonus ? record(1 << hero) : collectionMask;
                if (bonus) collect(updated);
                const unlock = bonus && collectionMask !== 255 && updated === 255;
                play({ scene, hero, sequence }, { scene: unlock ? 'outtake-award' : scene, lead, filter });
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
