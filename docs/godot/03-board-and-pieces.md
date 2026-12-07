# 3. The 3D board and sprite pieces

The board is a real 3D scene. The squares, the frame and the tile effects are 3D meshes. The pieces are pixel pigeons drawn as `Sprite3D` billboards. Each piece shows one of 8 facings, picked from the camera angle, so it looks right from any side. Full 3D piece models are a later option, and this design keeps that door open (see "Swapping in 3D models" at the end).

What the board shows comes from the rules. The board never decides rules. It reads a `SquareView` per square (port of `game/src/components/Board/boardView.ts`) and plays animations from the move record and the event list. See [02-rules-spec.md](02-rules-spec.md).

## 3.1 Scene tree

```
Board3D (Node3D)                      scenes/board/board_3d.tscn, board_3d.gd
├── CameraRig (Node3D)                camera_rig.gd: yaw, pitch, zoom, focus
│   └── Pitch (Node3D)
│       └── Camera3D                  orthographic or perspective (3.2)
├── Light (DirectionalLight3D)        light from the top left, soft shadows off on phones
├── Squares (Node3D)                  one MeshInstance3D per square, built from BoardShape
├── Frame (MeshInstance3D)            board rim, themed per board skin and tower
├── Tiles (Node3D)                    lava, ice, swamp, fog, storm, walls, statue, portals
├── Highlights (Node3D)               selected, legal targets, last move, check, previews
├── Pieces (Node3D)                   one PieceSprite per piece, keyed by piece id
├── Effects (Node3D)                  dust, embers, bursts, trails (GPUParticles3D or sprites)
├── PickPlane (StaticBody3D)          one flat collider for mouse and touch picking (3.4)
└── BoardHUD (CanvasLayer)            square labels, badges, ability targets, tooltips
```

- Squares are 1 unit wide. Square `a1` sits at x = 0, z = 0. File grows along +x, rank grows along -z. White's side is +z.
- `BoardShape` can be wider than 8 (2v1 boards go up to file `l`). Build squares from the shape, never from a fixed 8.
- Closed squares (`isClosed`, puzzle shapes) are not built at all. Void squares (storm, statue, barriers; used vent shafts in old games) keep a mesh but use the void look.

## 3.2 Camera

The camera orbits a focus point at the board's centre.

| Control | Desktop | Phone | Range | Default |
|---|---|---|---|---|
| Rotate (yaw) | Right drag, or Q and E | Two-finger twist | free, 360 degrees | 0 for White, 180 for Black |
| Tilt (pitch) | Right drag up and down, or R and F | Two-finger drag up and down | 35 to 89 degrees | 60 degrees |
| Zoom | Wheel, or + and - | Pinch | 0.6x to 1.6x of the fit distance | 1.0x (board fits the view) |
| Reset | Double right click, or the Reset view button | Double tap with two fingers, or the button | | |
| Snap | Hold Shift while rotating | | 45 degree steps | |

Rules:

- **One finger and left click never move the camera.** They select and move pieces. This keeps play safe on phones.
- **The board always fits.** "Fit distance" is the distance where the whole board, frame included, fits the viewport at the current yaw and pitch. Recompute it on resize and on rotation to portrait or landscape.
- **Top-down is one tap away.** A "Flat view" toggle sets pitch to 89 degrees and yaw to the side's default. Players who find 3D hard to read can stay there. Save the choice in settings (`board_view = "3d" | "flat"`).
- **Projection.** Use a perspective camera with a narrow field of view (about 30 degrees). This gives depth without making far pieces tiny. Offer an orthographic option in settings for players who want equal sizes.
- **Smoothing.** Ease the rig toward its target yaw, pitch and zoom over about 150 ms. With Reduce Motion, jump at once.
- **Auto turn in local two player.** Off by default. If on, the camera swings 180 degrees after each move (or jumps with Reduce Motion).
- **2v1.** Both friends play White, so both default to yaw 0.
- **Save per player.** Remember the last yaw, pitch and zoom per mode, so a player who likes a low angle keeps it.

Camera rig math in `camera_rig.gd`:

