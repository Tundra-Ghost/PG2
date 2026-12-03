# Music List

Every music track Pigeon Chess needs, with a Suno prompt for each. The owner makes the music in Suno's own app. The team wires the files in.

**Related:** [Art Direction section 14](../art-direction.md) · [Story Mode](../story/README.md) · [Tower 1](../story/tower-1.md) · [Characters](../characters.md) · code: `game/src/music.ts`

## The sound of the game

**Deadpan Grandeur** (art-direction.md section 1): everything is presented with full seriousness, and the absurdity is in the content. The music is a proper chamber orchestra that plays it completely straight. It just happens to be about pigeons in a park.

Rules for every track:
- **Instrumental.** No vocals unless a track says so.
- **Quiet under play.** Battle music sits behind the move sounds. No loud drums, no big drops.
- **Loops cleanly.** Bed tracks end on the same chord and tempo they start on, so the loop point is not heard.
- **Stingers are short** (2 to 6 s) and end on a clear final note.

### Shared motifs

These recur so the soundtrack feels like one game. Suno cannot copy a melody exactly, so each is described in words in the Style field. For the closest match, make one track with the motif, then use **Cover** or **Extend** from it for the related tracks.

| Motif | Sound | Where |
|---|---|---|
| **The Coo** | Two soft falling notes (a minor third) on clarinet or bassoon, like a polite coo | Menus, battles, the Wren boss (on the beat), every stinger |
| **Viktor's Theme** | A stern, slow four-note descending minor line on solo cello. Too serious for the room. | Ranked, tension, defeat sting |
| **Wren's Theme** | A bouncy major melody on toy piano and music box, played a little too slowly | Tower 1, all three Wren phases |
| **The Bell** | One deep tower bell | Tower 1 boss tracks, Tower 2 hint. The phase-change bell itself is a sound effect, not in the track. |
| **Reginald's Chords** | Two dry harpsichord chords | Reginald sting only |

Reference moods (no artist names in prompts): baroque chamber music, a Victorian park bandstand, a nature documentary narrated with a straight face, a silent-film piano, a music box in an attic.

## Suno settings for every track

- **Mode:** Custom (Advanced).
- **Model:** the newest model on your plan. Generate 2 takes, keep the best.
- **Instrumental:** on.
- **Style of Music:** paste the Style line. Each one here is under 200 characters, so it fits older and newer limits.
- **Exclude Styles:** paste the Exclude line. Negative words in the Style field are often ignored, so they go here.
- **Lyrics:** paste the tag layout. Tags in square brackets guide the sections; they are hints, not commands. If the Lyrics box is hidden while Instrumental is on, turn Instrumental off, paste only the tags (no words), and keep `vocals` in Exclude.
- **Title:** the track id, so the download is already named right.
- **Length:** use the Duration setting if your plan has it. Otherwise trim in an editor.

Every Exclude line starts with: `vocals, singing, choir lyrics, rap, EDM, dubstep, heavy drums, distorted guitar, autotune`. Track lines below add to it.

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
| `roost-shop` | Placeholder (`bgm-menu`) | The Roost shop node in Story runs |

#### `menu-morning`
Why it fits: the Park at its most dignified. Pigeons reviewing the newspapers.
90 BPM · 2 to 3 min loop · start here, then Cover it for dusk and night.
- **Style:** `baroque chamber, solo piano, pizzicato strings, flute, clarinet, 90 bpm, bright, polite, pompous, morning park, gentle, loopable, instrumental`
- **Exclude:** (base) `, sad, dark, fade out`
- **Lyrics:**
```
[Intro: solo piano, 2 bars]
[Main Theme: piano and pizzicato, clarinet answers with a two-note falling coo]
[Instrumental: flute takes the melody, light and airy]
[Break: strings only, soft]
[Main Theme: full ensemble, same key as the start]
[End: hold the opening chord, no fade]
```

