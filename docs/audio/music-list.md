# Music List

Every music track Pigeon Chess needs, with a Suno prompt for each. The owner makes the music in Suno's own app. The team wires the files in.

**Related:** [Art Direction section 14](../art-direction.md) · [Story Mode](../story/README.md) · [Tower 1](../story/tower-1.md) · [Characters](../characters.md) · code: `game/src/music.ts`

## The sound of the game

Serious presentation, absurd content. The music is calm and classical: piano, strings, woodwinds, a harpsichord now and then. It plays it straight. The joke is that it is about pigeons.

Rules for every track:
- **Instrumental.** No vocals unless a track says so.
- **Quiet under play.** Battle music sits behind the move sounds. No loud drums, no big drops.
- **Loops cleanly.** Bed tracks end on the same chord and tempo they start on, so the loop point is not heard.
- **Stingers are short** (2 to 6 s) and end on a clear final note.

## Status key

- **Live:** a file is in the game.
- **Placeholder:** the game plays another track until this one arrives.
- **Later:** listed so it has an id, but nothing plays it yet.

## Tracks

### Menus

| Id | Status | Purpose |
|---|---|---|
| `menu-morning` | Placeholder (`bgm-menu`) | Park menu, 05:00 to 16:59 local time |
| `menu-dusk` | Placeholder (`bgm-menu`) | Park menu, 17:00 to 20:59 |
| `menu-night` | Placeholder (`bgm-menu`) | Park menu, 21:00 to 04:59 |
| `roost-shop` | Placeholder (`bgm-menu`) | The Roost (shop screens, both the main Roost and a Story Roost node) |

**`menu-morning`** · Bright, gentle, hopeful. 90 BPM. 2 to 3 min loop.
Loop notes: same key and tempo at both ends; no fade out.
> Suno style: `baroque chamber, solo piano, pizzicato strings, flute, light and airy, morning park, birdsong ambience, instrumental`
> Description: A calm, slightly formal piano and strings piece for a sunny morning in a city park. Polite, warm, a little pompous. Loops cleanly.

**`menu-dusk`** · Warm, golden, a touch wistful. 80 BPM. 2 to 3 min loop.
> Suno style: `romantic era piano, cello, soft french horn, warm, golden hour, reflective, instrumental`
> Description: The same park at sunset. A slow piano waltz with cello. Calm and a little nostalgic, never sad. Loops cleanly.

**`menu-night`** · Quiet, sleepy, a little mysterious. 70 BPM. 2 to 3 min loop.
> Suno style: `nocturne, felt piano, celesta, soft strings, quiet, late night, gentle mystery, instrumental`
> Description: A soft piano nocturne for the park at night. Lamplight, sleeping pigeons, a distant clock. Loops cleanly.

**`roost-shop`** · Cheerful, bustling, a bit cheeky. 105 BPM. 1.5 to 2 min loop.
> Suno style: `harpsichord, bassoon, pizzicato strings, playful baroque, market, cheeky, light percussion, instrumental`
> Description: A busy little baroque shop tune. A bread-roll market run by pigeons, played very seriously. Loops cleanly.

### Battles

| Id | Status | Purpose |
|---|---|---|
| `battle-casual` | Placeholder (`bgm-game`) | Bot matches, local matches and casual online |
| `battle-ranked` | Placeholder (`battle-casual`) | Ranked online matches |
| `battle-fast` | Placeholder (`battle-casual`) | Any match on a Bullet or Blitz clock |
| `battle-2v1` | Placeholder (`battle-casual`) | 2v1 team matches |
| `battle-tension` | Placeholder (`bgm-game`) | Swaps in when the player is in check or has 20 s or less on the clock |

**`battle-casual`** · Focused, calm, thinking music. 85 BPM. 3 to 4 min loop.
Loop notes: steady pulse, no big peaks, so it never fights the move sounds.
> Suno style: `minimal classical, piano ostinato, soft strings, pizzicato, focused, thinking, chess, instrumental, no drums`
> Description: Calm background music for a chess game. A thinking piece with a light pulse. Polite, steady and a little dry. Loops cleanly.

