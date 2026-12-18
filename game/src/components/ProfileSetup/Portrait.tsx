import { useId, useState, useEffect } from 'react';
import { RotateCw } from 'lucide-react';
import { playCardFlip } from '../../sound';
import PigeonAvatar from '../PigeonAvatar/PigeonAvatar';
import s from './ProfileSetup.module.css';

// The back of the portrait is a tiny enamel tribute to the old pixel-art bird.
// It belongs to the portrait frame, never to the equipped avatar or inventory.
function StreetPigeon() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '') + 'cameo';
  return (
    <svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#ffe09a" />
          <stop offset=".36" stopColor="#fff4cd" />
          <stop offset=".77" stopColor="#d49958" />
          <stop offset="1" stopColor="#87502b" />
        </linearGradient>
        <clipPath id={id + 'rim'}>
          <circle cx="40" cy="40" r="33" />
        </clipPath>
      </defs>
      <circle cx="40" cy="40" r="38" fill={'url(#' + id + ')'} stroke="#332335" strokeWidth="2" />
      <circle cx="40" cy="40" r="35" fill="#3c1d28" stroke="#fff3c9" strokeWidth="1.4" />
      <circle cx="40" cy="40" r="33" fill="#fff3d6" />
      <g clipPath={'url(#' + id + 'rim)'}>
        <path d="M5 50H74V80H5ZM5 45H72V48H5ZM5 39H72V43H5Z" fill="#efd296" />
        <path
          d="M17 25L19 30L23 31L19 32L17 37L16 32L12 31L16 30ZM59 42L60 45L64 46L60 47L59 51L58 47L55 46L58 45Z"
          fill="#a45428"
        />
        <g shapeRendering="crispEdges" transform="translate(4 6) scale(2)">
          <path
            d="M3 28V25H5V23H7V21H8V19H10V17H11V12H12V8H13V6H15V5H20V6H22V7H24V10H26V11H28V13H29V15H25V14H22V16H23V19H24V21H26V24H27V31H25V35H4Z"
            fill="#201b2a"
          />
          <path d="M13 14V9H14V7H16V6H20V7H22V8H23V11H21V14H20V16H15V14Z" fill="#616f84" />
          <path d="M15 9H14V8H16V7H20V8H17V9H16V11H15Z" fill="#a1b3bc" />
          <g className={s.blink}>
            <path d="M18 10H19V9H21V10H22V12H21V13H19V12H18Z" fill="#422a29" />
            <path d="M19 10H21V12H19Z" fill="#f8a254" />
            <path d="M20 10H21V11H20Z" fill="#090d19" />
          </g>
          <path d="M23 11H25V12H27V13H24V12H23Z" fill="#e5dfd6" />
          <path d="M12 14H14V15H17V17H20V15H21V18H22V21H19V22H14V21H11V19H10V18H12Z" fill="#296460" />
          <path d="M14 16H15V18H17V20H15V19H14V21H12V18H13V17H14Z" fill="#4fa692" />
          <path d="M18 18H20V17H21V20H23V22H24V25H25V29H21V28H18V26H15V23H17V24H19V22H18Z" fill="#724479" />
          <path d="M20 20H21V22H22V23H21V25H20V24H19V22H20Z" fill="#b7689c" />
          <path d="M5 31V26H7V24H9V22H13V23H15V27H18V29H22V30H25V26H26V33H22V35H6Z" fill="#8392a2" />
          <path d="M7 28V26H9V24H13V25H12V27H10V28ZM14 29H17V31H21V32H15V31H12V30H14Z" fill="#c3cdd0" />
          <path d="M6 30H9V28H12V27H15V28H13V30H11V32H8V33H6Z" fill="#303443" />
        </g>
      </g>
    </svg>
  );
}

type Props = {
  name: string;
  pigeon?: Partial<Record<string, string>> | null;
  portraitSrc?: string | null;
  reversible: boolean;
};
export function Portrait({ name, pigeon, portraitSrc, reversible }: Props) {
  const [turned, turn] = useState<boolean | undefined>();
  // The phone frame is at most 120 CSS pixels. Use the inline feather art
  // from the menu immediately, even when a portrait download would stall.
  const [small, setSmall] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(max-width: 640px)').matches,
  );
  useEffect(() => {
    const media = window.matchMedia?.('(max-width: 640px)');
    if (!media) return;
    const resize = () => setSmall(media.matches);
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);
  const front = portraitSrc ? (
    <img src={portraitSrc} alt={name + ' portrait'} className={s.avatarImage} />
  ) : (
    <PigeonAvatar
      parts={pigeon ?? {}}
      size={small ? 112 : 280}
      label={name + "'s pigeon"}
      className={s.avatarPigeon}
    />
  );
  if (!reversible || portraitSrc) return <div className={s.avatarShell}>{front}</div>;
  return (
    <button
      type="button"
      className={s.avatarShell}
      data-turned={turned}
      onClick={() => {
        playCardFlip();
        turn(!turned);
      }}
      aria-label={
        turned
          ? 'First edition · Street Pigeon. Turn back to your portrait'
          : 'Turn over ' + name + "'s portrait"
      }
      title={turned ? 'First edition · Street Pigeon' : 'Turn over portrait'}
    >
      <span className={s.enamel} key={String(turned)}>
        {turned ? <StreetPigeon /> : front}
      </span>
      <span className={s.turn}>
        <RotateCw size={15} aria-hidden />
      </span>
    </button>
  );
}