#### `menu-dusk`
Why it fits: same Park, golden light, the old men packing up their boards.
80 BPM · 2 to 3 min loop · best made as a Cover of `menu-morning`.
- **Style:** `romantic piano waltz, cello, soft french horn, clarinet coo motif, 80 bpm, warm, golden hour, reflective, loopable, instrumental`
- **Exclude:** (base) `, fade out`
- **Lyrics:**
```
[Intro: piano alone]
[Main Theme: slow waltz, cello under the melody]
[Instrumental: french horn answer, two-note coo on clarinet]
[Main Theme: softer]
[End: on the home chord]
```

#### `menu-night`
Why it fits: lamplight, sleeping pigeons, a distant clock.
70 BPM · 2 to 3 min loop.
- **Style:** `nocturne, felt piano, celesta, soft strings, distant clock ticks, 70 bpm, quiet, sleepy, gentle mystery, loopable, instrumental`
- **Exclude:** (base) `, loud, bright brass`
- **Lyrics:**
```
[Intro: felt piano, very soft]
[Main Theme: piano nocturne, celesta sparkles]
[Break: strings hold, a slow two-note coo on low clarinet]
[Main Theme]
[End: quiet, same chord as the start]
```

#### `roost-shop`
Why it fits: a bread-roll market run by pigeons, played very seriously.
105 BPM · 1.5 to 2 min loop.
- **Style:** `playful baroque, harpsichord, bassoon, pizzicato strings, woodblock, 105 bpm, cheeky, bustling market, light, loopable, instrumental`
- **Exclude:** (base) `, slow, sad`
- **Lyrics:**
```
[Intro: harpsichord vamp]
[Main Theme: bassoon melody, cheeky]
[Instrumental: pizzicato and woodblock trade phrases]
[Main Theme]
[End: back to the vamp, hard stop]
```

### Battles

| Id | Status | Purpose |
|---|---|---|
| `battle-casual` | Placeholder (`bgm-game`) | Bot matches, local matches and casual online |
| `battle-ranked` | Placeholder (`battle-casual`) | Ranked online matches |
| `battle-fast` | Placeholder (`battle-casual`) | Any match on a Bullet or Blitz clock |
| `battle-2v1` | Placeholder (`battle-casual`) | 2v1 team matches |
| `battle-tension` | Placeholder (`bgm-game`) | Swaps in when the player is in check or has 20 s or less on the clock |

The game crossfades between battle tracks in 0.8 s. Make `battle-casual`, `battle-ranked` and `battle-tension` in the **same key (D minor works well)** so the swaps sound related.

#### `battle-casual`
Why it fits: thinking music. Polite, steady, a little dry, never louder than a piece on wood.
85 BPM · 3 to 4 min loop.
- **Style:** `minimal classical, piano ostinato, soft strings, pizzicato, clarinet coo motif, D minor, 85 bpm, focused, calm, steady pulse, loopable, instrumental`
- **Exclude:** (base) `, percussion, big crescendo, fade out`
- **Lyrics:**
```
[Intro: piano ostinato alone]
[Main Theme: strings join, low and even]
[Instrumental: clarinet two-note coo answers the piano]
[Break: pizzicato only, thinking]
[Main Theme: same level as before, no build]
[End: back to the opening ostinato]
```

#### `battle-ranked`
Why it fits: same calm, more at stake. A string quartet that takes a pigeon chess ladder very seriously.
95 BPM · 3 to 4 min loop.
- **Style:** `neoclassical string quartet, piano, solo cello lead, stern descending four-note motif, D minor, 95 bpm, serious, competitive, restrained, loopable, instrumental`
- **Exclude:** (base) `, percussion, epic trailer, fade out`
- **Lyrics:**
```
[Intro: solo cello, stern four-note descending line]
[Main Theme: quartet, steady pulse]
[Instrumental: piano takes the line, strings answer]
[Break: cello and piano only]
[Main Theme: restrained, no climax]
[End: cello four-note line, same key]
```