**`battle-ranked`** · Same calm, more at stake. 95 BPM. 3 to 4 min loop.
> Suno style: `neoclassical, string quartet, piano, steady pulse, serious, competitive, tense but restrained, instrumental, no vocals`
> Description: Serious tournament music for ranked chess. A string quartet that takes it very seriously. Restrained, never loud. Loops cleanly.

**`battle-fast`** · Quick, busy, energetic. 140 BPM. 2 to 3 min loop.
> Suno style: `fast baroque, harpsichord, spiccato strings, driving, urgent, vivaldi energy, light percussion, instrumental`
> Description: A fast, busy baroque piece for speed chess. Lots of quick notes, clear pulse, exciting but not loud. Loops cleanly.

**`battle-2v1`** · Two against one. Playful and a little lopsided. 100 BPM. 3 min loop.
> Suno style: `chamber orchestra, two clarinets against tuba, playful, call and response, comic tension, instrumental`
> Description: Two small instruments gang up on one big one, then the big one answers back. Comic and tense. Loops cleanly.

**`battle-tension`** · The same calm with the floor tilting. 100 BPM. 1 to 2 min loop.
Loop notes: it swaps in and out with a 0.8 s crossfade, so it should feel related to the battle tracks (same key, D minor works well).
> Suno style: `tense strings, low tremolo, ticking clock, piano pulses, suspense, minimal, instrumental, no drums`
> Description: Short suspense loop for when the king is in check or the clock is low. Low string tremolo and a ticking pulse. Quiet but nervous. Loops cleanly.

### Story Mode

| Id | Status | Purpose |
|---|---|---|
| `tower-1` | Placeholder (`bgm-menu`) | Tower 1 map, events, Perch and run screens |
| `tower-1-battle` | Placeholder (`battle-casual`) | Tower 1 regular matches |
| `boss-wren-1` | Placeholder (`tower-1-battle`) | Wren's fight, phase 1: Let's Play Pretend |
| `boss-wren-2` | Placeholder (`boss-wren-1`) | Phase 2: Margaret's Game |
| `boss-wren-3` | Placeholder (`boss-wren-2`) | Phase 3: Everybirdy, Help! |
| `tower-2` | Later | The Clocktower (theme: time). Boss: the Archivist |
| `tower-3` | Later | The Fungal Board (theme: spreading terrain). Boss: the Groundskeeper |
| `tower-4` | Later | The Mirror Palace (theme: fog and mirrors). Boss: the Diplomat |
| `tower-5` | Later | The Pigeon Sanctum (theme: pure chaos). Boss: the Flock |

**`tower-1`** · Wren's bell-tower chess club. Playful, a bit too slow. 75 BPM. 2 to 3 min loop.
From tower-1.md: a toy piano and music box playing a calm classical theme, slightly too slow.
> Suno style: `toy piano, music box, glockenspiel, slightly slow, playful, childlike, classical minuet, soft, instrumental`
> Description: A children's chess club in an old bell tower. A toy piano plays a polite classical minuet a little too slowly, with a music box. Sweet and silly. Loops cleanly.

**`tower-1-battle`** · The same theme, playing chess. 90 BPM. 2 to 3 min loop.
> Suno style: `toy piano, pizzicato strings, glockenspiel, woodblock, playful, light, classical, instrumental`
> Description: The tower-1 minuet with a bit more pulse for a match against a club kid. Still toy-like and gentle. Loops cleanly.

**`boss-wren-1`** · Let's Play Pretend. Make-believe and mischievous. 95 BPM. 2 min loop.
From tower-1.md: in the belfry the theme gets soft coos on the beat. A bell rings once per phase change (the game plays that bell, not the track).
> Suno style: `toy piano, music box, church bell tower ambience, soft pigeon coos on the beat, whimsical, mischievous, instrumental`
> Description: The tower-1 theme in the belfry. A child making up rules. Toy piano with soft pigeon coos on the beat. Loops cleanly.

