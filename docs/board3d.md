# The 3D board (beta)

Players turn it on in **Settings > Display > 3D Board (beta)**. It is off by default. The flat board stays the default.

## How it works

- `Board.tsx` mounts `Board3D` (`game/src/components/Board3D/Board3D.tsx`) instead of `PhaserBoard` when the setting is on.
- The flat Phaser board (`BoardScene`) still draws every square, tile, highlight and card look. It draws into a hidden 2D canvas. That picture is the 3D table top.
- Pieces stand up as camera-facing sprites. They mirror the flat board's sprites every frame, so moves, hops, fades and captures still come from `BoardScene`.
- The 3D view redraws only when something changed: pieces, the camera, a running animation or a new position. A still board costs nothing.
- three.js and `Board3D` load in their own files, only when the setting is on. The main script does not change.

## Camera and input

- Angles: Flat, 35° (default) and 55°. A drag around the board (off the squares) turns it and snaps to quarter turns. There are no turn buttons. That was the owner's call. A one-line hint under the angle buttons says how.
- Reduce Motion: the camera snaps with no glide.
- Pieces shrink up to 15% as the board tilts, so the back rank shows over the rank in front.
- Taps: the 3D view finds the square under the finger (a raycast) and calls the board's own `handleSquareClick`. A piece's picture counts first. A square with its own piece wins over a piece standing in front of it.
- Drags: the board's drag code runs as on the flat board. `Picker3D` gives it the cell under the pointer (`pickAt` for the press, `cellAt` for the move).
- The hidden hit squares (`[data-square]`) sit over their squares on screen. They take no pointer events. They give tooltips, keyboard focus and screen-reader labels, as on the flat board.
- Tooltips: mouse hover, or a 400 ms touch hold on a square with something to read.
- File and rank labels face the camera. The far side's labels hide, because they would sit among the back rank's pieces.

## Hooks for looks and motion

| Hook | Where | What it does |
|---|---|---|
| `buildLook(scene, { files, ranks })` | `Board3D/look3d.ts` | Called once. Adds the frame, the table and the tall-things layer. Returns a `Look` handle. |
| `look.updateTall(views)` | `look3d.ts` | Called whenever the squares change. Stands up walls, hedges, open vents, the statue's plinth and square counters. |
| `look.standsUp` | `look3d.ts` | True when the look draws the tall things itself. Only then does the flat picture leave them out. |
| `BoardScene.setStandUp(on)` | `PhaserBoard/BoardScene.ts` | Leaves tall things out of the flat picture. Board3D sets it from `look.standsUp`, so a wall is never missing. |
| `BoardScene.setThreeD(on)`, `threeD` | `BoardScene.ts` | "This flat board is the 3D table top." Use this, not `setStandUp`, to mean "3D is on" (motion, looks). |
| `BoardScene.standingSprites()` | `BoardScene.ts` | The sprites that stand up in 3D: pieces, Gerald and the statue's Gerald. |
| `lift3d` (`LIFT_KEY`) | sprite data | A flat-board tween on a sprite's `lift3d` value (in squares) raises that piece off the table in 3D, e.g. a hop's arc. |
| `focus3d` | `Board` prop | 2v1 on a phone: fits the camera to some screen columns (from, to). Columns as drawn, not files. |
| `onBoard3d(on)` | `Board` prop | Tells the screen whether 3D really runs (setting on and WebGL works). |

## What falls back to the flat board

- **No WebGL**, or the 3D code can't load (offline before first use): the flat board shows. Nothing crashes.
- **2v1 with no WebGL**: the half views zoom the flat board, as before.
- **2v1 on a short landscape phone**: the whole board shows in 3D. The half buttons hide there.
- **Offline**: three.js and `Board3D` are not in the Wi-Fi bulk download (`ON_DEMAND` in `game/public/sw.js` and `vite.config.ts`). They are kept once used.

## Where it is on

Bot and Story matches, local play, online matches, 2v1 rooms, replays, puzzles and the Coach's lessons.

## Dev and checks

- Dev builds: add `?board3d=1` to the address to turn it on for the tab without the setting. `?board3d=0` turns it off.
- Dev builds also expose `window.__board3d` for scripts: `project(cell)`, `cellAt(x, y)`, `view()`, `renders()`, `labels()` and more.
- With `pnpm dev` running, from the repo root:
  - `node game/scripts/board3d-check.cjs`: screenshots of a bot match at 360x740, 390x844 and desktop, at each angle. `OUT=dir` sets the folder.
  - `node game/scripts/board3d-cards.cjs`: for each card, a bot match with it drafted, six moves tapped on the 3D board, screenshots at 35° and 55°, and a report of page errors, pieces shown and fogged squares. Pass card names to check only those, e.g. `node game/scripts/board3d-cards.cjs "Shell Game"`.
  - `node game/scripts/board3d-contrast-check.cjs`: contrast of pieces and table labels in 3D (graphic artist).
- Unit tests: `Board3D/board3dMath.test.ts` (geometry, snapping, labels), `TeamMatch/teamView.test.ts` (2v1 zoom or focus), `Square/Square.test.tsx` (tooltips).

## Known limits

- On a phone, back-rank squares at 55° are small (about 29x15 px at 360 wide). 35° is the default for that reason.
- On a focused 2v1 half at Flat, there is only a thin strip around the board to drag on for turning.
