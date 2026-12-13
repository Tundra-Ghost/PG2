import { useEffect, useRef, useState } from 'react';
import CharacterAvatar from '../CharacterAvatar/CharacterAvatar';
import { avatarForSpeaker } from '../../characters';
import { prefersCalm } from '../../settings';
import { creditsRoll } from './creditsRoll';
import styles from './Credits.module.css';
import { playClick } from '../../sound';

/**
 * The credits after the Tower 5 epilogue. The names drift up past a murmuration
 * of small pigeons. With Reduce Motion the roll is still: a list to scroll.
 * "Done" is always on screen, and Escape closes them too.
 */
export default function Credits({ onDone }: { onDone: () => void }) {
  const [calm] = useState(prefersCalm);
  const [paused, setPaused] = useState(false);
  const done = useRef<HTMLButtonElement | null>(null);
  const root = useRef<HTMLDivElement | null>(null);
  const finish = useRef(onDone);
  finish.current = onDone;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    done.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish.current();
        return;
      }
      if (e.key !== 'Tab' || !root.current) return;
      // Keep focus inside the credits while they are open.
      const stops = [...root.current.querySelectorAll<HTMLElement>('button')];
      if (!stops.length) return;
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      } else if (!root.current.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      // Give focus back: to where it was, or to the screen's heading.
      requestAnimationFrame(() => {
        if (before && before.isConnected) before.focus();
        else document.querySelector<HTMLElement>('main h1, main h2, h1, h2')?.focus();
      });
    };
  }, []);
  const sections = creditsRoll();
  return (
    <div ref={root} className={`${styles.credits} on-dark`} role="dialog" aria-modal="true" aria-labelledby="credits-title">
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
          <button type="button" className={styles.ghost} onClick={() => setPaused(p => !p)}>
            {paused ? 'Play' : 'Pause'}
          </button>
        )}
        <button ref={done} type="button" className={styles.primary} onClick={() => { playClick(); onDone(); }}>
          Done
        </button>
      </div>
    </div>
  );
}