#### `battle-fast`
Why it fits: Bullet and Blitz. Many quick notes, clear pulse, exciting but not loud.
140 BPM · 2 to 3 min loop.
- **Style:** `fast baroque, harpsichord, spiccato strings, light snare brushes, clarinet coo motif, 140 bpm, urgent, driving, energetic, loopable, instrumental`
- **Exclude:** (base) `, slow, rock drums, fade out`
- **Lyrics:**
```
[Intro: harpsichord running notes]
[Main Theme: spiccato strings drive]
[Instrumental: fast call and response, clarinet coo on the off beat]
[Break: harpsichord alone, 2 bars]
[Main Theme]
[End: hard stop on the home chord]
```

#### `battle-2v1`
Why it fits: two small instruments gang up on one big one. Comic and tense.
100 BPM · 3 min loop.
- **Style:** `comic chamber orchestra, two clarinets against tuba, call and response, pizzicato, 100 bpm, playful, lopsided, comic tension, loopable, instrumental`
- **Exclude:** (base) `, fade out`
- **Lyrics:**
```
[Intro: tuba alone, pompous]
[Main Theme: two clarinets interrupt the tuba]
[Instrumental: tuba answers back, strings keep score]
[Break: all three argue at once, then stop]
[Main Theme]
[End: one last tuba note]
```

#### `battle-tension`
Why it fits: the floor tilts. Viktor's Theme comes back under a ticking pulse.
100 BPM · 1 to 2 min loop · it swaps in and out often, so no intro and no ending.
- **Style:** `suspense, low string tremolo, ticking clock pulse, piano pulses, solo cello four-note descending motif, D minor, 100 bpm, nervous, quiet, minimal, loopable, instrumental`
- **Exclude:** (base) `, percussion, big hit, fade out, long intro`
- **Lyrics:**
```
[Main Theme: low tremolo and ticking pulse from the first beat]
[Instrumental: cello four-note line, nervous]
[Main Theme: same level]
[End: cut on the beat, no fade]
```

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
| `tower-4` | Placeholder (`bgm-menu`) | The Mirror Palace map, events, Roost and Perch (theme: fog and mirrors). Boss: the Diplomat |
| `tower-4-battle` | Later | Tower 4 regular matches: a string quartet waltz, one violin always half a bar behind |
| `boss-diplomat-1` | Later | The Diplomat, Opening Pleasantries: a quiet ballroom waltz, harp, pizzicato, polite |
| `boss-diplomat-2` | Later | Hard Bargaining: the waltz in a minor key, cello counter-melody, pen-scratch percussion |
| `boss-diplomat-3` | Later | The Final Offer: the same waltz, full orchestra, very slow, a single glass harmonica note at the end |
| `tower-5` | Placeholder (`bgm-menu`) | The Pigeon Sanctum map, events, Roost and Perch (theme: pure chaos). Boss: the Flock. A Cover of `tower-1`'s minuet: grand orchestra, coo chorus, bells, 120 bpm |
| `tower-5-battle` | Later | Tower 5 regular matches: organ and strings, coo chorus on the off-beat |
| `boss-flock-1` | Later | Call to Order: solemn organ, a gavel knock as percussion, coos as a choir, played completely straight |
| `boss-flock-2` | Later | Filibuster: three melodies at once (one per bloc), arguing, resolving only on the bar line |
| `boss-flock-3` | Later | Full Flock: organ, orchestra, bells, three thousand coos, Wren's toy-piano theme on top. One bell, hard stop |

Make `tower-1` first. Make the other four Tower 1 tracks as **Covers** of it so Wren's Theme carries through.

#### `tower-1`
Why it fits: tower-1.md says it exactly. A toy piano and music box play a calm classical theme, slightly too slow. Saturday Juniors chess club, juice boxes, crayon drawings.
75 BPM · 2 to 3 min loop.
- **Style:** `toy piano, music box, glockenspiel, soft pizzicato, classical minuet, slightly too slow, 75 bpm, playful, childlike, sweet, loopable, instrumental`
- **Exclude:** (base) `, dark, scary, fade out`
- **Lyrics:**
```
[Intro: music box alone]
[Main Theme: toy piano minuet, a little too slow]
[Instrumental: glockenspiel answers, soft clarinet coo]
[Break: music box winds down, then picks up again]
[Main Theme]
[End: on the home chord]
```

