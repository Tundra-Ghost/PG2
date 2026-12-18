import { useState } from 'react';
import { ChevronLeft, ChevronRight, LockKeyhole, Scale, Volume2 } from 'lucide-react';
import { SigilIcon } from '../Roost/SigilBadge';
import { modifiers, type Combo } from '../Roost/winterRules';
import { facets, families, resolved, type Stamp } from './album';
import { voices, patrons } from './voices';
import { ArcanaArt } from './art';
import type { Stage } from './Book';
import type { Round } from './scales';
import s from './Book.module.css';

interface Props extends Stage {
  face: number;
  memory: Combo;
  stamps: ReadonlySet<Stamp>;
  turn: (index: number, id?: Combo) => void;
  play: () => void;
  round: Round;
}

const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
function named(stamps: ReadonlySet<Stamp>, i: number) {
  return i === 8 ? resolved(stamps) : facets[i].some((m) => stamps.has(m.id));
}

export function Folio({ face, memory, stamps, turn, cue, calm, play, round }: Props) {
  const [ink, refresh] = useState(0);
  const dealer = face === 8;
  const entries = facets[face];
  const cards = entries?.filter((m) => stamps.has(m.id)) ?? [];
  const current = entries?.find((m) => m.id === memory) ?? cards[0] ?? entries?.[0];
  const known = named(stamps, face);
  const collected = current && stamps.has(current.id);
  const foil = dealer ? known : cards.length === 3;
  const artist = patrons[face];
  function change(i: number) {
    const next = (i + 9) % 9;
    if (next === face) return;
    turn(next, facets[next]?.find((m) => stamps.has(m.id))?.id ?? facets[next]?.[0].id);
    cue(named(stamps, next) ? 'reveal' : 'slide', next);
  }
  function revive() {
    cue(foil ? 'foil' : 'reveal', face);
    refresh((n) => n + 1);
  }
  return (
    <div
      className={s.folio}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          change(face + (e.key === 'ArrowLeft' ? -1 : 1));
        }
      }}
    >
      <div className={s.display}>
        <div className={s.mount}>
          <button className={s.arrow} aria-label="Previous portrait" onClick={() => change(face - 1)}>
            <ChevronLeft />
          </button>
          <button
            className={s.portrait}
            data-foil={foil}
            aria-label={known ? 'Hear ' + artist.name : 'Hear the hidden card'}
            onClick={revive}
          >
            <span className={s.print} key={face + '-' + ink}>
              {known ? (
                <ArcanaArt index={face} calm={calm} />
              ) : (
                <span className={s.cover}>
                  <span>{numerals[face]}</span>
                  <LockKeyhole />
                </span>
              )}
            </span>
            <span className={s.sound}>
              <Volume2 size={15} />
            </span>
          </button>
          <button className={s.arrow} aria-label="Next portrait" onClick={() => change(face + 1)}>
            <ChevronRight />
          </button>
        </div>
        <section className={s.reading} aria-live="polite">
          <small>
            {numerals[face]} · {dealer ? 'The house' : families[face]}
            {foil ? ' · Foil' : ''}
          </small>
          <h2>{known ? artist.name : dealer ? 'The Ninth' : 'Hidden witness'}</h2>
          {dealer ? (
            <div className={s.testimony}>
              <strong>{known ? 'The bread runner' : 'A mask in the crowd'}</strong>
              <q>
                {known
                  ? 'The first day they cut my name from the roll I stood in the queue anyway. It was warm there.'
                  : 'Eight honest witnesses, three brass scales and a single crooked screw. Pick your side.'}
              </q>
              {known && (
                <p>
                  {stamps.has('expose') && stamps.has('pardon')
                    ? 'Both stories are in the book.'
                    : 'There’s another side to his story. Face him again to hear it.'}
                </p>
              )}
            </div>
          ) : (
            <>
              <div className={s.facets} role="group" aria-label={artist.title + ' engravings'}>
                {entries.map((m, i) => (
                  <button
                    key={m.id}
                    aria-pressed={m === current}
                    data-owned={stamps.has(m.id)}
                    aria-label={m.name + (stamps.has(m.id) ? ', collected' : ', missing')}
                    onClick={() => {
                      turn(face, m.id);
                      cue(stamps.has(m.id) ? 'mark' : 'slide', face);
                    }}
                  >
                    <SigilIcon id={m.id} />
                    <span>{['I', 'II', 'III'][i]}</span>
                    {!stamps.has(m.id) && <LockKeyhole size={13} />}
                  </button>
                ))}
              </div>
              <div className={s.testimony} key={current.id}>
                <strong>{current.name}</strong>
                <div>{current.pair.map((id) => modifiers[id][0]).join(' + ')}</div>
                <p>{current.desc}</p>
                {collected ? (
                  <q>{voices[current.id]}</q>
                ) : (
                  <p className={s.aside}>
                    Win a table with both cards in your draft to reveal this engraving.
                  </p>
                )}
              </div>
            </>
          )}
          <button className={s.action} onClick={play}>
            <Scale size={20} />
            {round
              ? 'Resume hand ' + (round + 1)
              : resolved(stamps)
                ? 'Face the dealer again'
                : 'Meet the dealer'}
            <ChevronRight size={19} />
          </button>
        </section>
      </div>
      <nav className={s.rail} aria-label="Guild portraits">
        {patrons.map((p, i) => {
          const shown = named(stamps, i);
          return (
            <button
              key={i}
              onClick={() => change(i)}
              aria-pressed={i === face}
              data-owned={shown}
              aria-label={(shown ? p.name : i === 8 ? 'Dealer' : families[i]) + (shown ? '' : ', hidden')}
            >
              {shown ? <ArcanaArt index={i} calm /> : <span>{numerals[i]}</span>}
              {i < 8 && (
                <i>
                  {facets[i].map((x) => (
                    <b key={x.id} data-stamp={stamps.has(x.id)} />
                  ))}
                </i>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
