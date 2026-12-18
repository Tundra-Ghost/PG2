import { useState, type ReactNode } from 'react';
import { Lightbulb, Undo2 } from 'lucide-react';
import type { Sound } from './ink';
import s from './Studio.module.css';

export type Table = { sound: Sound; solve: () => void; claim: () => void };
type Props = Table & {
  title: string;
  prompt: string;
  hints: string[];
  picture: ReactNode;
  children?: ReactNode;
  result?: string;
  success?: boolean;
  retry?: () => void;
  again?: ReactNode;
  status?: ReactNode;
  promptAfter?: string;
  busy?: boolean;
};

export function Proof({
  title,
  prompt,
  hints,
  picture,
  children,
  result,
  success,
  retry,
  again,
  status,
  promptAfter,
  busy,
  sound,
  claim,
}: Props) {
  const [index, hint] = useState(-1);
  return (
    <div className={s.proof}>
      <section className={s.caption}>
        <h2 tabIndex={-1} data-ink-title>
          {title}
        </h2>
        <p>{success && promptAfter ? promptAfter : prompt}</p>
      </section>
      <div className={s.visual}>{picture}</div>
      <div className={s.column}>
        <div className={s.responses} aria-live="polite" aria-atomic="true">
          {result ? (
            <p className={s.note} data-correct={success ? 'yes' : 'no'}>
              {result}
            </p>
          ) : (
            status
          )}
        </div>
        {!success && !retry && children}
        {success ? (
          <>
            <button type="button" className={s.accept} onClick={claim}>
              Paint the wall
            </button>
            {again}
          </>
        ) : (
          !busy && (
            <div className={s.helper}>
              {retry && (
                <button type="button" onClick={retry}>
                  <Undo2 size={16} aria-hidden />
                  Try again
                </button>
              )}
              {hints.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    sound('paper');
                    hint(index === hints.length - 1 ? -1 : index + 1);
                  }}
                >
                  <Lightbulb size={16} aria-hidden />
                  {index < 0
                    ? 'Need a hint?'
                    : index === hints.length - 1
                      ? 'Fold note'
                      : index === hints.length - 2
                        ? 'Show answer'
                        : 'Another hint'}
                </button>
              )}
            </div>
          )
        )}
        {!success && index >= 0 && (
          <p className={s.note} role="status">
            {hints[index]}
          </p>
        )}
      </div>
    </div>
  );
}
