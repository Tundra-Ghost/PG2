import { useEffect, useRef, useState } from 'react';
import CharacterAvatar from '../CharacterAvatar/CharacterAvatar';
import { avatarForSpeaker } from '../../characters';
import { prefersCalm } from '../../settings';
import { creditsRoll } from './creditsRoll';
import styles from './Credits.module.css';

/**
 * The credits after the Tower 5 epilogue. The names drift up past a murmuration
 * of small pigeons. With Reduce Motion the roll is still: a list to scroll.
 * "Done" is always on screen.
 */
export default function Credits({ onDone }: { onDone: () => void }) {
  const [calm] = useState(prefersCalm);
  const [paused, setPaused] = useState(false);
  const done = useRef<HTMLButtonElement | null>(null);
  useEffect(() => done.current?.focus(), []);
  const sections = creditsRoll();
  return (
    <div className={`${styles.credits} on-dark`} role="dialog" aria-modal="true" aria-labelledby="credits-title">
      <div className={styles.sky} aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => (
          <span
            key={i}
            className={styles.bird}
            style={{ left: `${6 + ((i * 29) % 82)}%`, top: `${14 + ((i * 37) % 60)}%`, animationDelay: `${-i * 0.9}s` }}
          />
        ))}
      </div>
      <div className={`${styles.window} ${calm ? styles.still : ''}`}>
        <div className={`${styles.roll} ${paused ? styles.paused : ''}`} onClick={() => setPaused(p => !p)}>
          <h2 id="credits-title" className={styles.title}>
            Pigeon Chess
          </h2>
          <p className={styles.sub}>Story complete</p>
          {sections.map(section => (
            <section key={section.heading} className={styles.section}>
              <h3 className={styles.heading}>{section.heading}</h3>
              <ul className={styles.list}>
                {section.credits.map(c => {
                  const src = c.speaker ? avatarForSpeaker(c.speaker) : null;
                  return (
                    <li key={`${c.role}-${c.name}`} className={styles.credit}>
                      {src ? <CharacterAvatar src={src} size={32} /> : <span className={styles.noFace} />}
                      <span className={styles.role}>{c.role}</span>
                      <span className={styles.name}>{c.name}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          <p className={styles.thanks}>Thank you for playing.</p>
          <p className={styles.coo}>Coo.</p>
        </div>
      </div>
      <div className={styles.bar}>
        {!calm && (
          <button type="button" className={styles.ghost} onClick={() => setPaused(p => !p)} aria-pressed={paused}>
            {paused ? 'Play' : 'Pause'}
          </button>
        )}
        <button ref={done} type="button" className={styles.primary} onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  );
}