**`boss-wren-2`** · Margaret's Game. Bigger and bolder. 110 BPM. 2 min loop.
> Suno style: `toy piano, strings, bassoon, glockenspiel, pigeon coos, building, playful tension, instrumental`
> Description: Same theme, more instruments join. Margaret the pigeon is playing now. Playful but tense. Loops cleanly.

**`boss-wren-3`** · Everybirdy, Help! Full flock, full drama. 125 BPM. 2 min loop.
> Suno style: `full chamber orchestra, toy piano lead, bells, timpani, choir of pigeon coos, dramatic, epic but silly, instrumental`
> Description: The tower-1 theme as a grand finale. Every pigeon joins in. Dramatic, triumphant and silly at once. Loops cleanly.

Tip: make the three boss tracks in one Suno session from the same seed or with "Extend", so they share a key and melody.

**`tower-2` to `tower-5`** · Placeholders until those towers are designed. Draft prompts:
- `tower-2` > `ticking clocks, harpsichord, pizzicato, clockwork, precise, mechanical baroque, instrumental`
- `tower-3` > `woodwinds, marimba, damp, earthy, slow growth, curious, garden, instrumental`
- `tower-4` > `glass harmonica, harp, mirrored melodies, mysterious, elegant, waltz, instrumental`
- `tower-5` > `chaotic orchestra, pigeon coos, wrong notes, absurd, grand, dramatic, instrumental`

Each later tower will also need a battle track and three boss phases, named the same way (`tower-2-battle`, `boss-archivist-1`, and so on).

### Stingers

Short one-shot pieces. They do not loop. The game lowers the music while one plays.

| Id | Status | Purpose |
|---|---|---|
| `sting-victory` | Missing (silent) | The player wins |
| `sting-defeat` | Missing (silent) | The player loses |
| `sting-reginald` | Missing (silent) | Plays after the result sting, as Reginald Beak's review appears |

A missing stinger plays nothing. The music carries on.

**`sting-victory`** · 3 to 5 s. Proud, a little over the top.
> Suno style: `short fanfare, brass, timpani roll, triumphant, classical, ends on final chord, instrumental`
> Description: A very short, very pompous victory fanfare. Ends on one big chord.

**`sting-defeat`** · 3 to 5 s. Sad trombone played with dignity.
> Suno style: `short, descending, solo cello and bassoon, melancholy, comic dignity, ends on low note, instrumental`
> Description: A very short, dignified "you lost" phrase. Falls to a low final note.

**`sting-reginald`** · 2 to 3 s. Deadpan critic.
Reginald Beak's face does not change. Not for a brilliancy, not for a blunder.
> Suno style: `short, solo harpsichord, two dry chords, deadpan, formal, instrumental`
> Description: Two dry, formal harpsichord chords. A critic clearing his throat.

Suno often makes clips longer than asked. Trim stingers in any audio editor and leave a short fade on the last note.

## How to export from Suno and hand files over

1. In Suno, open the song and use **Download**. Pick **MP3** (or WAV if your plan allows, and we convert).
2. Keep it at **44.1 kHz**. MP3 at 192 kbps or better. OGG is fine too.
3. **Name the file by its id** from this list, for example `battle-casual.mp3` or `boss-wren-2.mp3`. Lower case, hyphens, no spaces.
4. For loops, trim silence at the start and end. If the loop click is audible, say so and we will fix the loop point.
5. Hand the files over either way:
   - Attach them in a chat with Claude, or
   - Upload them to a GitHub branch in `game/public/sounds/music/` (GitHub web: **Add file**, **Upload files**, then commit to a new branch).
6. A team member adds the id to `SHIPPED_TRACKS` in `game/src/music.ts`. The track plays from then on. No other code change is needed.

Size: keep each loop under about 4 MB. Tracks load only when a screen needs them, so many tracks do not slow the first load.

## Licence

Suno's terms decide who owns the music. On a free plan, songs are for non-commercial use only. Commercial use (a game that sells anything, ads, or a store release) needs a paid Suno plan at the time the song is made. Songs made on a free plan do not become commercial if the plan is upgraded later. **The owner should check Suno's current terms before release** and keep a note of which plan each track was made on.

Update the Audio Credits line in Settings when real tracks replace the placeholders.
