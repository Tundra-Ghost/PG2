import {useClaimSettingsCorner} from '../SettingsGear/SettingsGear';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Heart, Settings, ArrowLeft, Zap, Crown } from 'lucide-react';
import Board from '../Board/Board';
import { chessEngine } from '@pigeon-chess/game-core';
import type { AppSettings } from '../../settings';
import { coo, playChime } from '../../sfx';
import { playCardFlip, playResult } from '../../sound';
import { menuTrackFor, setMusic } from '../../music';
import {
  type Run,
  fresh,
  paths,
  claim,
  goals,
  launch,
  advance,
  reply,
  interrupt,
  canBurst,
  gifts,
  offers,
  restore,
  serialize,
  lose,
} from './rush';
import s from './Rush.module.css';
const Actor = lazy(() => import('./Actor'));
const key = 'pigeon-chess:crown-run:1';
function load() {
  try {
    return restore(localStorage.getItem(key) ?? '');
  } catch {
    return fresh();
  }
}
const scenes = [
  ['Regent', 'Every perch in this park belongs to the Crown. Even yours.'],
  ['Pip', 'You stole a hat, Regent. Let’s see you hold a table.'],
  ['Regent', 'My watch has the fountain surrounded.'],
  ['Pip', 'I know a shortcut through the lights.'],
  ['Regent', 'Hear those wings? That’s the whole roof coming down.'],
  ['Pip', 'One last table. Winner takes the skyline.'],
];
const stops = ['', 'South Gate', 'The Fountain', 'Neon Crossing', 'The Rookery', 'Crown Heights'];
type Props = {
  settings: AppSettings;
  onMenu: () => void;
  onClassic: () => void;
  onSettings: () => void;
  paused: boolean;
};
export default function Rush({ settings, onMenu, onClassic, onSettings, paused }: Props) {
  useClaimSettingsCorner();
  const [r, set] = useState(load);
  const [line, speak] = useState(0);
  const [confirm, ask] = useState(false);
  const [saved, store] = useState(true);
  const { phase, stage, board, remaining, loot } = r;
  const fight = phase === 'fight';
  const black = board.turn === 'black';
  const offer = canBurst(r);
  const [title, desc, budget] = goals[r.goal];
  const [name, words] =
    phase === 'won'
      ? ['Pip', 'The tables are free. Who’s got next?']
      : phase === 'failed'
        ? ['Regent', 'Come back when you’ve got a flock.']
        : phase === 'lost'
          ? ['Pip', 'One more flight. I’ve seen the gaps.']
          : phase === 'loot'
            ? ['Pip', 'Another table freed. What can we take with us?']
            : scenes[phase === 'intro' ? line : stage];
  useEffect(() => {
    try {
      localStorage.setItem(key, serialize(r));
      store(true);
    } catch {
      store(false);
    }
  }, [r]);
  useEffect(() => {
    if (!fight || !black || paused || confirm) return;
    const timer = setTimeout(() => set(reply(r)), offer ? 1850 : 510);
    return () => clearTimeout(timer);
  }, [r, black, paused, confirm, offer, fight]);
  useEffect(() => {
    if (phase === 'intro' && line === 0 && !paused) {
      const id = setTimeout(() => speak(1), 3600);
      return () => clearTimeout(id);
    }
  }, [phase, line, paused]);
  useEffect(() => {
    setMusic(fight ? 'battle-fast' : 'bgm-menu');
    return () => setMusic(menuTrackFor(new Date().getHours()));
  }, [fight]);
  useEffect(() => {
    if (phase === 'won' || phase === 'loot') playResult('win');
    else if (phase === 'lost' || phase === 'failed') playResult('loss');
    else if (!fight) coo(name === 'Regent');
  }, [phase, name, fight]);
  const next = (run: Run) => {
    playCardFlip();
    ask(false);
    set(run);
  };
  const portrait = (dark: boolean) => (
    <div className={s.portrait} data-rival={dark}>
      <Suspense fallback={null}>
        <Actor dark={dark} />
      </Suspense>
    </div>
  );
  return (
    <main className={s.run} data-fight={fight} data-scene={stage <= 2 ? 0 : stage <= 4 ? 1 : 2}>
      <header className={s.head}>
        <button onClick={onMenu}>
          <ArrowLeft />
          Park
        </button>
        <strong>
          {stage} / 5 · {stops[stage]}
        </strong>
        <span>
          <Heart size={18} fill="currentColor" /> {r.lives}
        </span>
        <button onClick={onSettings} aria-label="Settings">
          <Settings />
        </button>
      </header>
      {!saved && <div role="alert">Device storage unavailable. This run is temporary.</div>}
      {fight ? (
        <section className={s.arena}>
          <div className={s.side}>
            <div className={s.rival}>
              {portrait(true)}
              <b>Regent</b>
            </div>
            <div className={s.log}>
              <small>Move history</small>
              {board.moveHistory.slice(-10).map((m, i) => (
                <div key={i}>
                  {m.move.playerColor === 'white' ? 'Pip' : 'Regent'} <b>{m.notation}</b>
                </div>
              ))}
            </div>
            <div className={s.count}>
              Pip · White <strong>{remaining}</strong> moves left
            </div>
            <button onClick={() => ask(!confirm)}>{confirm ? 'Cancel' : 'Concede'}</button>
            {confirm && <button onClick={() => next(lose(r))}>Lose 1 life</button>}
          </div>
          <div className={s.center}>
            <div className={s.turn} aria-live="polite">
              {black
                ? 'Regent to move'
                : chessEngine.isInCheck(board, 'white')
                  ? 'In check · Protect your king'
                  : 'Your move'}{' '}
              · {remaining} left
            </div>
            <Board
              state={board}
              controlColor="white"
              board3d={settings.board3d}
              showCoordinates={settings.showCoordinates}
              autoQueen={settings.autoQueen}
              showLegalMoves={settings.showLegalMoves}
              onMove={(m) => {
                if (!confirm) set(advance(r, m));
              }}
            />
          </div>
          <aside className={s.deck}>
            <div className={s.goal}>
              <div className={s.art} />
              <small>{title}</small>
              <strong>{desc}</strong>
              <span>
                {r.taken} taken · {r.checks} checks
              </span>
            </div>
            <button
              key={board.moveHistory.length}
              className={s.interrupt}
              disabled={!offer}
              onClick={() => {
                playChime('play');
                set(interrupt(r));
              }}
            >
              <Zap fill="currentColor" />
              {offer ? 'Steal turn!' : r.burst ? 'Wingbeat' : 'Wingbeat spent'}
            </button>
            <div className={s.help}>
              {r.burst
                ? 'Tap during Regent’s turn to move again. Once per fight, except on check.'
                : 'Recharges next fight.'}
            </div>
            {loot.map((g) => (
              <details key={g}>
                <summary>{gifts[g][0]}</summary>
                {gifts[g][1]}
              </details>
            ))}
          </aside>
        </section>
      ) : (
        <section className={s.stage}>
          <div className={s.crown}>
            <Crown />{' '}
            {phase === 'intro'
              ? 'Crown Run'
              : phase === 'loot'
                ? 'Pick a relic'
                : phase === 'path'
                  ? 'Choose a fight'
                  : phase === 'lost'
                    ? 'Table lost'
                    : phase === 'won'
                      ? 'Park reclaimed'
                      : 'Run over'}
          </div>
          <div className={s.bottom}>
            <div className={s.talk} key={name + phase}>
              {portrait(name === 'Regent')}
              <div aria-live="polite">
                <small>{name}</small>
                {words}
              </div>
            </div>
            {phase === 'intro' && (
              <>
                <p>Free five tables. Three lives. A new flock every run.</p>
                <div className={s.choices}>
                  <button onClick={onClassic}>Classic towers</button>
                  <button
                    className={s.primary}
                    onClick={() => {
                      speak(1);
                      next({ ...r, phase: 'path' });
                    }}
                  >
                    Start run
                  </button>
                </div>
              </>
            )}
            {phase === 'path' && (
              <>
                <p>Meet the objective or checkmate before your moves run out.</p>
                <div className={s.choices}>
                  {paths(r).map((g) => (
                    <button key={g} onClick={() => next(launch(r, g))}>
                      <small>
                        {goals[g][0]} · {goals[g][2] + (loot.includes('clock') ? 2 : 0)} moves
                      </small>
                      {goals[g][1]}
                    </button>
                  ))}
                </div>
              </>
            )}
            {phase === 'loot' && (
              <div className={s.choices}>
                {offers(r).map((g) => (
                  <button key={g} onClick={() => next(claim(r, g))}>
                    <small>{gifts[g][0]}</small>
                    {gifts[g][1]}
                  </button>
                ))}
              </div>
            )}
            {phase === 'lost' && (
              <div className={s.choices}>
                <button onClick={() => next(launch(r, r.goal))}>
                  Retry · {budget + (loot.includes('clock') ? 2 : 0)} moves
                </button>
                <button onClick={() => next({ ...r, phase: 'path' })}>Change route</button>
              </div>
            )}
            {(phase === 'failed' || phase === 'won') && (
              <div className={s.choices}>
                <button onClick={onClassic}>Classic towers</button>
                <button
                  className={s.primary}
                  onClick={() => {
                    speak(0);
                    next(fresh());
                  }}
                >
                  New run
                </button>
              </div>
            )}
            {phase !== 'intro' && phase !== 'won' && phase !== 'failed' && (
              <button className={s.link} onClick={onClassic}>
                Classic towers
              </button>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
