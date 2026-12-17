import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bell, BookOpen, Check, Headphones, Music2, Pause, Undo2, Zap } from 'lucide-react';
import { playRail } from '../../sfx';
import { Board } from './Board';
import { beats, nameOf } from './movement';
import { back, board, guide, keep, move, type Score } from './score';
import { chord, tones } from './chords';
import s from './Belfry.module.css';

type Props = {
  score: Score;
  three: boolean;
  commit: (s: Score) => void;
  explain: () => void;
  leave: () => void;
  paused: boolean;
};
const directions = {
  rook: 'Slide straight along a row or column.',
  bishop: 'Slide diagonally, staying on the same color.',
  knight: 'Jump two squares, then one sideways. Walls don’t block a jump.',
};

export function MusicBox({ score, three, commit, explain, leave, paused }: Props) {
  const b = board(score);
  const { voice, study, pins, valid, full, channel, last, lift } = b;
  const at = score.path.length;
  const [cue, say] = useState('');
  const [offered, offer] = useState(false);
  const [song, play] = useState<number>();
  const stop = useRef<(() => void)[]>([]);
  const playing = song !== undefined;
  const prefix = voice.kind[0].toUpperCase() + voice.kind.slice(1);
  const tip = offered ? guide(score) : undefined;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    return () => {
      for (const cancel of stop.current) cancel();
    };
  }, []);
  useEffect(() => {
    if (paused) play(undefined);
    if (!playing || paused) {
      for (const cancel of stop.current) cancel();
      stop.current = [];
      return;
    }
    if (song > 0) {
      const cancel = chord(channel, song - 1, false);
      if (cancel) stop.current.push(cancel);
    }
    const id = setTimeout(
      () => play(song === at ? undefined : song + 1),
      song === 0 ? 285 : song === at ? 1170 : 740,
    );
    return () => clearTimeout(id);
  }, [song, playing, channel, at, paused]);
  function reset() {
    say('');
    offer(false);
  }
  function pick(to: number) {
    if (paused || playing) return;
    const next = move(score, to);
    if (next !== score) {
      reset();
      chord(channel, at);
      commit(next);
      return;
    }
    const mirror = b.echoes.findIndex((path) => path[at - 1] === to);
    playRail('point');
    if (full)
      say(
        valid
          ? 'This line is complete. Keep the take or undo a beat.'
          : 'Four beats played. Undo a beat or ask for a hint.',
      );
    else if (to === b.position) say(directions[voice.kind]);
    else if (study.walls.includes(to)) say(nameOf(to) + ' is a wall. ' + directions[voice.kind]);
    else if (to === voice.latch?.at && lift > at + 1)
      say('Wait for the echo. That pin opens on beat ' + lift + '.');
    else if (to === voice.bell && at < 3)
      say('Land on the bell on the fourth move. Finish both gold notes first.');
    else if (mirror >= 0) say('The blue and violet players are recordings. You move the ' + voice.kind + '.');
    else say(nameOf(to) + ' is out of reach. ' + directions[voice.kind]);
  }
  const previous = () => {
    reset();
    playRail('point');
    commit(back(score, tip?.undo || 1));
  };
  const remaining = beats - at;
  const gate = voice.latch;
  const now = song ?? at;
  const missed = !valid && (full || pins.length >= remaining);
  const prompt = playing
    ? 'Playing the recording.'
    : tip
      ? tip.undo
        ? 'Undo ' + tip.undo + ' ' + (tip.undo === 1 ? 'beat' : 'beats') + ' to get back on track.'
        : 'Try ' +
          nameOf(tip.to) +
          '. ' +
          (b.pins.includes(tip.to)
            ? 'Strike this note.'
            : tip.to === voice.bell
              ? 'Ring the bell.'
              : 'Use one step to line up your next note.')
      : cue ||
        (valid
          ? 'All four beats recorded.'
          : missed
            ? pins.length
              ? 'Too few beats left for the notes and bell. Undo or ask for a hint.'
              : 'Missed the bell. Undo and try another way.'
            : !pins.length
              ? at === 3
                ? 'Finish on the bell at ' + nameOf(voice.bell) + '.'
                : 'Line up the bell for the fourth move.'
              : gate && at + 1 < lift
                ? 'Your echo opens ' + nameOf(gate.at) + ' on beat ' + lift + '.'
                : gate && at + 1 === lift
                  ? 'The gate at ' + nameOf(gate.at) + ' opens on this move.'
                  : at === 0
                    ? directions[voice.kind]
                    : 'Notes left · ' + pins.map(nameOf).join(' and ') + '.');
  return (
    <section className={s.game} data-track={score.reels.length}>
      <div className={s.bar}>
        <button type="button" onClick={leave} aria-label="Back to relics">
          <ArrowLeft />
          <span>Relics</span>
        </button>
        <div>
          <small>Bell tower · {b.index + 1} / 3</small>
          <h2 ref={title} tabIndex={-1}>
            {study.title}
          </h2>
        </div>
        <button type="button" onClick={explain} aria-label="How to play">
          <BookOpen />
          <span>How to play</span>
        </button>
      </div>
      <div className={s.playing}>
        <div className={s.piano}>
          <Board
            score={score}
            choose={pick}
            beat={song}
            three={three}
            hint={tip?.undo ? undefined : tip?.to}
          />
        </div>
        <div className={s.part}>
          <div className={s.who}>
            <strong>{prefix}</strong>
            <small>
              Voice {channel + 1} of {study.parts.length}
            </small>
          </div>
          <p className={s.task}>
            <Music2 aria-hidden /> Land on both notes. <Bell aria-hidden /> Ring on move 4.
          </p>
          {channel > 0 && (
            <div className={s.echoes}>
              <small>Recorded echoes</small>
              {b.echoes.map((path, track) => (
                <div key={track} data-part={track}>
                  <b>{study.parts[track].kind}</b>
                  {path.map((pos, i) => (
                    <span
                      key={i}
                      data-key={(track === channel - 1 && pos === gate?.key) || undefined}
                      aria-current={(playing ? now - 1 : now) === i ? 'step' : undefined}
                    >
                      {nameOf(pos)}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          )}
          <div className={s.staff} role="group" aria-label="Your four beats">
            {Array.from({ length: beats }, (_, i) => {
              const stamp = score.path[i];
              return (
                <span
                  key={i}
                  data-live={playing ? i === now - 1 : i === now}
                  data-hit={stamp !== undefined || undefined}
                >
                  <b>{stamp === undefined ? i + 1 : nameOf(stamp)}</b>
                  <em>
                    {i === 3 ? <Bell size={16} /> : voice.pins.includes(stamp) ? <Check size={16} /> : null}
                    {stamp === undefined ? '' : tones[channel][i]}
                  </em>
                </span>
              );
            })}
          </div>
          <p
            aria-live="polite"
            className={s.prompt}
            data-state={valid ? 'ready' : missed ? 'retry' : undefined}
          >
            {prompt}
          </p>
          <div className={s.staffButtons}>
            <button type="button" disabled={!at || playing} onClick={previous}>
              <Undo2 />
              {tip?.undo ? 'Undo ' + tip.undo : 'Undo'}
            </button>
            <button
              type="button"
              disabled={!at}
              onClick={() => {
                reset();
                play(playing ? undefined : 0);
              }}
            >
              {playing ? <Pause /> : <Headphones />}
              {playing ? 'Stop' : 'Listen'}
            </button>
            {valid ? (
              <button
                type="button"
                className={s.action}
                disabled={playing}
                onClick={() => {
                  playRail('relay', 4);
                  commit(keep(score));
                }}
              >
                {last ? 'Finish' : 'Next voice'}
              </button>
            ) : (
              <button
                type="button"
                disabled={playing}
                onClick={() => {
                  say('');
                  offer(!offered);
                  playRail('point');
                }}
                aria-pressed={offered}
              >
                <Zap />
                {offered ? 'Hide' : 'Hint'}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
