# Sound effects: picks from the Sonniss GDC bundle

Last updated: 3 Dec 2026. Source: the owner's sheet listing the bundle (346 sample file names across about 120 libraries).

**Before using:** check the licence on Sonniss's GDC bundle page. In past years it allowed royalty-free use in commercial games without attribution, but redistributing the raw files was not allowed. Confirm it for this year's bundle. Keep the originals out of the public repo, and ship only the trimmed, converted sounds the game uses.

## Best fits, by game area

| Game area | Library | What it gives us |
|---|---|---|
| Piece moves, captures, castling, promotion | **Board Game: Sound Set Kit for Tabletop and Digital Games** | Wooden piece slides and taps, and pieces knocked over. It replaces the 4 current sounds. |
| Menus, buttons, toggles, drawers | **Applicable Sounds: Organic UI and Building Games SFX**, **UI Interaction Elements**, **User Interface**, **System & UI Feedback Elements**, **Hybrid Game & UI Elements**, **Interface & Infographics** | Clicks, hovers, confirms, errors and pop-ups. The Organic UI set suits the wooden-sign Park look best. |
| Draft cards, dealing, flipping | **Casino Cards Vol. 1** | Shuffles, deals and flips for the fanned draft hand. |
| Unlocks, Mythics, Trinket drops, scratch reveals | **Scratch Card**, **HD Lock And Mechanism Sound Design Kit**, **Christmas Cracker** | Reveals, latches and a "pop" for rewards. |
| Achievement popup, victory | **Fireworks FX**, **Music Boxes**, **Cartoon & Animation Vol 2** | Small celebratory bursts and a music-box twinkle for the pigeon popup. |
| Comedy: Gerald, YEET, pigeon antics, failed moves | **Cartoon Bloopers**, **Cartoon Impacts**, **Cartoon & Animation Vol 2** | Boings, slips and bonks. They match the deadpan-silly tone. |
| Screen transitions (pigeon flock sweep) | **Air Designed**, **Ultra Transitions & Impacts**, **Elemental Mutation Whooshes and Impacts** | Whooshes to layer with wing flaps. |
| Modifier effects (fog, magic, board events) | **Emotion and Magic**, **Fantasy Game 2**, **Elemental Palette Designed Vol. 1**, **100 kHz Designed Ice**, **Sinister Textures 4/5** | Shimmers, freezes, fog swells and curse stings. |
| Park menu ambience (day, dusk, night) | **Public Spaces: Storms Lakes Parks and Rural Nature Exteriors**, **Public Spaces: Urban Life Exteriors**, **Urban Life**, **Public Spaces: Crowds Walla and Everyday Ambiences** | Park birds, distant city and a fountain bed. Loop quietly under the menu music. |
| Tower 1 (bell tower chess club) | **Church Bells**, **Music Boxes** | The Bell motif from the music list, and Wren's music-box flavour. |
| Tower 2 (the Clocktower, the Archivist) | **Antique Clocks**, **Antique Books**, **Antique Typewriter**, **Paper Foley**, **HD Lock And Mechanism** | Ticks and chimes, ledger page turns, stamps and typing for "It Is Written". |
| Chess clocks, low time | **Antique Clocks** | A tick for the last 20 seconds and a flag-fall sting. |
| Reginald's review, Scrapbook, crayon map | **Paper Foley**, **Antique Books**, **Antique Typewriter** | Page flips, a pen scratch and a typewriter ding for Reginald. |
| Tower 4 (the Diplomat, fog) | **Sinister Textures 4/5**, **Haunting Ambiences Vol. 3/5**, **Antique Telephone** | Fog beds and treaty "phone call" stings. |
| Tower 5 (pigeon world, the Flock vote, Nimbus Pluvial's indoor weather) | **British Walla and Crowd**, **City Rain**, **Interior Wind Rain and Storms**, **Stormy Night Ambience** | The Sanctum crowd murmur during The Vote, and the weather pigeon's indoor rain. |
| Tower defence style hits, boss phase changes | **Tower Defense Game**, **Colossal Impacts**, **Cinematic Horn Braams**, **Bass Drops & Downers** | Phase-change booms and boss reveals. Use sparingly. |

## What ships (3 Dec 2026)

The licence (`License - GDC Game Audio.pdf` in each bundle folder) allows modified use in commercial games without attribution. It forbids selling the files as they come, and using them to train AI. The raw bundle stays out of the repo (`.gitignore` blocks `*.wav` and `/SoundFX/`). Only the trimmed files in `game/src/assets/sfx` ship: 32 mono MP3s, about 270 KB in all. MP3 rather than Ogg, because older iPhones can't play Vorbis.

To rebuild them, or to change a pick, edit the list in `game/scripts/build-sfx.mjs` and run:

```
node game/scripts/build-sfx.mjs <unzipped bundle folder> [path to ffmpeg]
```

Each sound is cut, faded, mixed to mono and levelled. Peaks sit at -1 dBFS at most, and the average near -18 dB plus a per-sound offset. The picks were made from file names and loudness curves, without listening to them. Swap any that sound wrong.

| Sound | Source | Plays |
|---|---|---|
| move, castle (two taps), capture, click | Board Game kit | Moves, castling, captures, every button |
| card-deal, card-flip | Casino Cards, Board Game kit | Draft hand deals in; a card is picked |
| achievement, achievement-rare | User Interface (Button Arp Twinkle), Music Boxes | Achievement popup |
| win, lose, draw | Hybrid Game & UI (confetti), Cartoon Bloopers (dizzy), User Interface (plucks) | A watched game ends |
| clock-tick | Antique Clocks | Each second in the last 20 on the player's clock |
| page-turn | Paper Foley | Scrapbook sections |
| mod-lava, -freeze, -storm, -rumble | Elemental Mutation (fire), Tower Defense (freeze), Public Spaces (Texas thunder), Bass Drops (rattling downer) | Modifier events, as named in `game/src/sfx.ts` |
| mod-berserker, -cannon, -whoosh, -squelch, -splash, -whirr | Tower Defense (sword), Anime Game (cartoon blast), Ultra Transitions, Tower Defense (wood splat), Elemental Mutation (water), HD Lock and Mechanism | " |
| mod-ability, -reveal, -fog, -boing, -dice, -coin | Fantasy Game 2, Interface & Infographics, Emotion and Magic (drone), UI Interaction (boing), HD Game Materials (wood roll), UI Interaction (coins) | " |
| mod-traitor, -gong, -chime | Bass Drops (fast), Church Bells (one strike), Organic UI (kalimba) | " |

Still synthesized: the pigeon coos (see the gap below) and the check warning.

## The gap: pigeons

The sheet has **no pigeon or bird vocal library**. Pigeon coos are the game's core sound: the Coo motif, the Tower 5 coo-only speech and Viktor's nonsense coos. Options:
- Check the full bundle for bird or animal packs. The sheet shows only a few files per library. **Vox Bestiae: Source Elements** may have usable animal vocal layers.
- Record real pigeons on a phone in a park. It's free, and they're plentiful.
- Use a free CC0 source, or an AI sound effects tool.

## Skip

These don't fit a chess game: vehicles (cars, motorcycles, trains, pass-bys), weapons and fights, horror creatures, dinosaurs, police radio, hotel, factory, pool, volleyball, barbershop, and announcer voices.

## How to hand them over

1. Download the bundle from Sonniss. It's large, so pick only the libraries above.
2. Listen, and pick candidates. Send them in chat, or upload them to a GitHub branch. Any format works.
3. The team trims, levels and converts them to small `.mp3` or `.ogg` files. It maps them to game events in `game/src/sound.ts` and the music manager, and adds per-event sound settings where needed.
