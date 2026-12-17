import { lazy, Suspense } from 'react';
import type { GameState } from '@pigeon-chess/game-core';
import type { AppSettings } from '../../settings';
import { playClick } from '../../sound';
import PieceArt from '../Piece/PieceArt';
import { webglAvailable } from '../Board3D/webgl';
import s from './TableControls.module.css';

// An optional stamp must never take down a live match if its chunk fails.
const Dispatch = import.meta.env.VITE_ROOST_BETA === '1'
  ? lazy(() => import('../Post/Dispatch').catch(() => ({ default: () => null })))
  : null;

type Props = {
  game: GameState;
  settings: AppSettings;
  update: (patch: Partial<AppSettings>) => void;
};

export default function TableControls({ game, settings, update }: Props) {
  const options = [
    ['board3d', '3D board'],
    ['showLegalMoves', 'Legal moves'],
    ['showCoordinates', 'Coordinates'],
    ['sfxEnabled', 'Sound effects'],
    ['bgmEnabled', 'Music'],
  ] as const;
  return (
    <aside className={s.panel} aria-label="Standard chess">
      <h2>Captured pieces</h2>
      {(['white', 'black'] as const).map((side) => {
        const taken = game.moveHistory.flatMap((r) => (r.pieceCaptured?.color === side ? [r.pieceCaptured] : []));
        return (
          <div key={side} className={s.tray}>
            <b>{side}</b>
            {taken.length ? (
              taken.map((piece, i) => (
                <span key={i} title={piece.type} role="img" aria-label={piece.type}>
                  <PieceArt type={piece.type} color={side} />
                </span>
              ))
            ) : (
              <small>None yet</small>
            )}
          </div>
        );
      })}
      <h2>Table settings</h2>
      {options.map(([key, label]) => {
        const disabled = key === 'board3d' && !webglAvailable();
        return (
          <button
            key={key}
            role="switch"
            disabled={disabled}
            aria-checked={!disabled && settings[key]}
            onClick={() => {
              playClick();
              update({ [key]: !settings[key] });
            }}
          >
            {label}
            <i />
          </button>
        );
      })}
      {Dispatch && game.moveHistory.length > 0 && (
        <Suspense fallback={null}>
          <Dispatch game={game} />
        </Suspense>
      )}
    </aside>
  );
}
