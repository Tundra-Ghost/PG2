# UI/UX overhaul: brainstorm

Status: direction chosen (2026-12-02). The ideas below stay for reference.

## Owner decisions (2026-12-02)

1. **Option C, hybrid 2.5D.** The board stays a clean 2D board with animated sprite pieces. The menu (and later the story map) is a 2.5D diorama.
2. **"The Park" menu,** with the object-to-screen layout below:

   | Object | Opens |
   |---|---|
   | Park bench | Play |
   | Clocktower | Ranked |
   | Bell tower on the skyline | Story |
   | Pigeon coop | Friends and 2v1 |
   | Notice board | Achievements |
   | Bread stall | Skins |
   | Lost-and-found box | Replays |
   | Chess table | Puzzles |

   A plain list menu always stays one tap away.
3. **The web game gets the new look first.** The Godot port comes later, and there the owner wants a 3D board.
4. **AI sprite tools (PixelLab, as used for the existing sprites)** until the owner commissions an artist.

Next steps:
- Art rules: the "Overhaul" section in [art-direction.md](../art-direction.md#15-overhaul-the-park-25d).
- Sprites and prompts: [sprite-list.md](../art/sprite-list.md) (added in the next PR).
- A playable preview of the Park menu will be added behind Settings > Display > "New menu (preview)".

## What we can learn from Gielinor Survivors

- **The menu is a scene, not a list.** Their title has animated flames and sits on a themed backdrop. It feels like a place.
- **It loads fast.** The page is tiny, and the heavy 3D code loads only when you play. We already do this (#272).
- **3D with Three.js.** Instanced meshes draw hordes cheaply, and the models are compressed.
- **It all runs in a normal web page** with React. No game engine needed.

## The big question first: Godot

You plan to move to Godot after the new year. That changes what is worth building now.

- **Code does not carry over.** Any web menu or 3D board code we write now gets rewritten in Godot.
- **Art does carry over.** Sprites, sprite sheets, 3D models (.glb), sounds, music, layouts and design docs all move to Godot as they are. Godot has good tools for animated sprites and 3D.

**Recommendation:** spend effort now on the *design and the assets*: menu concept, art style, animated sprites or 3D models, and mockups. Build only a light web version of the new menu, so players and friends can try it during testing. Then the Godot build gets the finished look almost for free.

## Option A: Animated 2D sprites (recommended)

We already have pixel pigeon sprites at 64x64 in 8 directions (`game/src/assets/characters/`), and a cast sheet (`docs/characters.md`).

- **Pieces come alive.** Pigeon pieces idle (bob, preen, blink), hop to their new square, flap on a capture, and puff up when in check.
- **The menu is a living park plaza.** Pigeons wander, Viktor sits on a bench, and Margaret steals bread.
- **The style stays readable on phones,** and it is cheap to run.
- **It ports to Godot cleanly.** AnimatedSprite2D takes sprite sheets as they are.
- **Cost:** mostly art. Each character needs idle, hop, flap and hit loops of about 4 to 8 frames.

## Option B: Full 3D (like Gielinor Survivors)

- A 3D board with a tilted camera, low-poly pigeon pieces, and lighting that changes per tower: a bell tower for Tower 1, a clocktower for Tower 2, and so on.
- **Pros:** striking, and it matches the inspiration. Story towers could look amazing.
- **Cons:**
  - The most work by far.
  - Harder to read pieces at phone size.
  - Slower on cheap phones.
  - We would build it twice, web now and Godot later.
- If you want 3D, it is better done once, in Godot.

## Option C: Hybrid

- The board stays clean 2D for play, with animated sprite pieces (Option A).
- The menu and story map are a small 3D or 2.5D diorama, a park or a tower you can pan around.
- **Pros:** a "wow" first impression, while the game stays readable.
- **Cons:** two art pipelines.

## Menu concept: "The Park"

The main menu is one park scene at dusk. Each menu item is an object you tap:

| Object | Opens |
|---|---|
| Park bench (Viktor sitting) | Play vs bot |
| Clocktower | Ranked and time controls |
| The bell tower on the skyline | Story mode (towers light up as you clear them) |
| Pigeon coop | Friends, challenges, 2v1 |
| Notice board | Achievements and stats |
| Bread stall | Skins and packs |
| Lost-and-found box | Replays |
| Chess table under a lamp | Puzzles |

Other ideas for the scene:

- **Animated title.** "Pigeon Chess" with feathers drifting down. A pigeon lands on the logo and pecks it.
- **Time of day.** The sky changes with the player's real time: morning, dusk or night.
- **Ambient sound.** Coos, distant traffic and a fountain.
- **Accessibility.** A plain list menu is always one tap away, for players who want it. With Reduce Motion on, the scene is still and buttons are clearly labelled.
- **On phones.** The scene is a tall portrait crop, with the main buttons in thumb reach at the bottom.

## Other UX ideas

- **Screen transitions.** A flock of pigeons sweeps across the screen between menus.
- **Draft screen.** Cards fan out like a hand, and flip when picked.
- **Result screen.** Reginald Beak, the critic, gives a one-line review of your game.
- **Story map.** Drawn like a child's crayon map in Tower 1, since it is Wren's world.
- **Opponent intros.** A short vs-screen with character portraits before story and ranked matches.
- **Sound design pass.** Each menu object makes its own sound.

## Suggested plan

1. **Owner picks a direction:** A, B or C, plus the menu concept.
2. **Graphic artist** writes an art direction update and makes still mockups of the park menu, on phone and desktop.
3. **Owner approves** the mockups.
4. **Art first:** sprite sheets (or 3D models) for pieces and the main characters.
5. **A light web build** of the park menu and animated pieces, for playtests with friends.
6. **Everything lands in the Godot port docs (#251),** so the Godot build starts with the final look.

## Questions for you

1. Option A, B or C?
2. Do you like "The Park" menu, or do you have another setting in mind?
3. Should the web game get the new look before Godot, or only Godot?
4. Should we use an AI sprite tool (PixelLab, as the sprites README suggests) or commission an artist for final art?