#### `tower-1-battle`
Why it fits: the same minuet, now playing chess against a club kid who is sure the knight can fly.
90 BPM · 2 to 3 min loop · Cover of `tower-1`.
- **Style:** `toy piano, pizzicato strings, glockenspiel, woodblock, classical minuet, 90 bpm, playful, light, gentle pulse, loopable, instrumental`
- **Exclude:** (base) `, dark, fade out`
- **Lyrics:**
```
[Intro: woodblock and toy piano]
[Main Theme: minuet with pizzicato pulse]
[Instrumental: glockenspiel and clarinet coo trade]
[Main Theme]
[End: hard stop]
```

#### `boss-wren-1` Let's Play Pretend
Why it fits: the belfry. Wren makes up rules with total confidence. Soft coos on the beat (tower-1.md).
95 BPM · 2 min loop · Cover of `tower-1`.
- **Style:** `toy piano, music box, deep bell once, soft pigeon coos on the beat, pizzicato, 95 bpm, whimsical, mischievous, make-believe, loopable, instrumental`
- **Exclude:** (base) `, scary, fade out`
- **Lyrics:**
```
[Intro: one deep bell, then music box]
[Main Theme: toy piano, coos on every beat]
[Instrumental: the melody changes key for no reason, then back]
[Main Theme]
[End: on the home chord]
```

#### `boss-wren-2` Margaret's Game
Why it fits: Margaret (rated 1,400, never speaks) is playing now. More instruments join, bolder.
110 BPM · 2 min loop · Cover or Extend of `boss-wren-1`.
- **Style:** `toy piano lead, strings, bassoon, glockenspiel, deep bell, pigeon coos, 110 bpm, building, bolder, playful tension, loopable, instrumental`
- **Exclude:** (base) `, fade out`
- **Lyrics:**
```
[Intro: bassoon two-note coo, then toy piano]
[Main Theme: strings join under the toy piano]
[Build: glockenspiel and bassoon chase each other]
[Main Theme: fuller]
[End: hard stop]
```

#### `boss-wren-3` Everybirdy, Help!
Why it fits: every pigeon on the beams leans in. Grand finale, triumphant and silly at once.
125 BPM · 2 min loop · Cover or Extend of `boss-wren-2`.
- **Style:** `full chamber orchestra, toy piano lead, tower bells, timpani, pigeon coo chorus, 125 bpm, dramatic, grand, triumphant, silly, loopable, instrumental`
- **Exclude:** (base minus heavy drums) `vocals, singing, choir lyrics, rap, EDM, dubstep, distorted guitar, autotune, fade out`
- **Lyrics:**
```
[Intro: bells and timpani roll]
[Main Theme: full orchestra plays the toy piano tune, very seriously]
[Build: coos on every beat, strings climb]
[Climax: everything at once]
[Main Theme]
[End: one bell, hard stop]
```

#### `tower-2` to `tower-5`
Placeholders until those towers are designed. Draft Style lines (add the base Exclude):
- `tower-2` The Clocktower: `clockwork baroque, harpsichord, ticking clocks, pizzicato, deep bell, 100 bpm, precise, mechanical, loopable, instrumental`
- `tower-3` The Fungal Board: `woodwinds, marimba, low strings, 80 bpm, damp, earthy, slow growth, curious garden, loopable, instrumental`
- `tower-4` The Mirror Palace: `glass harmonica, harp, mirrored melody, waltz, 85 bpm, mysterious, elegant, misty, loopable, instrumental`
- `tower-5` The Pigeon Sanctum: `grand orchestra, pigeon coo chorus, wrong notes on purpose, bells, 120 bpm, absurd, grand, chaotic, loopable, instrumental`

