import { useEffect, useRef } from 'react';
import { Music2 } from 'lucide-react';
import { finale, parts, slips, type Study } from './score';
import { pluck } from './bells';
import styles from './Margin.module.css';

export function MarginHint({ study }: { study: Study }) {
  return (
    <details className={styles.hint}>
      <summary>Coach’s hint</summary>
      <p>{study.hint}</p>
      <details>
        <summary>Show the move</summary>
        <p>{study.move}</p>
      </details>
    </details>
  );
}

export function Stamp({ study, onStamp }: { study: Study; onStamp: (study: Study) => void }) {
  const heard = useRef<Study>();
  useEffect(() => {
    if (heard.current === study) return;
    heard.current = study;
    onStamp(study);
    pluck(study.note);
  }, [onStamp, study]);
  return (
    <div className={styles.stamp}>
      <strong>
        <Music2 size={18} aria-hidden />
        {study === finale ? 'Encore' : slips[parts.indexOf(study)].number} · {study.note}
      </strong>
      {study.credit}
    </div>
  );
}
