import { useState } from 'react';
import s from './FilmPreference.module.css';

const key = 'pg2-roost-films';
let session: boolean | undefined;

// A viewing preference belongs to this device, outside the campaign save.
export function skipFamiliar() {
  if (session !== undefined) return session;
  try {
    return localStorage.getItem(key) === 'new';
  } catch {
    return false;
  }
}

export function FilmPreference() {
  const [skip, change] = useState(skipFamiliar);
  return (
    <label className={s.preference}>
      <input
        type="checkbox"
        checked={skip}
        onChange={(event) => {
          const checked = event.currentTarget.checked;
          change(checked);
          session = checked;
          try {
            localStorage.setItem(key, checked ? 'new' : 'all');
          } catch {
            // The preference still lasts for this visit.
          }
        }}
      />
      <span>
        Skip familiar scenes
        <span>Keep new captain lines and every choice. Replay scenes in the Journal.</span>
      </span>
    </label>
  );
}
