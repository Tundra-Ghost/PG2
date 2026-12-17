import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { useFinds, discover } from '../NightLine/finds';
import { punchFare } from '../NightLine/mail';
import { playRail } from '../../sfx';
import { RotateCcw, SkipForward, Ticket } from 'lucide-react';
import { crossing, duration, playCrossing, playSeat, punch, route } from './NightLineScore';
import s from './NightLine.module.css';

const numerals = ['I', 'II', 'III', 'IV', 'V'];

// A brass paper theatre. The resting pose shows the complete scene even
// if the player skips the crossing or disables animation.
function Theatre({ note, strike }: { note: number; strike: number }) {
  const id = useId();
  const paint = (layer: string) => 'url(#' + id + layer + ')';
  return (
    <svg viewBox="0 0 640 212" role="img" aria-label="Five pigeons greet the midnight train above the city.">
      <defs>
        <linearGradient id={id + 'sky'} x2="0" y2="1">
          <stop stopColor="#111935" />
          <stop offset=".38" stopColor="#584275" />
          <stop offset=".78" stopColor="#ee936c" />
        </linearGradient>
        <linearGradient id={id + 'river'} x2="0" y2="1">
          <stop stopColor="#c37770" />
          <stop offset="1" stopColor="#493054" />
        </linearGradient>
        <radialGradient id={id + 'halo'}>
          <stop stopColor="#ffd47d" stopOpacity=".9" />
          <stop offset="1" stopColor="#ffae72" stopOpacity="0" />
        </radialGradient>
        <pattern id={id + 'city'} width="148" height="128" patternUnits="userSpaceOnUse" y="61">
          <path fill="#392842" d="M0 38h25V18h4v-8h5V0h2v10h6v8h3v44h14V28h17v18h8V37h34v16h8V22h22v106H0Z" />
          <path
            stroke="#faac72"
            strokeWidth="4"
            strokeDasharray="3 5"
            d="M5 48h17m9-25h11m-11 7h8m22 4h12m20 11h16m21-16h13m-13 7h13"
          />
        </pattern>
        <pattern id={id + 'bridge'} width="98" height="96" patternUnits="userSpaceOnUse" y="134">
          <path fill="#170f21" d="M0 0h98v96h-7V64a42 42 0 0 0-84 0v32H0Z" />
          <path
            stroke="#ae784c"
            fill="none"
            strokeWidth="2"
            d="M0 5h98M3 96V64a46 46 0 0 1 92 0v32M7 10h84"
          />
        </pattern>
        <g id={id + 'car'}>
          <rect width="132" height="35" rx="7" fill="#25304d" stroke="#ebb267" strokeWidth="2" />
          <path stroke="#f6d69e" strokeWidth="12" strokeDasharray="9 4" d="M10 14h113" />
          <path stroke="#cc6048" strokeWidth="6" d="M2 27h128" />
          <path stroke="#ffdf97" strokeWidth="1.5" d="M2 24h128M2 30h128" />
          <path stroke="#14182f" strokeWidth="8" d="M31 7v27m69-27v27" />
        </g>
        <g id={id + 'bird'} strokeLinecap="round" strokeLinejoin="round">
          <path d="M-3 -7v8h-4m13-8v8H2" fill="none" stroke="#c67047" strokeWidth="2.5" />
          <path
            d="M18-33l-6-3c-1-7-11-7-13 0C-5-22-16-18-29-6l16-4C-8-2 6-2 10-13c4-9-4-13 2-18Z"
            fill="#131327"
            stroke="#ffd285"
            strokeWidth="1.3"
          />
          <path d="M-1-27q3 6 11 4l1 5q-10 1-13-5Z" fill="#6eaca4" />
          <path d="M-3-22Q7-13-16-10Z" fill="#69618b" />
          <path stroke="#101024" strokeWidth="2" d="M-9-18l4 6m-8-2l3 4" />
          <circle cx="8" cy="-36" r="1.8" fill="#ffce78" />
        </g>
      </defs>
      <rect width="640" height="212" fill={paint('sky')} />
      <circle cx="471" cy="58" r="136" fill={paint('halo')} />
      <circle cx="471" cy="58" r="43" fill="#ffe7ad" />
      <path fill="#ffcd8e" d="M481 25q30 6 23 47l-6-25Z" />
      <path
        stroke="#ffe9b9"
        strokeWidth="2"
        strokeDasharray="2 45 1 67 2 87"
        d="M16 31h592M17 62l600-54M53 16l549 43"
      />
      <rect y="61" width="640" height="100" fill={paint('city')} />
      <rect y="161" width="640" height="51" fill={paint('river')} />
      <path
        stroke="#ffc979"
        strokeWidth="2"
        strokeDasharray="6 9 10 15 4 6 9 14"
        opacity=".6"
        d="M1 163h639M38 171h580M63 186h555M31 191h555"
      />
      <path
        fill="#171934"
        d="M0 88h59V69h13v-7h17v7h11v45h31V66h7V53h6V38h6v-9h4V7h3v22h4v9h6v15h6v13h7v51h25V98h37V66h8V55h13v11h6v51h123V86h39v25h98V80h24V62h6V45h9V33h17v12h9v17h5v18h41v58H0Z"
      />
      <path
        stroke="#ffcb79"
        strokeWidth="3"
        strokeDasharray="3 4"
        d="M141 73h31m-31 8h31m-22-38h15m-15 7h14m84 24h15m-15 7h13m302-18h27m-27 8h27m-27 8h27"
      />
      <path
        stroke="#171124"
        fill="none"
        strokeWidth="2"
        d="M30 134V24M610 24v110M0 32q125 56 290 41T640 32M0 71q258 33 640-13"
      />
      <g className={s.train}>
        <path fill="#ffe091" opacity=".3" d="M45 116l-148-16v34H45Z" />
        <use href={'#' + id + 'car'} x="44" y="98" />
        <use href={'#' + id + 'car'} x="184" y="98" />
        <use href={'#' + id + 'car'} x="324" y="98" />
        <use href={'#' + id + 'car'} x="464" y="98" />
        <circle cx="44" cy="120" r="51" fill={paint('halo')} />
        <circle cx="44" cy="120" r="5" fill="#fff4c4" />
        <circle cx="596" cy="120" r="4" fill="#fc6443" />
      </g>
      <rect y="134" width="640" height="78" fill={paint('bridge')} />
      <path fill="#0b1020" stroke="#cf955c" strokeWidth="2" d="M-1 197h642v17H-1Z" />
      {numerals.map((n, i) => (
        <g key={n} transform={'translate(' + (96 + i * 112) + ' 196) scale(' + (i < 3 ? 1 : -1) + ' 1)'}>
          <g key={note === i + 1 ? strike : 0} data-voice={note === i + 1} className={s.singer}>
            <circle cy="-31" r="47" fill={paint('halo')} />
            <use href={'#' + id + 'bird'} />
          </g>
        </g>
      ))}
    </svg>
  );
}