Each later tower will also need a battle track and three boss phases, named the same way (`tower-2-battle`, `boss-archivist-1`, and so on).

### Stingers

Short one-shot pieces. They do not loop. The game lowers the music to a quarter while one plays.

| Id | Status | Purpose |
|---|---|---|
| `sting-victory` | Missing (silent) | The player wins |
| `sting-defeat` | Missing (silent) | The player loses |
| `sting-reginald` | Missing (silent) | Plays after the result sting, as Reginald Beak's review appears |

A missing stinger plays nothing. The music carries on.

#### `sting-victory`
Why it fits: a very pompous fanfare for beating a pigeon at chess.
3 to 5 s.
- **Style:** `short fanfare, brass, timpani roll, clarinet coo at the end, triumphant, pompous, classical, hard stop, instrumental`
- **Exclude:** (base) `, fade out, long`
- **Lyrics:**
```
[Intro: timpani roll]
[Fanfare: brass, 2 bars]
[End: one big chord, then silence]
```

#### `sting-defeat`
Why it fits: Viktor's Theme, losing with dignity.
3 to 5 s.
- **Style:** `short, solo cello and bassoon, stern descending four-note motif, melancholy, comic dignity, ends on low note, instrumental`
- **Exclude:** (base) `, fade out, long`
- **Lyrics:**
```
[Cello: four slow falling notes]
[End: bassoon low note, then silence]
```

#### `sting-reginald`
Why it fits: Reginald Beak's face does not change. Not for a brilliancy, not for a blunder.
2 to 3 s.
- **Style:** `short, solo harpsichord, two dry chords, deadpan, formal, hard stop, instrumental`
- **Exclude:** (base) `, fade out, melody, long`
- **Lyrics:**
```
[Harpsichord: two dry chords]
[End]
```

## How to get loops and stingers out of Suno

Suno makes songs, not loops. It often adds an intro and a fade, and stingers come out far too long. Plan to trim every track.

**Loops (bed tracks)**
1. Pick the take whose start and end are closest in key and energy.
2. Cut the intro if it differs from the main theme. Start the file on a downbeat.
3. End the file on the bar before the fade starts, also on a downbeat. A loop of whole bars at the stated BPM loops best.
4. Leave no silence at either end. Add a 5 to 10 ms fade at each edge to stop clicks. Do not add a long fade: the game already crossfades tracks in **0.8 s**.
5. Play the end into the start in your editor. If you hear a bump, move the end point by one bar.

**Stingers**
1. Find the first strong ending in the take (often 4 to 8 s in).
2. Cut right after the last note rings, with a 100 to 300 ms fade.
3. Aim for 2 to 6 s. The game ducks the music for the whole stinger.

Free editors that do this: Audacity, or the trim tool in most phone audio apps.

## How to export from Suno and hand files over

1. In Suno, open the song and use **Download**. Pick **MP3** (or WAV if your plan allows; we convert).
2. Keep it at **44.1 kHz**. MP3 at 192 kbps or better. OGG is fine too.
3. **Name the file by its id** from this list, for example `battle-casual.mp3` or `boss-wren-2.mp3`. Lower case, hyphens, no spaces.
4. Hand the files over either way:
   - Attach them in a chat with Claude, or
   - Upload them to a GitHub branch in `game/public/sounds/music/` (GitHub web: **Add file**, **Upload files**, then commit to a new branch).
5. A team member adds the id to `SHIPPED_TRACKS` in `game/src/music.ts`. The track plays from then on. No other code change is needed.

Size: keep each loop under about 4 MB. Tracks load only when a screen needs them, so many tracks do not slow the first load.

## Owner checklist

- [ ] Paid Suno plan active **before** making the tracks (see Licence).
- [ ] Make `menu-morning`, `battle-casual` and `tower-1` first. They replace the placeholders on the most screens.
- [ ] Make related tracks as Covers of these three so the motifs carry.
- [ ] Instrumental on, Style and Exclude pasted, Title set to the id.
- [ ] Trim loops to whole bars; trim stingers to 2 to 6 s.
- [ ] Export MP3, 44.1 kHz, 192 kbps or better, named by id.
- [ ] Send the files (chat or GitHub branch) with a note of the Suno plan used.

