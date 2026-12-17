import { useState } from 'react';
import { playRail } from '../../sfx';
import { Lantern } from './Lantern';
import s from './Night.module.css';

// The old route has two equally true endings. Let them talk across the tracks.
export function LastPost({ east, west, exit }: { east: boolean; west: boolean; exit: () => void }) {
  const [answers, set] = useState<number[]>([]);
  const both = east && west;
  const connected = answers.length >= 4;
  function call(at: number) {
    const notes = answers.length && answers[answers.length - 1] === at ? [at] : [...answers, at];
    set(notes);
    playRail(notes.length === 4 ? 'train' : 'relay', at === 1 ? 4 : 1);
  }
  return (
    <div className={s.letter}>
      <small>Return post · Moss Street</small>
      <h3>{both ? 'Both windows lit' : east ? 'Amber lamp earned' : 'Blue lamp earned'}</h3>
      <div className={s.platform}>
        {east && (
          <button aria-label="Ring the amber lamp" onClick={() => call(1)}>
            <Lantern />
          </button>
        )}
        {west && (
          <button aria-label="Ring the blue lamp" onClick={() => call(2)}>
            <Lantern blue />
          </button>
        )}
      </div>
      <p role="status">
        {connected
          ? 'A slip of paper falls out of the lining.'
          : !answers.length
            ? both
              ? 'Two lamps now burn on the park table. One calls, the other answers. Twice each.'
              : east
                ? 'The amber lamp now burns by the courier. Pip will keep it lit.'
                : 'The blue lamp now burns by the crown. Every lost bird has a place to land.'
            : !both
              ? 'A single bell. The other end of the line is quiet.'
              : [
                  '',
                  'One bell. Across the tracks a window opens.',
                  'An answer. A beak taps the glass.',
                  'They take turns. Once more.',
                ][answers.length]}
      </p>
      {connected && (
        <div className={s.postscript}>
          <svg
            viewBox="0 0 280 94"
            role="img"
            aria-label="Three silhouettes in the train window. The smallest bird sits between its two guardians."
          >
            <defs>
              <linearGradient id="mail-dawn" x2="0" y2="1">
                <stop stopColor="#415d7d" />
                <stop offset="1" stopColor="#ffc476" />
              </linearGradient>
            </defs>
            <rect width="280" height="94" fill="#282235" rx="5" />
            <rect x="13" y="9" width="254" height="72" rx="14" fill="url(#mail-dawn)" />
            <circle cx="160" cy="58" r="16" fill="#fff3c3" />
            <path
              fill="#452442"
              opacity=".56"
              d="M13 72h12V45h16V36h12v28h49V42h7V25h4V15h2V25h4v17h7v21h53V40h37v20h14V34h12v26h23v17H13z"
            />
            {[0, 1, 2].map((i) => (
              <g
                key={i}
                transform={
                  ['translate(76,81)', 'translate(140,81) scale(.6)', 'translate(206,81) scale(-1,1)'][i]
                }
              >
                <path
                  fill="#22172e"
                  d="M-39 0Q-23-6-16-24Q-13-32-6-35Q-1-38-2-44C-5-63 23-68 25-49L36-43 24-42Q15-40 24-25Q31-11 17 0Z"
                />
                <circle cx="17" cy="-50" r="2" fill="#ffe69a" />
                <path d="M-25-7Q-9-27 6-22M-14-7Q-6-17 5-16" stroke="#937497" fill="none" strokeWidth="2" />
              </g>
            ))}
          </svg>
          <p>
            “Magpie, the little one you brought in last night says the seat is too big. I told her that’s what
            the aisle is for. Move over.”
          </p>
          <small>— Moss · first train, Sunday</small>
        </div>
      )}
      <button className={s.action} onClick={exit}>
        See the park lights
      </button>
    </div>
  );
}
