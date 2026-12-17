import { lazy, Suspense, type CSSProperties } from 'react';
import { cast } from './CastData';

const Stage = lazy(() =>
  import('./CastStage').catch(() => ({
    default: ({ id }: Props) => <Portrait id={id} />,
  })),
);
type Props = { id: number; speaking?: boolean };
const frame: CSSProperties = {
  display: 'block',
  height: '100%',
  width: '100%',
  overflow: 'hidden',
  pointerEvents: 'none',
};

export function Portrait({ id }: Props) {
  const { map, ix, iy, span, trim, slot } = cast(id);
  return (
    <span
      aria-hidden="true"
      style={{
        ...frame,
        transform: id >= 8 ? 'scaleX(-1)' : undefined,
        backgroundImage: 'url("' + map + '")',
        backgroundRepeat: 'no-repeat',
        backgroundSize: 100 / span + '% ' + 100 / span + '%',
        backgroundPosition: (ix ? '100%' : '0') + ' ' + (iy ? '100%' : '0'),
        clipPath: 'inset(' + trim + '% 0 ' + (slot === 1 ? 2.8 : 0) + '%)',
      }}
    />
  );
}

export function Performance({ id, speaking = true }: Props) {
  const still = <Portrait id={id} />;
  return (
    <span aria-hidden="true" style={{ ...frame, position: 'relative' }}>
      <Suspense fallback={still}>
        <Stage id={id} speaking={speaking} still={still} />
      </Suspense>
    </span>
  );
}
