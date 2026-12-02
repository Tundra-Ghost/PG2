/**
 * Placeholder park art, drawn as flat SVG in the pixel set's style: chunky shapes, a dark
 * outline, light from the top left. Each piece is swapped for a PixelLab sprite later
 * (docs/art/sprite-list.md). All art is decorative; the labels carry the meaning.
 */
const INK = '#1b2433';
const line = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

export function Skyline() {
  return (
    <svg viewBox="0 0 1200 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path
        fill="var(--park-skyline)"
        d="M0 220V130h60v-30h40v30h50V90h30l20-30 20 30h30v60h40v-50h70v40h30V70h20V50h30v20h20v80h60v-40h50v30h40V80h60v50h40v-30h80v50h40V60h30l15-25 15 25h30v80h50v-50h70v60h40v-40h60v50h40v-80h50v70h55v90z"
      />
      <g fill="var(--park-window)">
        <rect x="210" y="110" width="8" height="10" />
        <rect x="430" y="100" width="8" height="10" />
        <rect x="690" y="110" width="8" height="10" />
        <rect x="905" y="105" width="8" height="10" />
        <rect x="1090" y="120" width="8" height="10" />
      </g>
    </svg>
  );
}

export function ParkBack() {
  return (
    <svg viewBox="0 0 1200 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g {...line} fill="var(--park-tree)">
        <circle cx="120" cy="70" r="55" />
        <circle cx="330" cy="80" r="45" />
        <circle cx="560" cy="65" r="60" />
        <circle cx="1010" cy="75" r="55" />
        <circle cx="1150" cy="85" r="40" />
      </g>
      <g fill="var(--park-wall)" {...line}>
        <rect x="-10" y="118" width="1220" height="44" />
      </g>
      <g stroke={INK} strokeWidth="3">
        {Array.from({ length: 40 }, (_, i) => (
          <line key={i} x1={i * 31} y1="100" x2={i * 31} y2="118" />
        ))}
        <line x1="0" y1="104" x2="1200" y2="104" />
      </g>
    </svg>
  );
}

export function ParkGround() {
  return (
    <svg viewBox="0 0 1200 400" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="1200" height="400" fill="var(--park-grass)" />
      <path d="M520 0h160c40 120 200 220 520 260v140H0V300C300 260 480 140 520 0z" fill="var(--park-path)" stroke={INK} strokeWidth="3" />
      <g {...line}>
        <ellipse cx="600" cy="120" rx="90" ry="28" fill="var(--park-stone)" />
        <ellipse cx="600" cy="114" rx="70" ry="18" fill="var(--park-water)" />
        <rect x="592" y="60" width="16" height="54" fill="var(--park-stone)" />
      </g>
      <path className="park-jet" d="M600 60c-8-30 8-30 0-50M600 60c10-24 24-20 30 0M600 60c-10-24-24-20-30 0" fill="none" stroke="var(--park-water)" strokeWidth="5" strokeLinecap="round" />
      <g fill="var(--park-crumb)">
        <rect x="560" y="300" width="6" height="5" />
        <rect x="610" y="330" width="5" height="5" />
        <rect x="720" y="280" width="6" height="4" />
      </g>
    </svg>
  );
}

export function Cloud() {
  return (
    <svg viewBox="0 0 120 40" aria-hidden="true">
      <path d="M10 34c-8 0-8-12 2-12 0-10 16-12 20-4 4-12 26-12 28 2 6-6 20-4 20 6 10-2 14 8 6 8z" fill="var(--park-cloud)" />
    </svg>
  );
}

export function BellTower() {
  return (
    <svg viewBox="0 0 60 150" aria-hidden="true">
      <g {...line}>
        <path d="M14 150V50h32v100z" fill="var(--park-skyline-near)" />
        <path d="M10 50l20-34 20 34z" fill="var(--park-roof)" />
        <rect x="20" y="58" width="20" height="24" rx="10" fill="var(--park-belfry)" />
        <path d="M24 78c0-10 12-10 12 0z" fill="#c8973a" />
      </g>
      <line x1="30" y1="16" x2="30" y2="4" stroke={INK} strokeWidth="3" />
    </svg>
  );
}

export function ClockTower() {
  return (
    <svg viewBox="0 0 70 170" aria-hidden="true">
      <g {...line}>
        <rect x="16" y="50" width="38" height="120" fill="var(--park-stone)" />
        <path d="M12 52l23-36 23 36z" fill="var(--park-roof)" />
        <circle cx="35" cy="72" r="14" fill="var(--park-clock)" />
        <rect x="27" y="110" width="16" height="24" fill="var(--park-window-dark)" />
      </g>
      <g stroke={INK} strokeWidth="3" strokeLinecap="round">
        <line x1="35" y1="72" x2="35" y2="63" />
        <line className="park-hand" x1="35" y1="72" x2="42" y2="72" />
        <line x1="35" y1="16" x2="35" y2="2" />
      </g>
      <path className="park-flag" d="M36 2h16l-4 5 4 5H36z" fill="#2f6fb3" stroke={INK} strokeWidth="2" />
    </svg>
  );
}

