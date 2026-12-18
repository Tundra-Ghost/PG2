import { Collars } from './Collars';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  Film,
  Heart,
  Lock,
  Play,
  RotateCw,
  Star,
  X,
} from 'lucide-react';
import { prefersCalm } from '../../settings';
import { discover } from '../NightLine/finds';
import { Booth } from './Booth';
import { Screen } from './Screen';
import {
  aligned,
  guide,
  startPosition,
  turn,
  upright,
  wheels,
  zero,
  type Plate,
  type Twist,
  type Wheels,
} from './gears';
import { lanternSound } from './music';
import { film, reels, replies, title, witness } from './reel';
import { post, readShelf, remember, screenings, temporary } from './shelf';
import s from './Matinee.module.css';

type Stage = 'lobby' | 'align' | 'play' | 'outro';
type Props = { letters?: number[]; close: () => void };
export default function Matinee({ letters, close }: Props) {
  const [still] = useState(prefersCalm);
  const [lit] = useState(() => letters ?? post());
  const [shelf, keep] = useState(readShelf);
  const { shown, knots, open, next } = screenings(shelf, lit);
  const [id, select] = useState(next ?? 8);
  const [stage, show] = useState<Stage>('lobby');
  const [windings, wind] = useState(0);
  const [secret, flip] = useState(false);
  const [stack, save] = useState<Wheels[]>([]);
  const [compare, preview] = useState(false);
  const [advice, hint] = useState(false);
  const [beat, say] = useState<Plate>(0);
  const [reply, answer] = useState(0);
  const [tag, read] = useState(false);
  const lobby = stage === 'lobby',
    align = stage === 'align',
    outro = stage === 'outro';
  const current = stack[stack.length - 1] ?? zero;
  const locked = !open(id);
  const cost = Math.max(0, stack.length - 1);
  const best = shelf[id].turns;
  const pins = guide(id, current);
  const tip = advice ? pins?.step : undefined;
  const par = guide(id, startPosition(id))!.distance;
  const header = useRef<HTMLHeadingElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const sound = useRef<ReturnType<typeof lanternSound>>();
  const inJournal = !!letters;
  useEffect(() => {
    const out = lanternSound(inJournal);
    sound.current = out;
    return () => {
      out.dispose();
      sound.current = undefined;
    };
  }, [inJournal]);
  useEffect(() => sound.current?.score(id, stage), [id, stage]);
  useLayoutEffect(() => {
    header.current?.focus({ preventScroll: true });
    if (box.current?.parentElement) box.current.parentElement.scrollTop = 0;
  }, [stage]);

  function selectPlate(n: number) {
    if (n === id) return;
    sound.current?.cue('slide', n % 3);
    flip(false);
    select(n);
  }
  function crank() {
    wind((n) => n + 1);
    sound.current?.cue('crank');
  }
  function back(n = id) {
    sound.current?.cue('slide');
    select(n);
    show('lobby');
    flip(false);
    save([]);
    read(false);
    hint(false);
    preview(false);
    say(0);
  }
  function load(replay: boolean) {
    if (locked) return;
    sound.current?.cue('start');
    if (replay) {
      save([]);
      show('play');
    } else {
      save([startPosition(id)]);
      show('align');
    }
  }
  function move(t: Twist) {
    const next = turn(id, current, t);
    const caught = wheels.find((i) => !upright(current[i]) && upright(next[i]));
    if (aligned(next)) sound.current?.cue('clear');
    else if (caught !== undefined) sound.current?.cue('lock', caught);
    else sound.current?.cue('tick', t.wheel);
    if (aligned(next)) hint(false);
    save([...stack, next]);
  }
  function undo() {
    if (!cost) return;
    sound.current?.cue(
      'undo',
      wheels.find((i) => current[i] !== stack[cost - 1]?.[i]),
    );
    save(stack.slice(0, -1));
  }
  function advance() {
    if (beat === 2) return;
    const next = beat === 0 ? 1 : 2;
    sound.current?.cue('beat', next);
    say(next);
    if (next === 2 && cost > 0) keep(remember(id, { turns: cost }));
  }
  function thread() {
    sound.current?.cue('thread', id % 3);
    if (!shelf[id].thread) keep(remember(id, { thread: true }));
    read((x) => !x);
  }
  function finish(i: number) {
    sound.current?.cue('finale', i);
    keep(remember(id, { replies: 1 << i }));
    discover('matinee');
    say(2);
    answer(i);
    read(false);
    show('outro');
  }
  const label = locked && id === 9 ? 'Sealed reel' : title(id);
  const titleCard = id === 8 ? 'Prologue' : id === 9 ? 'Final reel' : 'Letter ' + reels.indexOf(id) + ' / 8';
  const blurb = locked
    ? id === 9
      ? 'Screen three different district letters to break the wax seal.'
      : 'Feed this neighborhood after its boss in Rule the Roost. The letter holds a glass slide.'
    : id === 8
      ? '“Admit one. Bring your own light.” A ticket from the last cinema in the park.'
      : id === 9
        ? 'Three letters, the same empty chair. Tonight we find out who it’s for.'
        : witness(id) + ' sent a strip of painted glass with the post.';
  const engraving =
    shown === 8
      ? 'Eight suppers, eight opening notes. On the underside, a dedication in German pitch names.'
      : 'Scratched on the back, “In case of time travel, please return yesterday’s ticket.”';
  const advanceLabel =
    next === 9 ? 'Open the final reel' : next !== undefined ? 'Next film' : 'Back to the reels';
  return (
    <div className={s.cinema} data-still={still || undefined} data-stage={stage} ref={box}>
      <header className={s.top}>
        {lobby ? (
          <Film aria-hidden />
        ) : (
          <button onClick={() => back()} aria-label="Return to the case">
            <ArrowLeft />
          </button>
        )}
        <h2 tabIndex={-1} ref={header}>
          {lobby ? 'The lantern cinema' : label}
        </h2>
        <button onClick={close} aria-label="Leave the cinema">
          <X />
        </button>
      </header>
      <div className={s.theatre}>
        <div className={s.stage}>
          <div className={s.dust} aria-hidden>
            {Array.from({ length: 27 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((i * 79) % 100) + '%',
                  top: ((i * 47) % 100) + '%',
                  animationDelay: -i * 0.8 + 's',
                }}
              />
            ))}
          </div>
          {lobby ? (
            <Booth still={still} id={id} turns={windings} wind={crank} reverse={() => flip(true)} />
          ) : (
            <Screen
              answer={outro ? reply : undefined}
              still={still}
              id={id}
              beat={beat}
              rotation={compare ? zero : current}
              hint={tip?.wheel}
              playing={!align}
            />
          )}
        </div>
        <section
          aria-label={lobby ? 'Reel case' : align ? 'Align the picture' : 'Screening'}
          className={s.console}
        >
          {lobby ? (
            <div className={s.roll}>
              <div className={s.eyebrow}>
                <span>Glass slides</span>
                <span>{shown} / 8 letters screened</span>
              </div>
              <div className={s.sleeves}>
                {reels.map((n, i) => (
                  <button
                    key={n}
                    aria-label={n === 9 && !open(n) ? 'Sealed reel' : title(n)}
                    aria-pressed={n === id}
                    aria-description={
                      !open(n)
                        ? 'Sealed'
                        : shelf[n].thread
                          ? 'Film and thread found'
                          : shelf[n].turns
                            ? 'Restored'
                            : 'Available'
                    }
                    data-sealed={!open(n) || undefined}
                    data-played={!!shelf[n].turns || undefined}
                    onClick={() => selectPlate(n)}
                  >
                    <span>{i === 0 ? <Clock3 /> : i === 9 ? <Star /> : '0' + i}</span>
                    {!open(n) ? (
                      <Lock />
                    ) : shelf[n].thread ? (
                      <Heart fill="currentColor" />
                    ) : shelf[n].turns ? (
                      <CircleCheck />
                    ) : null}
                  </button>
                ))}
              </div>
              <article aria-live="polite" className={s.ticket}>
                <small>
                  {titleCard}
                  {best ? ' · Best ' + best + ' turns · Par ' + par : ''}
                </small>
                <h3>{label}</h3>
                <p>{secret ? engraving : blurb}</p>
              </article>
              {locked ? (
                <button className={s.primary} onClick={() => selectPlate(next ?? 8)}>
                  Find an open reel
                  <ChevronRight />
                </button>
              ) : windings === 0 ? (
                <button className={s.primary} onClick={crank}>
                  <RotateCw /> Wind the projector
                </button>
              ) : (
                <div className={s.row}>
                  {best && <button onClick={() => load(false)}>Realign</button>}
                  <button className={s.primary} onClick={() => load(!!best)}>
                    <Play fill="currentColor" />
                    {best ? 'Watch again' : 'Fit the slide'}
                  </button>
                </div>
              )}
              <small className={s.fine}>
                {temporary()
                  ? 'Storage unavailable · Kept for this visit only'
                  : shown === 8 && knots === 8
                    ? 'All threads found · Look behind the lantern'
                    : knots > 0
                      ? 'Red threads · ' + knots + ' / 8'
                      : 'A picture in three layers · No time limit'}
              </small>
            </div>
          ) : align ? (
            <Collars
              id={id}
              current={current}
              cost={cost}
              par={par}
              tip={tip}
              move={move}
              undo={undo}
              play={() => {
                show('play');
                sound.current?.cue('start');
              }}
              help={() => {
                sound.current?.cue('hint');
                hint(!advice);
              }}
              compare={compare}
              preview={() => {
                sound.current?.cue('slide');
                preview(!compare);
                hint(false);
              }}
            />
          ) : (
            <div className={s.movie}>
              <div className={s.eyebrow}>
                <span>{outro ? 'After the credits' : titleCard}</span>
                {outro ? <span>Last light</span> : <span>{beat + 1} / 3</span>}
              </div>
              <div aria-live="polite" aria-atomic="true">
                <div key={stage + beat + String(tag)} className={s.line}>
                  <h3>{tag || outro ? 'Rue, cinema usher' : witness(id)}</h3>
                  <p>{outro ? replies[reply][1] : tag ? film[id][3] : film[id][beat]}</p>
                </div>
              </div>
              {outro ? (
                <>
                  <p className={s.prize}>
                    <Film />
                    The usher’s reel · Lost property
                  </p>
                  <button className={s.primary} onClick={() => back()}>
                    Back to the reels
                  </button>
                </>
              ) : beat === 2 && id === 9 ? (
                <>
                  <p className={s.own}>How does Rue answer?</p>
                  {replies.map(([text], i) =>
                    i < 2 || knots >= 3 ? (
                      <button key={i} onClick={() => finish(i)}>
                        {!!((shelf[9].replies ?? 0) & (1 << i)) && <CircleCheck />}
                        {text}
                      </button>
                    ) : null,
                  )}
                  {knots < 3 && (
                    <small className={s.fine}>A third answer is tied up in three red threads.</small>
                  )}
                </>
              ) : beat === 2 ? (
                <>
                  <div className={s.row}>
                    <button
                      className={s.knot}
                      aria-label="Read the red thread"
                      aria-pressed={tag}
                      onClick={thread}
                    >
                      <svg viewBox="0 0 48 36" fill="none" aria-hidden>
                        <path
                          d="M2 30Q27 26 34 6C48 -1 46 28 19 16Q2 0 6 17Q9 24 24 15L35 32"
                          stroke="currentColor"
                          strokeWidth="3"
                        />
                        <circle cx="23" cy="16" r="5" fill="#ffd087" />
                      </svg>
                    </button>
                    <button className={s.primary} onClick={() => back(next ?? id)}>
                      {advanceLabel}
                      <ChevronRight />
                    </button>
                  </div>
                  <small className={s.fine}>
                    {tag
                      ? id === 8
                        ? 'Rue’s note · Opening reel'
                        : 'Rue’s notes · ' + knots + ' / 8 district threads'
                      : cost === par
                        ? 'Perfect alignment · ' + par + ' turns'
                        : id === 8
                          ? 'Find more slides in Winter lights.'
                          : 'Film restored · ' + shown + ' / 8'}
                  </small>
                </>
              ) : (
                <button className={s.primary} onClick={advance}>
                  Continue <ChevronRight />
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
