# Pigeon Chess in Godot: port docs

These docs let a team start a new Godot repo and build the full game: the rules with all 100 modifiers, a 3D board with pixel pigeon pieces, the Park menu, Story towers 1 to 5, progression, online play and 2v1. Issue: #251.

Read them in order.

| Doc | What it covers |
|---|---|
| [1. Overview and architecture](01-architecture.md) | Owner decisions, where the rules live (and why), repo layout, autoloads, scenes, save data, the online server protocol, Story sync |
| [2. Rules spec](02-rules-spec.md) | Plain chess, the turn pipeline, modifier hooks, events tied to sides, randomness, abilities, hidden information, draft, bots, and every modifier by id with links to its code and bible entry |
| [3. The 3D board and sprite pieces](03-board-and-pieces.md) | Camera, rotation, tilt, zoom, picking squares, 8-direction billboards, animation states, overlays, fog, Reduce Motion |
| [4. Every screen](04-screens.md) | Park menu, draft, match, Story and bosses, Scrapbook, Mastery, Trinkets, titles, Mythics, online, 2v1, friends, replays, puzzles, achievements, settings, moderation, admin |
| [5. Asset pipeline](05-assets.md) | PixelLab to SpriteFrames, music manager, Suno, Sonniss, fonts |
| [6. Testing, CI and migration](06-testing-ci-and-migration.md) | Conformance vectors, porting the tests, headless Godot CI, moving accounts and saves from the web game |
| [7. Milestones](07-milestones.md) | What to do now in PG2, the Godot milestones with sizes, risks |

## The decisions in one place

- **Switch after the new year.** The web game stays live until the Godot build reaches parity.
- **New repo** for the Godot project. The team edits `.gd`, `.tscn` and `.tres` text files. The owner makes sprites and animation, with the team's help.
- **Rules:** ported to GDScript. The server in this repo stays TypeScript and authoritative online. Conformance vectors exported from game-core keep the two the same.
- **Board:** a real 3D board you can rotate, tilt and zoom, with 8-direction pixel sprite pieces (`Sprite3D` billboards) that face the camera. A Flat view is one tap away. 3D models are a later option.
- **Menus:** the Park diorama, as on the web.
- **Art:** PixelLab, 8 directions, idle, hop, capture and check first, built into `SpriteFrames` by a script.
- **CI:** headless Godot runs unit tests, vectors and asset checks on every push.

## Other docs these build on

[modifier-bible.md](../modifier-bible.md) (card designs) · [story/](../story/README.md) (towers and bosses) · [progression.md](../progression.md) · [art-direction.md](../art-direction.md) · [art/sprite-list.md](../art/sprite-list.md) · [audio/music-list.md](../audio/music-list.md) · [audio/sonniss-picks.md](../audio/sonniss-picks.md) · [modes/2v1.md](../modes/2v1.md) · [admin.md](../admin.md) · [characters.md](../characters.md)

When the code and these docs disagree, the code wins. Fix the doc.
