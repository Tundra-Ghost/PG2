import { useEffect, useRef } from 'react';
import { ROADMAP } from '../../roadmap';
import { playClick } from '../../sound';
import SuggestionBox from './SuggestionBox';
import styles from './Roadmap.module.css';

interface RoadmapScreenProps {
  onBack: () => void;
}

/** What is new, what is coming next, and later. The words live in `roadmap.json`. */
export default function RoadmapScreen({ onBack }: RoadmapScreenProps) {
  const title = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => title.current?.focus(), []);

  return (
    <div className={`${styles.root} park-screen`}>
      <div className={`park-panel ${styles.page}`}>
        <button
          type="button"
          className={styles.back}
          onClick={() => {
            playClick();
            onBack();
          }}
        >
          <span aria-hidden="true">{'<-'}</span> Back
        </button>
        <h1 className={styles.title} ref={title} tabIndex={-1}>
          Roadmap
        </h1>
        <p className={styles.lede}>What we just added, what we are building now, and what comes after. Updated {ROADMAP.updated}.</p>
        <div className={styles.sections}>
          {ROADMAP.sections.map(section => (
            <section key={section.id} className={styles.section} aria-labelledby={`roadmap-${section.id}`}>
              <h2 id={`roadmap-${section.id}`} className={`${styles.sectionTitle} ${styles[section.id] ?? ''}`}>
                {section.title}
              </h2>
              <ul className={styles.list}>
                {section.items.map(item => (
                  <li key={item.title} className={styles.item}>
                    <span className={styles.itemTitle}>{item.title}</span>
                    <span className={styles.itemText}>{item.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <SuggestionBox />
      </div>
    </div>
  );
}
