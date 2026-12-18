import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, Feather, Scale, X } from 'lucide-react';
import type { Combo } from '../Roost/winterRules';
import { discover } from '../NightLine/finds';
import { album, earned, guild, resolved, useAlbum } from './album';
import { arcanaScore, type ArcanaCue } from './score';
import { ArcanaArt } from './art';
import { Folio } from './Folio';
import { Hearing } from './Hearing';
import type { Round } from './scales';
import s from './Book.module.css';

export type Cue = (id: ArcanaCue, face?: number) => void;
export interface Stage {
  calm: boolean;
  cue: Cue;
}
type View = 'album' | 'invitation' | 'deal' | 'choice' | 'expose' | 'pardon';
type Props = { first: Combo; calm: boolean; close: () => void };

export const endings = {
  expose: {
    title: 'The ninth name',
    text: 'You pin his mask to the roll. Under the lining, in his mother’s hand, is a ration slip for a boy called Kit. The queue makes room for one more.',
  },
  pardon: {
    title: 'Nine at the table',
    text: 'The dealer hands in his mask. “Kit,” he whispers. Eight pens scratch his name into the roll. For the first time in five winters he queues in daylight.',
  },
};

export default function Book({ first, calm, close }: Props) {
  const score = useRef<ReturnType<typeof arcanaScore>>();
  const exit = useRef<number>();
  const pane = useRef<HTMLDivElement>(null);
  const [view, scene] = useState<View>('album');
  const [face, pick] = useState(() => guild(first));
  const [memory, read] = useState(first);
  const stamps = useAlbum();
  const [round, next] = useState<Round>(0);
  const [seed, shuffle] = useState(() => Math.floor(Date.now() / 86400000));
  const [closing, finish] = useState(false);
  const cue: Cue = useCallback((id, index) => score.current?.cue(id, index), []);
  const won = resolved(stamps);
  const stage = view === 'album' || view === 'invitation' ? 0 : view === 'deal' ? round + 1 : 4;
  useLayoutEffect(() => {
    score.current = arcanaScore();
    score.current.cue('enter', face);
    return () => {
      window.clearTimeout(exit.current);
      score.current?.stop();
      score.current = undefined;
    };
  }, []);
  useEffect(() => score.current?.stage(stage), [stage]);
  useLayoutEffect(() => {
    if (!pane.current) return;
    pane.current.scrollTop = 0;
    pane.current.focus({ preventScroll: true });
  }, [view, round]);
  function leave() {
    if (exit.current != null) return;
    finish(true);
    cue('close');
    exit.current = window.setTimeout(close, 220);
  }
  function shelve() {
    if (view === 'expose' || view === 'pardon') {
      pick(8);
      next(0);
      shuffle((n) => (n + 1) >>> 0);
    }
    scene('album');
    cue('fan');
  }
  function accept() {
    scene('deal');
  }
  function cleared() {
    if (round === 2) {
      scene('choice');
      cue('crown', 8);
    } else next(round === 0 ? 1 : 2);
  }
  function decide(id: 'expose' | 'pardon') {
    album.add(id);
    discover('mask');
    scene(id);
    cue(id === 'pardon' ? 'foil' : 'reveal', 8);
  }
  const final = view === 'expose' || view === 'pardon';
  const choice = view === 'choice';
  return (
    <div className={s.shell} data-calm={calm} data-closing={closing} data-stage={stage}>
      <header className={s.head}>
        <button className={s.back} onClick={view === 'album' ? leave : shelve}>
          <ArrowLeft size={18} /> {view === 'album' ? 'Back' : 'Album'}
        </button>
        <h1>The Ninth Suit</h1>
        {view === 'album' ? (
          <span className={s.count} aria-label={earned(stamps).length + ' of 24 engravings'}>
            <Feather size={16} />
            {earned(stamps).length} / 24
          </span>
        ) : (
          <button className={s.x} aria-label="Close the book" onClick={leave}>
            <X size={20} />
          </button>
        )}
      </header>
      <div ref={pane} className={s.pane} tabIndex={-1}>
        {view === 'album' ? (
          <Folio
            {...{ stamps, face, memory, calm, cue, round }}
            turn={(i, id) => {
              pick(i);
              if (id) read(id);
            }}
            play={() => {
              if (round === 0 && !won) {
                scene('invitation');
                cue('reveal', 8);
              } else accept();
            }}
          />
        ) : view === 'deal' ? (
          <Hearing key={round} {...{ round, seed, calm, cue }} advance={cleared} />
        ) : (
          <div key={view} className={s.meeting}>
            <div className={s.actor}>
              <ArcanaArt index={8} calm={calm} />
            </div>
            <section className={s.lines}>
              <small>
                <Scale size={18} />{' '}
                {final ? 'The morning roll' : choice ? 'The crooked scales' : 'Under the viaduct'}
              </small>
              <h2>{final ? endings[view].title : choice ? 'A slip in the lining' : 'The last shift'}</h2>
              {final ? (
                <>
                  <p>{endings[view].text}</p>
                  <p className={s.aside}>The dealer has signed your ninth card.</p>
                  <button className={s.action} onClick={shelve}>
                    See his engraving <ChevronRight />
                  </button>
                </>
              ) : choice ? (
                <>
                  <p>
                    The weights balance. The dealer’s sleeve splits. Out spill eight stolen bread tickets and
                    a ninth with its name cut clean away.
                  </p>
                  <q>They took me off the roll. I took a little from everyone left on it.</q>
                  <button className={s.action} onClick={() => decide('pardon')}>
                    Offer him a place {stamps.has('pardon') ? '✓' : ''}
                  </button>
                  <button className={s.alt} onClick={() => decide('expose')}>
                    Show the whole queue {stamps.has('expose') ? '✓' : ''}
                  </button>
                </>
              ) : (
                <>
                  <p>
                    At three ration windows the bread runs out before dawn. Eight witnesses say the dealer has
                    a ninth pocket.
                  </p>
                  <q>Watch my scales, detective. See if you can feed them all.</q>
                  <p className={s.aside}>
                    Three hands. Unlimited retries. The guild lends you any missing cards. Your run is paused.
                  </p>
                  <button className={s.action} onClick={accept}>
                    Take a seat <ChevronRight />
                  </button>
                </>
              )}
            </section>
          </div>
        )}
      </div>
      {album.temporary() && (
        <small className={s.temp} role="status">
          Storage unavailable · new engravings last this session
        </small>
      )}
    </div>
  );
}
