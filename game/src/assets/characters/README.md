# Character sprites

64x64 pixel art with 8 facing directions, generated with PixelLab (create-character-v3, low top-down view). Made on a trial account: confirm PixelLab's license terms before a commercial release.

Each bird has its own feather colour, silhouette and signature item, so they stay distinct at board size.

Reginald is not used in the game yet (review panel).

## Story avatars

Viktor, Wren, Coach Plover, Toby, the Twins, Bartholomew, Daisy, Oliver and the Seller are front-facing only (`south.png`). They are hand-drawn in code by `game/scripts/draw-story-avatars.py` to match the PixelLab set: chunky chibi shapes, a dark outline, light from the top left. Edit the script and re-run it to change one. The Tower 2 humans (Ignatius Ledger, Penny, Tick and Tock, Agatha, Barnaby, Hindsight, Horologe, Bertrand) are drawn the same way by `game/scripts/draw-tower2-avatars.py`. The Carrier and the Clock Shop keeper are PixelLab pigeons (prompts in `docs/art/sprite-list.md`). The Tower 3 humans (Hazel Moss, Rowan, the Allotment Committee, Petunia, Ferdinand, Barry, Dr. Lichen, Mortimer, Spore) are drawn by `game/scripts/draw-tower3-avatars.py`; Basil and the Potting Shed keeper are PixelLab pigeons. The Tower 4 humans (the Diplomat, the Footman, Lady Lorgnette, the Reflets, Count Fumée, the Jester, Madame Vex, "Nobody") and Viktor's Reflection (Viktor's avatar mirrored and silvered) are drawn by `game/scripts/draw-tower4-avatars.py`; Envoy, the Pigeon Ambassador and the Cloakroom attendant are PixelLab pigeons.

All avatars are looked up by character id through `AVATARS` / `avatarFor()` in `game/src/characters.ts`, and drawn with `CharacterAvatar` (head-and-shoulders crop, pixelated scaling). Story speaker names map to ids with `avatarForSpeaker()`.

Names, bios and art descriptors for the full cast (including a pigeon for every chess piece) are in `docs/characters.md`.

## Prompts

- **gerald**: a scruffy plump city rock pigeon, ruffled messy grey feathers sticking out, half-closed unimpressed eyes, wearing a worn brown tweed flat cap, iridescent green and purple neck, red feet, full body
- **egg**: hand-drawn to match the set (not PixelLab): a plain cream eggshell with a small zigzag crack near the top, dark outline, soft shading from the top left, the same shell colours as Chick's helmet. All 8 directions are the same egg; from behind the crack is out of view.
- **chick**: a tiny round fluffy bright yellow baby chick wearing a cracked white eggshell as a helmet on its head, huge innocent black eyes, tiny orange beak and feet, full body
- **pigeon**: a lean cocky street pigeon strutting with chest out, glossy dark teal and black feathers, wearing dark black sunglasses, a backwards red baseball cap and a thick gold chain necklace, swagger, pink feet, full body
- **magnus**: a proud pure white pigeon, wearing a tall black top hat and a red scarf with a small white cross, upright regal posture, dark eyes, pale pink feet, full body
- **margaret**: a small neat warm brown and cream pigeon, wearing large round glasses and a white pearl necklace, calm concentrating expression, smooth tidy feathers, full body
- **reginald**: a tall stuffy elderly charcoal black pigeon wearing a brown tweed jacket and a red bow tie, a gold monocle over one eye, a large white press badge pinned to the jacket, deeply disappointed frown, narrow upright posture, full body
