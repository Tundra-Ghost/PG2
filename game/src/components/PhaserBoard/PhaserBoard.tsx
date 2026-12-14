import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import type { SquareView } from '../Board/boardView';
import { BoardScene, CELL } from './BoardScene';
import styles from './PhaserBoard.module.css';
import { destroyBoardGame } from './idleSleep';
import { DEFAULT_BOARD_SKINS, type BoardSkins } from '../../skins/packs';
import type { CardLooks } from '../../skins/cardLooks';

const NO_LOOKS: CardLooks = {};

interface PhaserBoardProps {
  views: SquareView[];
  /** Board size in squares. Fixed for the board's life: the board remounts this when the shape changes. */
  files?: number;
  ranks?: number;
  /** Hands the scene to the board so a drag can move a piece without a React render. */
  onScene?: (scene: BoardScene | null) => void;
  /** Board theme and each side's piece set and move effect (#245). */
  skins?: BoardSkins;
  /** Card Styles (Mastery 2) to draw. Looks only. */
  looks?: CardLooks;
  /** Called once the first picture has its pieces (the board stays hidden until then, #967). */
  onReady?: () => void;
}

/**
 * Hosts the Phaser board scene inside the React board frame. It only draws:
 * clicks, tooltips and screen-reader labels come from the hit squares React
 * lays over it.
 */
export default function PhaserBoard({ views, files = 8, ranks = 8, onScene, skins = DEFAULT_BOARD_SKINS, looks = NO_LOOKS, onReady }: PhaserBoardProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BoardScene | null>(null);
  const latestViews = useRef(views);
  latestViews.current = views;
  const latestSkins = useRef(skins);
  latestSkins.current = skins;
  const latestLooks = useRef(looks);
  latestLooks.current = looks;
  const latestOnScene = useRef(onScene);
  latestOnScene.current = onScene;
  const latestOnReady = useRef(onReady);
  latestOnReady.current = onReady;

  useEffect(() => {
    if (!hostRef.current) return;
    const scene = new BoardScene();
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: hostRef.current,
      width: CELL * files,
      height: CELL * ranks,
      transparent: true,
      banner: false,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene,
    });
    sceneRef.current = scene;
    // A still board stops drawing (phone battery); anything that can change the picture wakes it.
    scene.enableIdleSleep();
    const wake = () => scene.wake();
    const onVisible = () => {
      if (!document.hidden) wake();
    };
    document.addEventListener('visibilitychange', onVisible);
    // FIT scaling checks the host's size on each frame: a resize must wake the loop to be seen.
    // The scale manager only re-measures when dirty or every 500 ms of frames, so mark it dirty.
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      game.scale.dirty = true;
      wake();
    });
    resize?.observe(hostRef.current);
    // Reduce Motion turning off restarts the idle loops; turning on holds them still.
    const calmQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    calmQuery?.addEventListener?.('change', wake);
    const calmClass = typeof MutationObserver === 'undefined' ? null : new MutationObserver(wake);
    calmClass?.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    scene.setSkins(latestSkins.current);
    scene.setLooks(latestLooks.current);
    scene.setBoard(latestViews.current, files);
    latestOnScene.current?.(scene);
    let live = true;
    // Ready once a frame with every piece is on the canvas, so the board's placeholder pieces
    // can go in the same frame the real ones show (#967).
    void scene.piecesReady.then(() => {
      if (!live) return;
      game.events.once(Phaser.Core.Events.POST_RENDER, () => {
        if (live) latestOnReady.current?.();
      });
      scene.wake();
    });
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onVisible);
      resize?.disconnect();
      calmQuery?.removeEventListener?.('change', wake);
      calmClass?.disconnect();
      sceneRef.current = null;
      latestOnScene.current?.(null);
      destroyBoardGame(game);
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setBoard(views, files);
  }, [views, files]);

  useEffect(() => {
    sceneRef.current?.setSkins(skins);
  }, [skins]);

  useEffect(() => {
    sceneRef.current?.setLooks(looks);
  }, [looks]);

  return <div ref={hostRef} className={styles.host} data-board-renderer="phaser" aria-hidden="true" />;
}