export function NightLine() {
  const finds = useFinds();
  const [fare, flip] = useState(false);
  const [seats, stamp] = useState<number[]>([]);
  const { ordered, sum } = punchFare(seats);
  const paid = finds.has('fare');
  const [count, setCount] = useState(finds.has('nightline') ? route.length : 0);
  const [last, setLast] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [{ voice, hits }, sound] = useState({ voice: 0, hits: 0 });
  function setVoice(voice: number) {
    sound((prev) => ({ voice, hits: prev.hits + 1 }));
  }
  const cancel = useRef<() => void>();
  const box = useRef<HTMLElement>(null);
  const solved = count === route.length;
  const clue = useId();

  function finish() {
    cancel.current?.();
    setVoice(0);
    setPlaying(false);
  }
  function start() {
    setPlaying(true);
    const cut = playCrossing();
    const timers = crossing.map(({ seat, time }) => setTimeout(() => setVoice(seat), time * 1000));
    timers.push(setTimeout(finish, duration * 1000));
    cancel.current = () => {
      timers.forEach(clearTimeout);
      cut?.();
      cancel.current = undefined;
    };
  }
  useEffect(() => {
    function hide() {
      if (document.hidden) finish();
    }
    document.addEventListener('visibilitychange', hide);
    return () => {
      cancel.current?.();
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);
  useEffect(() => {
    if (solved) box.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [solved]);

  function strike(seat: number) {
    playSeat(seat);
    setLast(seat);
    if (solved) {
      finish();
      setVoice(seat);
      if (fare && !paid) {
        const next = seats.length === 4 || !ordered ? [seat] : [...seats, seat];
        stamp(next);
        if (punchFare(next).paid) {
          discover('fare');
          playRail('train', 3);
        }
      }
      return;
    }
    const next = punch(count, seat);
    setCount(next);
    if (next === route.length) {
      window.dispatchEvent(new Event('pigeon:nightline'));
      start();
    }
  }

  return (
    <section data-solved={solved} ref={box} className={s.box} aria-label="The dealer’s stamp">
      <div className={s.title}>
        <Ticket size={18} aria-hidden />
        {solved ? 'Five Birds on the Night Line' : 'Five seats · Six stops'}
      </div>
      <div className={s.keys} role="group" aria-describedby={clue} aria-label="Ticket punches">
        {numerals.map((n, i) => (
          <button
            key={n}
            type="button"
            aria-label={'Seat ' + (i + 1)}
            data-lit={(solved ? voice : last) === i + 1}
            onClick={() => strike(i + 1)}
          >
            {n}
          </button>
        ))}
      </div>
      <p className={s.clue} id={clue}>
        {fare
          ? 'Stamp four different seats in rising order. They must add up to the fare in the courier’s mail.'
          : solved
            ? 'Play the seats to call the birds.'
            : 'Odd seats up. Even seats down. Home to the first.'}
      </p>
      <div role="status" aria-atomic="true">
        {fare ? (
          <div className={s.ticket}>
            {paid ? (
              <>
                <b>PAID · XIII</b>
                <span>Take your ticket to Lost &amp; Found in the park. Look inside the mail.</span>
              </>
            ) : (
              <>
                <b>{seats.length ? seats.join(' + ') + ' = ' + sum : '○ · ○ · ○ · ○'}</b>
                <span>
                  {!ordered
                    ? 'Only higher seats. Your next punch starts over.'
                    : seats.length === 4
                      ? 'Wrong fare. Your next punch starts over.'
                      : 'Trip 00 · ' + seats.length + ' of 4 punches'}
                </span>
              </>
            )}
          </div>
        ) : solved ? (
          <div className={s.ticket}>
            <b>NO. 00 · THE LAST LOCAL</b>
            <span>At midnight the lens sees what the eye forgets.</span>
          </div>
        ) : (
          <div className={s.stops}>
            <span className={s.sr}>
              {count
                ? count + ' of six stops punched'
                : last
                  ? 'Start again at seat one.'
                  : 'No stops punched'}
            </span>
            {route.map((n, i) => (
              <i key={i} aria-hidden>
                {i < count ? numerals[n - 1] : ''}
              </i>
            ))}
          </div>
        )}
      </div>
      {solved && finds.has('mail') && (
        <button
          type="button"
          className={s.turn}
          onClick={() => {
            finish();
            stamp([]);
            flip(!fare);
            playRail('punch', 2);
          }}
        >
          {fare ? 'Return to the theatre' : 'Turn the ticket over'}
        </button>
      )}
      {solved && !fare && (
        <div
          className={s.show}
          data-running={playing}
          style={{ '--duration': duration + 's' } as CSSProperties}
        >
          <Theatre note={voice} strike={hits} />
          <button type="button" onClick={playing ? finish : start}>
            {playing ? <SkipForward size={17} aria-hidden /> : <RotateCcw size={17} aria-hidden />}
            {playing ? 'Skip crossing' : 'Replay crossing'}
          </button>
        </div>
      )}
    </section>
  );
}
