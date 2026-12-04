# 5. Asset pipeline

How art, animation, audio and fonts get from their source into the Godot project. The owner makes sprites and animations (with the team's help) and music. The team wires them in with scripts, so nobody hand-edits `.tres` files for art.

## 5.1 Where things live

| Kind | Source (owner drops files here) | Imported (generated, committed) |
|---|---|---|
| Piece sprites | `art/pieces/<set>/<type>-<color>/<state>/<dir>.png` or a sheet plus JSON | `assets/pieces/<set>/<type>_<color>.tres` (SpriteFrames) |
| Characters (park, story, portraits) | `art/characters/<id>/...` | `assets/characters/<id>.tres` |
| Park layers and objects | `art/park/<id>-<state>.png` | `assets/park/*.tres` and `.png` |
| Board skins | `art/boards/<id>/` | `assets/boards/<id>.tres` (materials and a `BoardSkin` resource) |
| Modifier icons | `art/icons/<MOD-ID>.png` (or SVG) | imported textures |
| Avatar parts | `art/avatar/<part>.png` | imported textures |
| Music | `audio/music/<track-id>.ogg` | Godot imports as `AudioStreamOggVorbis` with loop points |
| Sound effects | `audio/sfx/<name>.ogg` | imported |
| Fonts | `assets/fonts/*.ttf` | `FontFile` and the UI `Theme` |

Keep large masters (PSD, Aseprite, WAV) out of the repo, in the owner's storage. Commit only what ships plus the PixelLab JSON metadata.

Today's web art to carry over: `game/src/assets/characters/` (8-direction PNGs per character), `game/src/assets/park/` (WebP sheets, `-idle` and `-hover`), `game/src/assets/pieces/*.svg` (static piece icons, the fallback), `game/src/assets/avatar/`, `game/src/assets/boards/`, `game/src/assets/modifier-icons/`, `game/src/assets/menu/`. Convert WebP to PNG on import (Godot imports WebP too, but PNG keeps the pipeline simple).

## 5.2 PixelLab to SpriteFrames

### Making the art

The prompts, sizes and status of every sprite are in [docs/art/sprite-list.md](../art/sprite-list.md). Style rules are in [art-direction.md](../art-direction.md) sections 5 and 15. For the Godot board:

| Setting | Value |
|---|---|
| Tool | PixelLab "Create character" (v3), then "Animate character" |
| Size | 64 by 64 px |
| View | Low top-down |
| Directions | **All 8** (the web only needed S, N, E, W) |
| States | idle, hop, capture, check (kings only) first. Then selected, hit, blocked. |
| Frames | idle 4 (6 fps, loop), hop 6, capture 6, check 4 (loop), selected 2 (loop), hit 4, blocked 2 (loop) |
| Side colours | White: light fill, dark outline. Black: dark fill, light outline. Separate sheets per side, no runtime tint. |
| Licence | Existing sprites were made on a trial account. Confirm PixelLab's terms allow commercial use before release. |

Generate each animation for the south direction first, check it, then the other seven.

### Using the API

The PixelLab API (`api.pixellab.ai`) can script the runs. The key goes in an `Authorization: Bearer` header and never in the repo. In the cloud team's sessions the proxy adds the key, so scripts send a dummy key. Read PixelLab's current API docs for endpoint names and limits; they change.

A script `tools/pixellab_fetch.py` (or `.gd` run headless) should:

1. Read a job list (`art/jobs.json`): character id, prompt, size, view, and the states with their action lines.
2. Create the character, then each animation per direction.
3. Save frames as `art/pieces/<set>/<type>-<color>/<state>/<dir>/<frame>.png` plus `meta.json` with prompt, seed and job ids, so a sprite can be remade.
4. Never overwrite a file the owner has edited by hand: skip if `meta.json` says `locked: true`.

The first set made this way is the Pigeon Set: `art/pieces/pigeon_pixel/`, south frames for White and north frames for Black, each piece with its 8 rotation stills and a `meta.json`. Settings, re-rolls and what is still missing are in [sprite-list.md](../art/sprite-list.md#pigeon-set-the-piece-pigeons-4-dec-2026).

### Building SpriteFrames

`tools/build_spriteframes.gd` runs headless (`godot --headless --script tools/build_spriteframes.gd`) and in CI. For each piece folder:

1. Load every frame PNG.
2. Pack all frames of one piece and side into one atlas PNG (max 2048 by 2048).
3. Create a `SpriteFrames` with one animation per state and direction: `idle_s`, `idle_se`, ..., `hop_n`, `capture_w`, `check_s`.
4. Set speed (12 fps default, idle 6 fps) and loop per state from a table in the script.
5. Fill gaps by the fallback rules in [03-board-and-pieces.md 3.5](03-board-and-pieces.md#fallbacks) (nearest direction, mirror E and W, idle for missing states), and log each gap so the sprite list stays honest.
6. Save `assets/pieces/<set>/<type>_<color>.tres`.

Import settings for all pixel art (set once in `.import` defaults): filter off (nearest), mipmaps off, compression lossless. In 3D, the `Sprite3D` material uses nearest filtering and alpha cut (3.5).

**Piece baseline.** Every frame keeps the piece's feet on the same row, with 8 px of empty margin (art-direction.md 5.4). The build script checks the lowest opaque row per frame and warns if it moves.

**Readability check.** For each piece set and side, the script renders the idle frame on both square colours of every board skin and runs the contrast audit (06). A set that fails on a board is not offered with that board.

### Other sprites

| Thing | How |
|---|---|
| Park objects | Horizontal sheets `{id}-{state}.png`, frames left to right (idle, hover). Imported as `SpriteFrames` for `AnimatedSprite2D`. |
| Park layers | Wide strips at 1x. `Parallax2D` with whole-number scale. Tinted per time of day in code. |
| Character portraits | `south.png` crops for dialogue and banners. The web draws a head-and-shoulders crop (`CharacterAvatar`); do the same with an `AtlasTexture` region. |
| Hand-drawn avatars | Story humans are drawn by Python scripts (`game/scripts/draw-*-avatars.py`). Copy the scripts and their outputs. |
| Modifier icons | One per card id, same size. Category colour frame drawn in the UI, not baked in. |
| Effects | Dust, embers, sparkles: small sprite sheets or `GPUParticles3D` with a pixel texture. Keep them under 1.5 s. |

## 5.3 Audio

### Music manager (`autoload/music.gd`)

Port `game/src/music.ts`. It works like this:

- **Track ids** (from [docs/audio/music-list.md](../audio/music-list.md)): `menu-morning`, `menu-dusk`, `menu-night`, `roost-shop`, `battle-casual`, `battle-ranked`, `battle-fast`, `battle-2v1`, `battle-tension`, `tower-1` to `tower-5`, `tower-1-battle`, `boss-wren-1`, `boss-wren-2`, `boss-wren-3`, `sting-victory`, `sting-defeat`, `sting-reginald`.
- **Fallbacks.** Only two tracks exist today (`bgm-menu`, `bgm-game`). Every other id falls back along a chain to one of them. Keep the fallback table, so a new file just drops in. Stingers have no fallback and play nothing until made.
- **Crossfade** 800 ms between beds. Use two or more `AudioStreamPlayer` nodes and tween their volume in dB.
- **Stingers** duck the music to 25% and are capped at 15 s.
- **Resume.** Up to 4 paused tracks keep their position, so going back to the menu resumes its track.
- **Pause** when the app loses focus (`NOTIFICATION_APPLICATION_FOCUS_OUT`) and resume on focus.
- **Web export:** audio only starts after the first tap or click (browser rule). Start silent and unlock on the first input.

When each track plays:

| Where | Track |
|---|---|
| Park and menus | `menu-morning` (05:00 to 16:59), `menu-dusk` (17:00 to 20:59), `menu-night` |
| Story map | `tower-N`; the shop `roost-shop` |
| Story match | `tower-1-battle` (non-boss), boss `boss-wren-1/2/3` by phase |
| 2v1 | `battle-2v1` |
| Bullet or Blitz | `battle-fast` |
| Ranked | `battle-ranked` |
| Other matches | `battle-casual` |
| In check, or 20 s or less on the clock | `battle-tension` |
| Result | `sting-victory` or `sting-defeat`, then `sting-reginald`; a draw plays only Reginald's |

### Making the music (Suno)

The owner makes music in Suno. The Style, Exclude and tag lines for every track are in [docs/audio/music-list.md](../audio/music-list.md), with the shared motifs (The Coo, Viktor's Theme, Wren's Theme, The Bell, Reginald's Chords). Rules: instrumental, quiet under play, loops cleanly, stingers 2 to 6 s.

For Godot: export from Suno, trim, convert to `.ogg` (Vorbis, 44.1 kHz, normalised to the same loudness, about -16 LUFS for beds), name it by track id, and drop it in `audio/music/`. Set the loop on import (`loop = true`, with `loop_offset` if the track has an intro). Check Suno's licence for your plan before release.

### Sound effects

- **Bus layout:** `Master` with `Music`, `SFX` and `UI` buses, one slider each (art-direction.md 14 asks for three groups).
- **`autoload/sfx.gd`:** `play(name)` with ±5% pitch variation on repeated sounds (moves). Pool of `AudioStreamPlayer` nodes so sounds never cut each other off.
- **Today's sounds:** move, capture, castle, button click (`game/src/*.mp3`, `game/public/sounds/`). Convert to `.ogg`.
- **Event sounds** from art-direction.md 14 (check, lava burn, Gerald lands, freeze, rook cannon, berserker, traitor, storm, vent, ability, gong). Each card event in the rules has a `modifierId`; map ids to sounds in `data/sfx_map.json`.
- **Sonniss GDC bundle:** picks per game area are in [docs/audio/sonniss-picks.md](../audio/sonniss-picks.md) (board game kit for moves, casino cards for the draft, antique clocks for Tower 2 and low time, paper foley for Reginald and the Scrapbook, park ambience for the menu). Check this year's licence. Keep the raw files out of the repo; ship only trimmed `.ogg` files. Effects stay under 1.5 s (ambience excepted).
- **Pigeon coos:** the bundle has none. The sonniss-picks doc lists the options. Coos are the core sound, so solve this early.
- **Every sound has a visual twin.** The game must be fully playable muted.

### Credits

The web credits say "SFX from pigeon-chess prototype · BGM: Treasure Trove Tango (CC)". Keep a `data/credits.json` with every source (Suno tracks, Sonniss libraries, fonts, PixelLab), shown in Settings > Feedback > Audio Credits and in the Credits roll.

## 5.4 Fonts

| Role | Font | Weights | Use |
|---|---|---|---|
| Display | Playfair Display | 700, 900, italic 400 and 700 | Titles, headings, Viktor's lines, card names, park signs |
| Body | DM Sans | 300, 400, 500, italic 300 | UI text, rules, tutorials, wooden planks |
| Mono | DM Mono | 400, 500 | Ids, stats, timers, ratings |
| Hand | Patrick Hand | 400 | Tower 1 crayon map labels |

- All four are open licence (SIL OFL) from Google Fonts. Download the `.ttf` files into `assets/fonts/` and commit them with their licence files. The web loads them from Google Fonts; Godot must bundle them.
- Build one `Theme` with these as default fonts and the sizes from art-direction.md section 3 (Hero 64 to 96, H1 40 to 52, H2 28 to 36, H3 20 to 24, Body 14 to 16, Label 12 to 14, Mono 11 to 13). On phones, body never under 14 px and labels never under 12 px.
- Turn on MSDF for Playfair at large sizes, so titles stay sharp when scaled. Pixel art text on signs is part of the sprite, not a font.
- The web board asks for "JetBrains Mono" but never loads it (it falls back). In Godot use DM Mono there.
- Emoji and the chess glyphs used in badges (♞, ❄, ≈, ◇): bundle a fallback font that has them, or draw them as small icons. Icons are safer.

## 5.5 Accessibility checks on assets

- **Contrast audit** for UI text and for pieces on every board (06).
- **Never colour alone:** tile effects and highlights each have an icon or pattern.
- **Colour-blind check:** test category colours and hazards with deuteranopia, protanopia and tritanopia filters (a debug overlay shader in the project).
