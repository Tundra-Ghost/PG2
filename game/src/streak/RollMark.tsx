/** A scored bread roll. Three cut feathers meet above a single grain. */
export function RollMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">
      <circle cx="24" cy="24" r="22.5" fill="#0b2454" stroke="#f6be5b" strokeWidth="2.5" />
      <circle cx="24" cy="24" r="19" fill="#c18034" />
      <circle cx="24" cy="22.5" r="17.7" fill="#fff6da" />
      {[0, 120, 240].map((angle) => (
        <path
          key={angle}
          transform={'rotate(' + angle + ' 24 24)'}
          fill="#123b77"
          d="M21 20C13 8 23 8 29 6L28 12L25 14L28 14L25 20L24 19L24 12Z"
        />
      ))}
      <circle cx="24" cy="24" r="4" fill="#0c306c" />
      <circle cx="23.6" cy="23" r="1.7" fill="#ffa625" />
    </svg>
  );
}