## Licence

Suno's terms decide who owns the music. On a free plan, songs are for non-commercial use only. Commercial use (a game that sells anything, ads, or a store release) needs a paid Suno plan at the time the song is made. Songs made on a free plan do not become commercial if the plan is upgraded later. **The owner should check Suno's current terms before release** and keep a note of which plan each track was made on.

Update the Audio Credits line in Settings when real tracks replace the placeholders.

## Suno research notes

Checked on 3 December 2026. Most sources are third-party guides; Suno's own help pages could not be read from here. Treat numbers as approximate and check the live Create form.

- **Model:** guides name v6 (with v6-wild for Pro and Premier, v6-mini for all plans), announced September 2026. One older guide names v5.5 as newest. Not verified on Suno's site.
- **Fields:** Custom mode has Style of Music, Exclude Styles (under Advanced Options), Lyrics and Title, plus an Instrumental toggle. Newer guides give about 1,000 characters for Style and Exclude and 5,000 for Lyrics; older ones give 200 for Style. Our Style lines stay under 200 either way.
- **Exclude:** "no drums" typed in the Style field is often ignored. Put unwanted things in Exclude Styles. It is a strong hint, not a guarantee.
- **Instrumental:** turn on Instrumental, end the Style line with `instrumental`, and list vocals in Exclude.
- **Meta tags:** [Intro], [Verse], [Break], [Instrumental], [Solo], [Outro] and [End] guide structure. [End] asks for a hard stop; [Outro] for a closing section. [Intro] is often ignored. Tags are hints, and fewer tags work better than many.
- **Length and editing:** songs up to 8 minutes. Extend adds length. A Duration setting was reported in July 2026. Cover remakes a track in a new style, useful to carry a melody. Replace Section could not be verified.
- **Personas:** paid feature. Not needed here; Cover gives the shared sound.
- **Loops and stingers:** no source covered game loops or stingers. The trim steps above are our own practice.
- **Licence:** songs made on Pro or Premier carry commercial rights. Free plan songs are non-commercial, and upgrading later is not retroactive.

Sources:
- [How to Write Suno Prompts: Style, Exclude and Lyrics Boxes (apmonster.ai)](https://apmonster.ai/guides/suno/)
- [Suno Custom Mode 2026 (hookgenius.app)](https://hookgenius.app/learn/suno-custom-mode-guide/)
- [Suno Character Limits 2026 (hookgenius.app)](https://hookgenius.app/learn/suno-character-limits/)
- [Suno v6 Prompt Guide (hookgenius.app)](https://hookgenius.app/learn/suno-v6-guide/)
- [Suno Exclude Guide 2026 (jackrighteous.com)](https://jackrighteous.com/en-us/blogs/guides-using-suno-ai-music-creation/negative-prompting-suno-v5-guide)
- [Suno Exclude Styles (sunopromptpro.com)](https://www.sunopromptpro.com/en/guides/suno-exclude-styles/)
- [Suno best practices (bitwize-music-studio on GitHub)](https://github.com/bitwize-music-studio/claude-ai-music-skills/blob/main/reference/suno/best-practices.md)
- [Suno Guide: Tags, Meta Tags and Prompts, v6 update (blakecrosley.com)](https://blakecrosley.com/guides/suno)
- [Meta-Tags Reference (niller2005.github.io)](https://niller2005.github.io/suno/guide/meta-tags.html)
- [Suno MetaTags in V6 (jackrighteous.com)](https://jackrighteous.com/es-us/blogs/guides-using-suno-ai-music-creation/suno-ai-4-5-metatag-tutorial)
- [Introducing v4.5 (suno.com blog)](https://suno.com/blog/introducing-v4-5)
- [Suno AI Explained: Models, Plans and Song Rights (nhimg.org)](https://nhimg.org/suno-ai-explained)
