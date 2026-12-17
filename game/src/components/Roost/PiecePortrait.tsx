import { type Model, modelPosition, columns, rows } from './pieceAtlas';
import image from '../../assets/roost/ivory.webp';
export function PiecePortrait({ unit, size = '1em' }: { unit: Model; size?: string | number }) {
  return (
    <i
      aria-hidden="true"
      style={{
        display: 'inline-block',
        flex: 'none',
        width: size,
        height: size,
        backgroundImage: 'url(' + image + ')',
        backgroundPosition: modelPosition(unit),
        backgroundSize: columns * 100 + '% ' + rows * 100 + '%',
        filter: 'drop-shadow(0 2px 2px #040711c9)',
        verticalAlign: 'middle',
      }}
    />
  );
}