export function NoticeBoard() {
  return (
    <svg viewBox="0 0 70 80" aria-hidden="true">
      <g {...line}>
        <rect x="12" y="40" width="6" height="38" fill="var(--park-wood)" />
        <rect x="52" y="40" width="6" height="38" fill="var(--park-wood)" />
        <rect x="6" y="14" width="58" height="40" fill="var(--park-board)" />
        <path d="M2 16l33-12 33 12z" fill="var(--park-roof)" />
        <rect x="12" y="20" width="16" height="14" fill="var(--park-paper)" />
        <rect className="park-flutter" x="34" y="22" width="22" height="12" fill="var(--park-paper)" />
        <circle cx="22" cy="44" r="5" fill="#c8973a" />
      </g>
      <path d="M19 49l-3 6M25 49l3 6" stroke="#b83228" strokeWidth="3" />
    </svg>
  );
}

export function Coop() {
  return (
    <svg viewBox="0 0 80 90" aria-hidden="true">
      <g {...line}>
        <rect x="36" y="56" width="8" height="34" fill="var(--park-wood)" />
        <rect x="12" y="24" width="56" height="36" fill="var(--park-coop)" />
        <path d="M6 26l34-20 34 20z" fill="var(--park-roof)" />
        <circle cx="26" cy="40" r="6" fill={INK} />
        <circle cx="54" cy="40" r="6" fill={INK} />
        <path d="M44 60l20 14" fill="none" />
      </g>
      <g className="park-peek">
        <circle cx="54" cy="38" r="5" fill="#8a8298" stroke={INK} strokeWidth="2" />
        <path d="M58 38l4 1-4 1z" fill="#e8a23a" />
      </g>
    </svg>
  );
}

export function BreadStall() {
  return (
    <svg viewBox="0 0 100 96" aria-hidden="true">
      <g {...line}>
        <rect x="10" y="30" width="6" height="64" fill="var(--park-wood)" />
        <rect x="84" y="30" width="6" height="64" fill="var(--park-wood)" />
        <rect x="6" y="56" width="88" height="36" fill="var(--park-wood)" />
        <path className="park-awning" d="M2 32L12 10h76l10 22z" fill="var(--park-awning-a)" />
      </g>
      <g fill="var(--park-awning-b)" stroke={INK} strokeWidth="2">
        <path d="M22 10h14l-6 22H14zM50 10h14l2 22H48zM78 10h10l10 22H84z" />
      </g>
      <g {...line} fill="var(--park-bread)">
        <ellipse cx="28" cy="54" rx="12" ry="7" />
        <ellipse cx="50" cy="52" rx="10" ry="8" />
        <rect x="62" y="44" width="24" height="9" rx="4" />
      </g>
    </svg>
  );
}

export function Bench() {
  return (
    <svg viewBox="0 0 120 60" aria-hidden="true">
      <g {...line}>
        <rect x="14" y="40" width="6" height="20" fill="var(--park-iron)" />
        <rect x="100" y="40" width="6" height="20" fill="var(--park-iron)" />
        <rect x="6" y="34" width="108" height="9" fill="var(--park-bench)" />
        <rect x="6" y="8" width="108" height="8" fill="var(--park-bench)" />
        <rect x="6" y="20" width="108" height="8" fill="var(--park-bench)" />
      </g>
    </svg>
  );
}

export function ChessTable() {
  return (
    <svg viewBox="0 0 110 110" aria-hidden="true">
      <g {...line}>
        <rect x="88" y="10" width="5" height="98" fill="var(--park-iron)" />
        <path d="M80 10h21l-4 12H84z" fill="var(--park-iron)" />
      </g>
      <circle className="park-lamp" cx="90" cy="26" r="16" fill="var(--park-lamp-glow)" />
      <circle cx="90" cy="20" r="5" fill="var(--park-lamp)" stroke={INK} strokeWidth="2" />
      <g {...line}>
        <rect x="34" y="76" width="12" height="30" fill="var(--park-stone)" />
        <ellipse cx="40" cy="70" rx="36" ry="12" fill="var(--park-stone)" />
        <rect x="2" y="92" width="14" height="14" fill="var(--park-stone)" />
        <rect x="64" y="92" width="14" height="14" fill="var(--park-stone)" />
      </g>
      <g fill={INK}>
        <rect x="24" y="66" width="8" height="4" />
        <rect x="40" y="66" width="8" height="4" />
        <rect x="32" y="70" width="8" height="4" />
        <rect x="48" y="70" width="8" height="4" />
      </g>
      <g {...line} fill="var(--park-paper)">
        <rect className="park-piece" x="30" y="54" width="6" height="10" />
      </g>
      <rect x="48" y="56" width="6" height="8" fill={INK} />
    </svg>
  );
}

export function LostFound() {
  return (
    <svg viewBox="0 0 60 56" aria-hidden="true">
      <g {...line}>
        <rect x="18" y="4" width="10" height="20" fill="var(--park-paper)" transform="rotate(-12 23 14)" />
        <path d="M30 18c6-10 16-8 18 0" fill="#b83228" />
        <rect x="6" y="20" width="48" height="34" fill="var(--park-box)" />
        <path d="M6 20l-4-8h26l4 8z" fill="var(--park-box)" />
      </g>
      <g className="park-tag">
        <line x1="50" y1="26" x2="56" y2="36" stroke={INK} strokeWidth="2" />
        <rect x="50" y="36" width="9" height="12" fill="var(--park-paper)" stroke={INK} strokeWidth="2" />
      </g>
    </svg>
  );
}
