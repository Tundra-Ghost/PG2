import { useId } from 'react';

// A miniature of the table light, including the pierced crown and split panes.
// Local paint ids let the two endings sit together on the same page.
export function Lantern({ blue = false }: { blue?: boolean }) {
  const id = useId().replace(/:/g, '');
  const glass = blue ? '#39c9ff' : '#ff9b26';
  return (
    <svg viewBox="-18 -12 100 114" aria-hidden="true" focusable="false" width="90" height="103">
      <defs>
        <radialGradient id={id + 'light'}>
          <stop stopColor="white" />
          <stop offset=".35" stopColor={glass} stopOpacity=".78" />
          <stop offset="1" stopColor={glass} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id + 'rim'}>
          <stop stopColor="#412119" />
          <stop offset=".29" stopColor="#ffe599" />
          <stop offset=".56" stopColor="#805235" />
          <stop offset=".8" stopColor="#473030" />
          <stop offset="1" stopColor="#bd8b50" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="47" r="50" fill={'url(#' + id + 'light)'} />
      <g fill={'url(#' + id + 'rim)'} stroke="#281722" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M12 83h40l8 7v4H4v-4zM17 70h30l6 12H11z" />
        <path fill={glass} d="M12 31h40l-5 41H17z" />
        <path fill={blue ? '#d7fbff' : '#fff7be'} d="M22 31h20l-2 41H24z" />
        <path fill="none" strokeWidth="3" d="M12 34l-4 31 9 6m35-37 4 31-9 6" />
        <path d="M8 29l16-15h16l16 15zm12-15 1-9h22l1 9zM6 28h52v6H6zM12 70h40v5H12z" />
        <circle cx="32" cy="0" r="5" fill="none" stroke="#edc978" strokeWidth="3" />
      </g>
      <path stroke="white" strokeWidth="1.5" fill="white" d="M32 40l2 10 5 2-5 2-2 10-2-10-5-2 5-2z" />
      <path stroke="#ffdc8b" strokeWidth="2" d="M25 8v4m5-4v4m5-4v4m5-4v4" />
    </svg>
  );
}
