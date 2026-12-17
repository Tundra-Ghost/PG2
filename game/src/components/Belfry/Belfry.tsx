import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Bell, Check, Clock3, LockKeyhole, Music2, Wind, X } from 'lucide-react';
import { loadSettings } from '../../settings';
import { menuTrackFor, setMusic, stopMusic } from '../../music';
import { playRail } from '../../sfx';
import { discover, isTemporary } from '../NightLine/finds';
import { Keepsake } from '../NightLine/Keepsake';
import Cinema from '../Roost/Cinema';
import { districtStyle } from '../Roost/ArenaArt';
import { invitations } from './invitations';
import { act, fresh, finishFilm, ring, type Score } from './score';
import { chord } from './chords';
import { load } from './storage';
import { MusicBox } from './MusicBox';
import s from './Belfry.module.css';

type Props = {
  exit: () => void;
  night: () => void;
  back: MutableRefObject<(() => void) | undefined>;
};

function Help({ close }: { close: () => void }) {
  const panel = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = panel.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={s.help}
      ref={panel}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="music-box-title"
    >
      <button className={s.close} type="button" aria-label="Close instructions" onClick={close}>
        <X />
      </button>
      <small>Bell tower</small>
      <h2 id="music-box-title">How to play</h2>
      <p>
        <Music2 /> You control the ivory piece. Tap a highlighted square to move. Land on both gold notes in
        any order during your first three moves. You may use an empty square.
      </p>
      <p>
        <Bell /> Land on the red bell on move four. No need to hurry. Only your moves advance the music.
      </p>
      <p>
        <LockKeyhole /> Later, an echo repeats each voice you recorded. It can share a square with you. A lock
        opens on its numbered beat and stays open. You can use that square the moment it opens.
      </p>
      <p>
        <Clock3 /> Use Listen to play back the part you have so far. If a note is out of reach, Hint shows how
        far to undo. Each beat saves here, separately from your campaign.
      </p>
      <button type="button" className={s.action} onClick={close}>
        Back to the music
      </button>
    </dialog>
  );
}
function Invitation({
  score,
  commit,
  exit,
  night,
}: {
  score: Score;
  commit: (s: Score) => void;
  exit: () => void;
  night: () => void;
}) {
  const question = score.page === 'answer';
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => heading.current?.focus(), []);
  return (
    <section className={s.invitation}>
      <button type="button" className={s.close} onClick={exit} aria-label="Return to relics">
        <ArrowLeft />
      </button>
      <div className={s.prize} data-held="">
        <Keepsake item="bell" />
      </div>
      <div>
        <small>{question ? 'Twelve notes · One voice missing' : 'One wish · Yours'}</small>
        <h2 tabIndex={-1} ref={heading}>
          {question ? 'Will you answer?' : 'The thirteenth bell'}
        </h2>
        {question ? (
          <>
            <p>The clock is waiting at twelve fifty-nine. The invitation has your name on it.</p>
            <button
              type="button"
              className={s.action}
              onClick={() => {
                chord(2, 3, false);
                discover('bell');
                commit(ring(score));
              }}
            >
              <Bell /> Ring the bell
            </button>
          </>
        ) : (
          <>
            <p>
              <Check /> Aurora at Nightfall unlocked. Visit the park after dark. You can turn the lights on or
              off in More.
            </p>
            <button
              type="button"
              className={s.action}
              onClick={() => {
                playRail('relay', 5);
                night();
              }}
            >
              <Wind /> Visit at Nightfall
            </button>
            <button type="button" onClick={() => commit(fresh())}>
              Play the story again
            </button>
          </>
        )}
      </div>
    </section>
  );
}
export default function Belfry({ exit, night, back }: Props) {
  const [store] = useState(load);
  const [score, set] = useState(store.initial);
  const [notice, warn] = useState(store.message);
  const [instructions, help] = useState(false);
  const [hidden, cover] = useState(document.hidden);
  const [settings] = useState(loadSettings);
  const shell = useRef<HTMLDialogElement>(null);
  const scene = act(score);
  const film = score.page === 'film';
  function commit(next: Score) {
    const problem = store.save(next);
    warn(problem);
    set(next);
  }
  useLayoutEffect(() => {
    const el = shell.current!;
    el.showModal();
    const update = () => cover(document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
      el.close();
    };
  }, []);
  useLayoutEffect(() => {
    if (instructions) back.current = () => help(false);
    return () => {
      back.current = undefined;
    };
  }, [instructions, back]);
  useEffect(() => {
    if (!film) stopMusic();
  }, [film]);
  useEffect(() => () => setMusic(menuTrackFor(new Date().getHours())), []);
  useEffect(() => {
    shell.current?.scrollTo(0, 0);
  }, [score.page, score.reels.length]);
  return createPortal(
    <dialog
      className={s.tower}
      ref={shell}
      aria-label="The thirteenth bell"
      data-belfry={score.page}
      style={districtStyle(4)}
      onCancel={(e) => {
        e.preventDefault();
        if (!film) exit();
      }}
    >
      {film ? (
        <Cinema
          scene={(scene === 3 ? 'end-belfry' : 'belfry') + '-' + scene}
          key={scene}
          sequence={invitations[scene]}
          hero={4}
          beat={score.shot}
          paused={hidden}
          onBeat={(shot) => commit({ ...score, shot })}
          onExit={exit}
          onDone={() => commit(finishFilm(score))}
        />
      ) : score.page === 'board' ? (
        <MusicBox
          key={score.reels.length}
          three={settings.board3d}
          paused={hidden || instructions}
          explain={() => help(true)}
          leave={exit}
          score={score}
          commit={commit}
        />
      ) : (
        <Invitation score={score} commit={commit} exit={exit} night={night} />
      )}
      {instructions && <Help close={() => help(false)} />}
      {!film && (notice || isTemporary()) && (
        <p className={s.notice} role="status">
          {notice || 'Keep this tab open. Discoveries last for this visit.'}
        </p>
      )}
    </dialog>,
    document.body,
  );
}
