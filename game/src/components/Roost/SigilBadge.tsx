import { useEffect, useState, type CSSProperties } from 'react';
import { marks, sigils, titleOf, type Sigil } from './sigils';
import s from './SigilBadge.module.css';

export function SigilIcon({ id }: { id: Sigil }) {
  const { mark, color } = sigils[id];
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      strokeWidth="1.9"
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={marks[mark]} />
    </svg>
  );
}
export function SigilBadge({
  ids,
  claim = false,
  calm = false,
}: {
  ids: Sigil[];
  claim?: boolean;
  calm?: boolean;
}) {
  const [visible, show] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => show(false), claim ? 1620 : 1040);
    return () => clearTimeout(t);
  }, [claim]);
  if (!ids.length || !visible) return null;
  const first = ids[0],
    profile = sigils[first];
  return (
    <div
      role="status"
      data-claim={claim}
      data-calm={calm}
      className={s.badge}
      style={{ '--ink': profile.color } as CSSProperties}
      aria-label={ids.map(titleOf).join(', ')}
    >
      <div className={s.seal} data-motif={profile.gesture}>
        <SigilIcon id={first} />
      </div>
      <strong>{titleOf(first)}</strong>
      {ids.slice(1, 4).map((id) => (
        <SigilIcon key={id} id={id} />
      ))}
      {ids.length > 4 && <span>+{ids.length - 4}</span>}
    </div>
  );
}
