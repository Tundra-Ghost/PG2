import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  CircleCheck,
  Eye,
  LampWallUp,
  Paintbrush,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { Sound } from './ink';
import {
  prints,
  tint,
  ready,
  layers,
  colourNames,
  type Print,
  type Neck,
  type Proof,
  type Wall as Surface,
} from './prints';
import { sign as autograph } from './wallStore';
import { discover } from '../NightLine/finds';
import Printshop from './Printshop';
import Backdrop from './Backdrop';
import s from './Wall.module.css';

type Props = { wall: Surface; fresh?: Print; sound: Sound; sign: boolean; start: (page: Proof) => void };
const intro = [
  [7, 'That duck was under six coats of paint.'],
  [0, 'You drew it?'],
  [7, 'I do that when I’m scared.'],
  [0, 'I tried to draw it a friend. Got the neck wrong.'],
  [7, 'I came back in the rain to see if you’d signed it.'],
] as const;
const finish = [
  [0, 'Look. Someone else was scared.'],
  [7, 'Someone else came anyway.'],
  [0, 'Should we leave them a brush?'],
  [7, 'Leave two.'],
] as const;
const opening = [
  [7, 'The city gave us until dawn.'],
  [0, 'There’s room between the two of them. What will you draw?'],
] as const;
type Beat = 'intro' | 'open' | 'finish' | 'look' | 'leads';
export default function Wall({ wall, fresh, sound, sign, start }: Props) {
  const { ink, duck } = wall;
  const notes = useRef<HTMLDivElement>(null);
  const keys = prints.filter((id) => ink.has(id));
  const built = ready(ink);
  const [beat, set] = useState<Beat>(() => (sign ? 'open' : fresh && ink.size === 1 ? 'intro' : 'look'));
  const [index, next] = useState(0);
  const [tab, change] = useState(() => (fresh ? tint(fresh) : 0));
  const [lead, select] = useState<Print>();
  const [hint, ask] = useState(false);
  const [focus, aim] = useState(fresh ? prints.indexOf(fresh) : -1);
  const [proof, print] = useState(false);
  const [zoom, enlarge] = useState(false);

  const story = beat === 'intro' ? intro : beat === 'open' ? opening : beat === 'finish' ? finish : undefined;
  const shot = story?.[index];
  const choice = beat === 'open' && index === opening.length - 1;
  const options = prints.filter((id) => tint(id) === tab);
  const firstMissing = options.find((id) => !ink.has(id));
  const pick = lead ?? firstMissing ?? options[0];

  useEffect(() => {
    if (fresh || sign) sound('wet');
  }, [fresh, sign, sound]);
  useLayoutEffect(() => {
    const root = notes.current;
    if (root && document.activeElement === document.body) {
      (root.querySelector<HTMLElement>('[data-ink-title]') ?? root).focus({ preventScroll: true });
    }
  }, [index, beat, zoom, proof]);
  const jump = (n: Beat) => {
    set(n);
    next(0);
    enlarge(false);
    if (n === 'look') aim(-1);
  };
  const choose = (neck: Neck) => {
    autograph(neck);
    discover('mural');
    sound('sign');
    jump('finish');
    aim(12);
  };
  const turn = () => {
    if (!story) return;
    if (index === story.length - 1) jump('look');
    else next(index + 1);
  };
  const investigate = (id: Print) => {
    ask(false);
    select(id);
    aim(ink.has(id) ? prints.indexOf(id) : -1);
    sound('paper');
  };
  const neck = beat === 'open' ? null : duck;
  if (proof && neck)
    return (
      <Printshop
        signature={keys.map((id) => prints.indexOf(id)).join('.')}
        neck={neck}
        sound={sound}
        close={() => print(false)}
      />
    );
  return (
    <section
      className={s.wall}
      data-film={!!shot || undefined}
      data-zoom={zoom || undefined}
      data-leads={beat === 'leads' || undefined}
    >
      <div className={s.scene}>
        <div className={s.image}>
          <Backdrop
            layers={keys.map((id) => prints.indexOf(id))}
            duck={neck}
            speaker={shot?.[0]}
            focus={focus}
            index={index}
            zoom={zoom}
          />
        </div>
        {!shot && (
          <div className={s.row}>
            <button
              className={s.eye}
              onClick={() => {
                enlarge(!zoom);
                sound('shutter');
              }}
              aria-pressed={zoom}
            >
              <Eye size={18} />
              {zoom ? 'Show tools' : 'Inspect'}
            </button>
            {neck && (
              <button
                onClick={() => {
                  sound('paper');
                  print(true);
                }}
              >
                Print room
              </button>
            )}
          </div>
        )}
      </div>
      {!zoom && (
        <div ref={notes} tabIndex={-1} className={s.notes}>
          {shot && (
            <div className={s.cue}>
              <p aria-live="polite" aria-atomic="true">
                <strong>{shot[0] === 7 ? 'The Lunatic' : 'Pip'}</strong>
                {shot[1]}
              </p>
              {choice ? (
                <div className={s.row}>
                  <button onClick={() => choose('short')}>A little duck</button>
                  <button onClick={() => choose('long')}>A very long neck</button>
                </div>
              ) : (
                <div className={s.row}>
                  <button onClick={() => (beat === 'open' ? next(opening.length - 1) : jump('look'))}>
                    Skip scene
                  </button>
                  <button className={s.gold} onClick={turn}>
                    {index < story!.length - 1 ? 'Next' : 'See the wall'}
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}
            </div>
          )}
          {beat === 'look' && (
            <>
              <p className={s.label}>
                {duck ? 'Signed under the bridge' : fresh ? 'Fresh paint' : 'Under the bridge'} ·{' '}
                {keys.length} of 12
              </p>
              <h2 data-ink-title tabIndex={-1}>
                {fresh ? layers[fresh][0] : duck ? 'Duck number three' : 'The night painters'}
              </h2>
              <p>
                {duck
                  ? ink.size === 12
                    ? 'Every window is lit. Three ducks keep watch until morning.'
                    : 'Your mark is safe. Every new print brings another piece of the city to life.'
                  : built
                    ? 'Enough paint. Set the lights before the city comes to scrub the wall.'
                    : 'Find two prints of each colour to light the wall. Follow the paint trails around the park.'}
              </p>
              <div className={s.colors}>
                {colourNames.map((name, n) => {
                  const count = keys.filter((k) => tint(k) === n).length;
                  return (
                    <button
                      key={name}
                      data-dye={n}
                      onClick={() => {
                        sound('paper');
                        change(n);
                        select(undefined);
                        ask(false);
                        jump('leads');
                      }}
                    >
                      <span>{name}</span>
                      <b>
                        {count} / 4{' '}
                        {count >= 2 ? (
                          <CircleCheck size={15} aria-label="Ready" />
                        ) : (
                          <Paintbrush size={15} aria-hidden />
                        )}
                      </b>
                    </button>
                  );
                })}
              </div>
              <div className={s.row}>
                {!built && (
                  <button
                    className={s.gold}
                    onClick={() => {
                      sound('paper');
                      const first = prints.find(
                        (id) => !ink.has(id) && keys.filter((k) => tint(id) === tint(k)).length < 2,
                      )!;
                      change(tint(first));
                      investigate(first);
                      jump('leads');
                    }}
                  >
                    <Sparkles size={17} />
                    Follow a trail
                  </button>
                )}
                {built && (
                  <button className={s.gold} onClick={() => start('lamps')}>
                    <LampWallUp size={17} />
                    {duck ? 'Relight the wall' : 'Set the lights'}
                  </button>
                )}
                <button onClick={() => jump('intro')}>
                  <Play size={16} />
                  First night
                </button>
              </div>
              <p className={s.tip}>Return from More → The viaduct.</p>
            </>
          )}
          {beat === 'leads' && (
            <>
              <div className={s.row}>
                <button onClick={() => jump('look')}>All colours</button>
                <span className={s.label} data-dye={tab}>
                  {colourNames[tab]}
                </span>
              </div>
              <div className={s.options}>
                {options.map((id, i) => (
                  <button key={id} onClick={() => investigate(id)} data-dye={tab} aria-pressed={id === pick}>
                    {ink.has(id) ? <CircleCheck size={16} /> : null}
                    {ink.has(id)
                      ? layers[id][0]
                      : ['First trace', 'Second trace', 'Third trace', 'Fourth trace'][i]}
                  </button>
                ))}
              </div>
              <p aria-live="polite">{layers[pick][hint ? 2 : 1]}</p>
              <div className={s.row}>
                {ink.has(pick) && (
                  <button onClick={() => start(pick)}>
                    <RotateCcw size={16} />
                    Play again
                  </button>
                )}
                <button
                  onClick={() => {
                    ask(!hint);
                    sound('paper');
                  }}
                >
                  {hint ? 'Hide location' : 'Show location'}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
