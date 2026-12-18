import { useEffect, useRef, useState } from 'react';
import { motionScale, prefersCalm } from '../../settings';
import { Plate } from './Plate';
import { expose } from './projection';
import { Proof, type Table } from './Proof';
import { studies, portalEncore, type StudyId, type StudyChoice, type Square } from './studies';
import s from './Studio.module.css';

export function Studies({ id, ...props }: Table & { id: StudyId }) {
  const [extra, encore] = useState(false);
  const study = extra ? portalEncore : studies[id];
  const [focus, highlight] = useState<Square>();
  const [choice, select] = useState<StudyChoice>();
  const [beats, step] = useState(0);
  const [done, finish] = useState(false);
  const frozen = useRef(false);
  const { sound, solve } = props;
  const steps = choice?.steps.slice(0, beats) ?? [];
  const frame = expose(study, steps);
  function reset() {
    frozen.current = false;
    sound('paper');
    select(undefined);
    highlight(undefined);
    step(0);
    finish(false);
  }
  function play(answer: StudyChoice) {
    if (frozen.current) return;
    frozen.current = true;
    select(answer);
    highlight(undefined);
    sound('choose');
    step(0);
  }
  useEffect(() => {
    if (!choice || done) return;
    const calm = prefersCalm();
    const speed = motionScale();
    const next = choice.steps[beats];
    const timer = window.setTimeout(
      () => {
        if (next) {
          step(calm ? choice.steps.length : beats + 1);
          if (!calm) sound(next.kind === 'jump' ? 'pop' : next.kind === 'push' ? 'rotate' : 'dab', beats + 2);
        } else {
          finish(true);
          if (choice.correct) solve();
          else sound('wrong');
        }
      },
      calm ? 0 : (beats === 0 ? 135 : 420) * speed,
    );
    return () => clearTimeout(timer);
  }, [choice, beats, done, solve, sound]);

  const direct = new Set(study.choices.map((c) => c.square)).size === study.choices.length;
  const choices = choice ? [] : [...new Set(study.choices.map((c) => c.square))];
  const current = choice?.steps[beats - 1];
  return (
    <Proof
      key={study.title}
      {...props}
      title={study.title}
      prompt={study.prompt}
      hints={study.hints}
      success={done && choice?.correct}
      result={done ? choice?.feedback : undefined}
      retry={done && !choice?.correct ? reset : undefined}
      busy={!!choice && !done}
      status={
        choice ? (
          <span>{current?.kind === 'jump' ? 'Through the opening…' : 'Developing the print…'}</span>
        ) : null
      }
      picture={
        <Plate
          frame={frame}
          choices={choices}
          focus={focus}
          pick={direct ? (at) => play(study.choices.find((c) => c.square === at)!) : undefined}
        />
      }
      again={
        <div className={s.helper}>
          <button onClick={reset}>Replay</button>
          {id === 'portal' && !extra && (
            <button
              onClick={() => {
                reset();
                encore(true);
              }}
            >
              Try it with a blocked exit
            </button>
          )}
        </div>
      }
    >
      {!choice && (
        <div className={s.choices} data-many={study.choices.length === 4 ? 'yes' : undefined}>
          {study.choices.map((c) => (
            <button
              type="button"
              key={c.label}
              onFocus={() => highlight(c.square)}
              onBlur={() => highlight(undefined)}
              onPointerEnter={() => highlight(c.square)}
              onPointerLeave={() => highlight(undefined)}
              onClick={() => play(c)}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}
    </Proof>
  );
}
