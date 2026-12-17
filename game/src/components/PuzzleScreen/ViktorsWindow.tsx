import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { effectsHidden, effectOutput } from '../../effectsBus';
import { audio } from '../../sfx';
import { getSoundOptions, playClick } from '../../sound';
import s from './ViktorsWindow.module.css';

// Glass harmonics. Each quarter answers a little higher, then the lead
// frame resonates with a low note when the four colours meet.
function ring() {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  if (!sfxEnabled || !sfxVolume || effectsHidden()) return;
  const ac = audio();
  if (!ac) return;
  const gate = ac.createGain();
  gate.gain.value = sfxVolume;
  gate.connect(effectOutput(ac));
  const start = ac.currentTime;
  [392, 493.88, 659.25, 880, 196].forEach((freq, i) => {
    const at = start + 0.124 * i;
    for (const [ratio, peak, decay] of [
      [1, 0.074, 0.96],
      [2.47, 0.02, 0.36],
      [4.21, 0.008, 0.16],
    ]) {
      const osc = ac.createOscillator();
      osc.frequency.value = freq * ratio;
      const amp = ac.createGain();
      amp.gain.setValueAtTime(0.0001, at);
      amp.gain.exponentialRampToValueAtTime(peak, at + 0.006);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      osc.connect(amp).connect(gate);
      osc.start(at);
      osc.stop(at + decay + 0.03);
    }
  });
  return () => {
    const now = ac.currentTime;
    gate.gain.setValueAtTime(gate.gain.value, now);
    gate.gain.linearRampToValueAtTime(0, now + 0.008);
  };
}

const lead = '#14132c';
const gold = '#ffcc7f';
const colours = ['#ff9560', '#53d7d2', '#cd91ff', '#ffdb70'];
const petals = Array.from({ length: 16 }, (_, i) => i);

function Rose() {
  return (
    <svg viewBox="-96 -96 192 192" aria-hidden="true">
      <circle r="90" fill="#0a111e" stroke={gold} strokeWidth="2" />
      <circle r="85" fill="#544042" stroke="#9c7047" strokeWidth="3" />
      {petals.map(i => (
        <g
          key={i}
          transform={'rotate(' + 22.5 * i + ')'}
          stroke={lead}
          strokeWidth="2"
          strokeLinejoin="round"
        >
          <path d="M-15-78L0-86 15-78 9-46-9-46Z" fill="#273853" />
          <path
            className={s.pane}
            style={{ '--delay': (i % 4) * 0.113 + 's' } as CSSProperties}
            fill={colours[Math.floor(i / 4)]}
            d="M0-82L13-74 7-53 0-46-7-53-13-74Z"
          />
          <path d="M-10-68L0-74 10-68 0-55Z" fill="#153250" strokeWidth="1.35" />
          <path d="M0-71L5-66 0-60-5-66Z" fill={gold} stroke="none" />
          <path
            d="M-12-75Q0-85 12-75M-11-73L-5-52M11-73L5-52"
            fill="none"
            stroke="#ffcf8b"
            strokeWidth="1.6"
          />
          <circle cy="-87" r="3" fill={gold} />
        </g>
      ))}
      <circle r="51" fill="#1e2242" stroke={lead} strokeWidth="3" />
      <circle r="49" fill="#54618b" stroke={gold} strokeWidth="2" />
      <g fill="none" stroke={lead} strokeWidth="1.45">
        <path d="M-48 1L1-48M-43 20L20-43M-33 33L33-33M-19 44L44-19M3 48L48 3" />
        <path d="M-48-1L1 48M-43-20L20 43M-33-33L33 33M-19-44L44 19M3-48L48-3" />
      </g>
      <path d="M5-36L9-22 20-18 9-15 5-3 1-15-12-18 1-22Z" fill={gold} />
      <path d="M-15 16L-11 21-15 26-19 21Z M22 4L27 11 22 18 17 11Z" fill="#acdbff" />
      <g className={s.bird} stroke={lead} strokeWidth="2" strokeLinejoin="round">
        <circle r="47" fill="#ffe397" />
        <path
          d="M-43 16L-36-8-28 2-20-11-10 6 2-9 17 2 27-19 32-3 38-8 44 13Q36 41 0 47Q-33 44-43 16"
          fill="#df8847"
          stroke="#eeac5d"
        />
        <path d="M-23-13L-36-8-22-5Z" fill="#9e4633" />
        <path d="M-20-4Q-31-21-15-24Q-4-27 3-14L12 0 34 10 25 17 36 26 0 24Q-30 25-20-4Z" fill="#3b3977" />
        <path d="M-20-6Q-12 1 4-11L8-5Q-2 10-23 1Z" fill="#31bba9" />
        <path d="M-22 3Q-5 14 9-4L11 2Q-2 20-23 10Z" fill="#b6639d" />
        <path d="M-6 9Q5-8 31 13L21 18 36 26 5 21Z" fill="#7387b6" />
        <path d="M-3 8Q3 4 13 7L7 15 18 9 11 20-2 16Z" fill="#bfddf3" />
        <circle cx="-15" cy="-14" r="4" fill="#ffb338" />
        <circle cx="-16" cy="-14" r="1" fill={lead} />
        <path d="M-22-22L-30-34-21-29-18-42-11-31-4-39-6-25Z" fill="#fff9cc" />
        <path d="M-22-24L-7-27M-19-34L-16-26" stroke="#ab7148" fill="none" />
        <path d="M-15 22V29H-20M-7 23V29H-12" strokeWidth="3" fill="none" />
        <path d="M-32 30H33L25 37H-24Z" fill="#825754" />
      </g>
    </svg>
  );
}

/** The window is earned from actual starter solves. Lighting it is local,
 * reversible and silent until the player opens the latch. */
export default function ViktorsWindow() {
  const [lit, light] = useState(false);
  const description = useId();
  const stop = useRef<ReturnType<typeof ring>>();
  useEffect(() => () => stop.current?.(), []);
  return (
    <button
      className={s.latch}
      type="button"
      aria-label="Viktor’s window"
      aria-pressed={lit}
      aria-describedby={description}
      onClick={() => {
        stop.current?.();
        if (lit) playClick();
        else {
          stop.current = ring();
          window.dispatchEvent(new Event('pigeon:window'));
        }
        light(!lit);
      }}
    >
      <Rose />
      <span className={s.caption}>
        <small>Workshop complete</small>
        <strong>Viktor’s window</strong>
        <span id={description} aria-live="polite">
          {lit ? 'He folded the last puzzle into a crown.' : 'Light the glass'}
        </span>
      </span>
    </button>
  );
}