```gdscript
func _process(delta: float) -> void:
    var k := 1.0 if Settings.reduce_motion else 1.0 - exp(-delta * 20.0)
    yaw = lerp_angle(yaw, target_yaw, k)
    pitch = lerp(pitch, target_pitch, k)
    zoom = lerp(zoom, target_zoom, k)
    rotation.y = yaw
    $Pitch.rotation.x = -deg_to_rad(pitch)
    $Pitch/Camera3D.position.z = fit_distance() * zoom
```

## 3.3 Board looks

| Thing | How |
|---|---|
| Square colours | Two `StandardMaterial3D` per board skin (light and dark), unshaded or lightly shaded. Colours come from the board skin data (today `game/src/skins/packs.ts`, `boardTheme`). |
| Frame | A mesh per skin. Tower frames: Tower 1 crayon, Tower 2 clockwork, Tower 3 garden, Tower 4 mirror, Tower 5 Full Flock (art-direction.md 15.1). |
| Highlights | Thin quads 0.002 above the square. Selected, last move, legal target (dot on empty, ring on capture), check (red pulse on the King's square). |
| Tile effects | Decals or thin meshes on the square: lava (flames icon plus glow), ice, swamp, infected, frozen zone, storm (stripes), fog, portals, crop circles, tide, flock warning. Walls, hedges, flocks and the Gerald statue stand up as small props or billboards. |
| Never colour alone | Every tile effect also has an icon or pattern (art-direction.md section 13). |
| Square labels | Files and ranks on the frame edge, as Label3D facing the camera. Hidden in Flat view only if the player turns them off. |

The highlight colours and contrast rules from art-direction.md still apply. The contrast audit for Godot is described in [06-testing-ci-and-migration.md](06-testing-ci-and-migration.md).

## 3.4 Picking squares

Picking must work the same with mouse, touch, and at any camera angle.

1. On a press, cast a ray from the camera through the pointer: `camera.project_ray_origin(pos)` and `camera.project_ray_normal(pos)`.
2. Intersect it with the board plane y = 0 (math, no physics needed). Use `PickPlane` only if you later need physics picking.
3. Convert the hit point to a square: `file = floor(x + 0.5)`, `rank = floor(-z + 0.5)`. Ignore hits outside the shape or on closed squares.
4. **Tall sprites.** A billboard's head can cover the square behind it at low angles. So also test the piece sprites first: each `PieceSprite` has an `Area3D` with a box around the sprite. If the ray hits a piece's box, pick that piece's square. Otherwise use the plane hit.
5. Tap to select, tap to move, and drag to move, as on the web (`game/src/components/Board/interaction.ts` and `drag.ts`). Port those two files: they hold the select, deselect, drag threshold and drop rules.
6. **Dragging.** While dragging, the piece follows the pointer on the plane y = 0.25 and grows by 1.15 (the web's `LIFT`). On drop, it waits on the target square until the rules confirm the move (web: `LAND_HOLD_MS` 1500 ms), then snaps back if refused.
7. **Keyboard.** Arrow keys move a square cursor, Enter selects and moves, Escape cancels. The cursor moves in screen directions, so "up" follows the camera yaw rounded to 90 degrees.
8. **Ability targets.** When the player presses an ability button, legal ability targets show with the ability ring, and picking works the same way.

## 3.5 Billboard facing (8 directions)

Each piece has 8 sprite directions from PixelLab: S, SE, E, NE, N, NW, W, SW. PixelLab names the files `south.png`, `south-east.png`, `east.png`, `north-east.png`, `north.png`, `north-west.png`, `west.png`, `south-west.png` (see `game/src/assets/characters/gerald/`). In Godot, animation names use the short forms (`idle_se`). A piece has a **world facing**, and the sprite picks the frame set from the angle between that facing and the camera.

- **World facing.** White pieces face north (toward Black). Black pieces face south. While a piece moves, it faces its move direction (snapped to 8 directions), then turns back to its side's facing when it lands.
- **Shown direction.** `view = world_facing_angle - camera_yaw`, snapped to the nearest 45 degrees, mapped to one of the 8 sprite directions. With the camera behind White (yaw 0), a White piece shows its back (N), and a Black piece shows its front (S).
- **Billboard mode.** Use `BaseMaterial3D.BILLBOARD_FIXED_Y` (Y-billboard). The sprite stays upright and turns around the vertical axis only, so pieces never lean back when the camera tilts.
- **Pixel look.** `texture_filter = TEXTURE_FILTER_NEAREST`, `pixel_size` set so a 64 px frame is about 0.9 units tall. Alpha cut (`ALPHA_CUT_DISCARD`) so sprites sort and cast clean shadows. Shadow: a soft blob decal under each piece, not a real shadow, so it is cheap and readable.
- **Readable side colour.** White pieces are a light fill with a dark outline. Black are a dark fill with a light outline (progression.md 3.1). The sprite sheets carry this, so no runtime tint.

```gdscript
# piece_sprite.gd
const DIRS := ["s", "se", "e", "ne", "n", "nw", "w", "sw"]

func update_facing(camera_yaw: float) -> void:
    var rel := wrapf(world_facing - camera_yaw, 0.0, TAU)
    var idx := int(round(rel / (TAU / 8.0))) % 8
    if idx != dir_index:
        dir_index = idx
        play_state(state)  # same state, new direction, keeps the frame index
```

Direction angles: 0 is S (facing the camera at yaw 0), and they go counter-clockwise: SE, E, NE, N, NW, W, SW. Check one piece against its PixelLab sheet when wiring this, since PixelLab's own order may differ.

### Fallbacks

The web art spec (art-direction.md 5.4) only asks for S, N, E and W on piece sheets. The Godot build wants all 8. Until a piece has all 8:

| Missing | Use |
|---|---|
| A diagonal (SE, NE, NW, SW) | The nearest of its two neighbours, so SE uses S below 45 degrees from S |
| E or W | Mirror the other one (`flip_h`) |
| A whole piece type | The static icon from `game/src/assets/pieces/<type>.svg` rasterised to PNG, on a Y-billboard |
| A state row | idle, then the static icon |

## 3.6 Animation states

Each piece uses one `AnimatedSprite3D` with a `SpriteFrames` resource. Animation names are `<state>_<dir>`, for example `idle_s`, `hop_ne`. See [05-assets.md](05-assets.md) for how the frames are built.

| State | Loops | Plays when | From the web spec |
|---|---|---|---|
| `idle` | yes, 6 fps | Default | row 0 |
| `selected` | yes | The piece is picked up | row 1 |
| `hop` | no | The piece moves | row 2 |
| `capture` | no | The piece takes another | row 3 |
| `hit` | no | The piece is taken (then dust) | row 4 |
| `blocked` | yes | Held by Gerald, frozen, stuck in the swamp, or a move into it was refused | row 5 |
| `check` | yes | Kings only, while in check | row 6 |

The four owner-named states (idle, hop, capture, check) come first. `selected`, `hit` and `blocked` fall back to idle until made.

### Motion on the board

The piece sprite plays its state while the `PieceSprite` node moves in 3D. Keep the timings close to the web, which players already know.

| Event | Motion | Time |
|---|---|---|
| Move | Node slides from square to square on a small arc (peak 0.25 units), `hop` plays, small bounce on landing | 140 to 180 ms |
| Capture | Mover plays `capture`, taken piece plays `hit`, then fades with a dust puff | 180 ms fade |
| Castling | King and rook move together | same as move |
| En passant | The taken pawn fades on its own square | same as capture |
| Promotion | The pawn lands, then swaps to the new piece with a short flash | 200 ms |
| Ability | The piece plays `capture` (or `hop` if it moves), then the ability's effect plays on the target squares from the event | per card |
| Check | The King plays `check` and its square pulses red (pulse 750 ms, yoyo) | loops |
| Modifier event | Each `GameEvent` with `squares` plays a short burst on those squares | 500 ms |

Play animations in the order the rules produced them: the move first, then each new event in `eventHistory` (oldest first). Never wait for an animation before accepting the next input or applying the next server state. If a new state arrives mid-animation, finish instantly and snap to it.

Special effects worth their own scene (art-direction.md section 9): Gerald lands (drops in with a flutter, 200 ms), rook cannon (ball crosses in 400 ms, small shake), lava burn (embers), storm wave (squares crumble, 300 ms), gravity shift (warning arrows, then all pieces slide 400 ms; the board tilt from the web Phaser note becomes a short camera nudge), YOU DIED (screen card, 2 s), traitor (red glow, then the piece swaps side over 400 ms), berserker chain (each capture at 0.7x speed).

### Overlays on pieces

Modifier states draw on top of any piece set, in the same way for all sets (progression.md 3.1 rule 6). Port `game/src/components/Piece/pieceMarkers.ts`. It lists the badge marks and the spoken label:

| Mark | Meaning | Source |
|---|---|---|
| ❄ | frozen | Winter Is Coming cooldown |
| ≈ | stuck in the swamp | This Is My Swamp cooldown |
| O | pacifist | `isPacifist` |
| B | berserker (plus a faint red aura) | `isBerserker` |
| ! | traitor (red pulse) | `isTraitor` |
| » | chain ready | `hasPromotionChain` |
| ♞ | amazon queen | `isAmazon` |
| T | touched, must move | `isTouched` |
| ◇ | guarded this move | `isShielded` |
| … | doubting queen | `isDoubting` |
| number | egg rounds left | Hatchery cooldown |
| Gerald | Gerald sits on the piece | Distracted Piece cooldown |

Badges are `Label3D` or small `Sprite3D` icons stacked above the sprite's head, Y-billboarded, never scaled below a readable size. Hidden pieces (Invisibility Cloak, masks) are simply not in the view the player gets, so the board never needs to "hide" a piece itself.

## 3.7 Fog of war

Fog cards limit what a side sees. The rules give the visible squares per viewer (`engine/visibility.ts`). On the board:

- Fogged squares get a fog volume or a dark, softly animated quad, plus a pattern so it is not colour alone.
- Enemy pieces on fogged squares are not in the view at all.
- Online, the server already sends a redacted state (see [01-architecture.md](01-architecture.md)). Offline, the client runs the same redaction before drawing. The board draws only the view.

## 3.8 Reduce Motion

Reduce Motion is a setting (on by default if the OS asks for less motion; Godot has no cross-platform query, so read it on web via `JavaScriptBridge` and on mobile via a plugin, else default off). When it is on:

| Thing | With Reduce Motion |
|---|---|
| Piece move | Snap to the square at once. No arc, no hop animation. |
| Capture | Taken piece disappears at once. No dust. |
| Idle and check loops | Show frame 0 of idle (and frame 0 of check for a King in check). The red check square stays, without pulsing. |
| Camera | Rotation, tilt and zoom jump to the target. No auto turn swing. |
| Effects | No shake, no particle storms, no board nudge, no trails. Short fades (under 150 ms) are fine. |
| Modifier events | Still shown, as a still highlight on the squares for about 600 ms, plus the feed line. "Still show what happened." |
| Mythic shimmer | Off. |

Put one helper in `Settings` and use it everywhere: `Anim.duration(ms)` returns 0 with Reduce Motion. Tweens with duration 0 are applied at once.

## 3.9 Performance targets

| Target | Budget |
|---|---|
| Frame rate | 60 fps on a mid phone (about 2021), 30 fps floor on cheap phones |
| Draw calls | Under 150 in a normal match. Merge the 64 squares into one `MultiMeshInstance3D` per colour if needed. |
| Piece textures | One atlas per piece set and side. Load only the sets in use (the web loads only `setsInUse`). |
| Shadows | Blob decals on phones. Real shadows only on desktop, and only if they help. |
| Renderer | Use the Compatibility renderer. It runs on the web export and older phones. Mobile renderer is fine for native phones if tested. |

## 3.10 Swapping in 3D models later

Keep the piece behind one interface so models can replace sprites without touching the board:

```gdscript
# piece_view.gd (base class)
class_name PieceView extends Node3D
func set_piece(piece: Dictionary) -> void: pass
func play_state(state: StringName) -> void: pass
func set_markers(markers: Dictionary) -> void: pass
func update_facing(camera_yaw: float) -> void: pass
```

`PieceSprite` and a later `PieceModel` both extend `PieceView`. A model uses an `AnimationPlayer` with the same state names. A setting picks sprites or models per piece set.
