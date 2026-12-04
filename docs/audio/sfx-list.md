# Sound effects: the full list

Last updated: 4 Dec 2026. This is the owner's checklist for finding sounds. Tick a box when you have a sound you like.

**How to read it**
- **Name** is the file name the game uses (`game/src/assets/sfx/<name>.mp3`). New names need a small code change; tell the manager when a batch is ready.
- **Now** is what plays today: a Sonniss file, `synth` (made in code), or `none`.
- **Look for** is a short brief. Search words that work well in sound libraries are in *italics*.
- **P1** matters most (heard every game). **P2** is heard often. **P3** is polish.

**Rules of thumb**
- Keep UI sounds under 0.3 s and board sounds under 0.5 s. Stingers can be 1 to 2 s.
- The game's tone is cozy and deadpan-silly: wood, paper, pigeons, small cartoon bonks. Avoid harsh, realistic or scary sounds.
- Pigeons are the signature. If a moment could coo, it probably should.
- Sounds repeat a lot. A sound that is funny once can grate on the 50th play. Have 2 to 4 variations for the most frequent ones (moves, captures, coos).

**To swap a sound:** edit its line in `game/scripts/build-sfx.mjs` (source file name, start, length, gain), then run `node game/scripts/build-sfx.mjs D:\ZIP`. Sounds from other sources (recordings, CC0 sites) can be dropped into `game/src/assets/sfx/` with the same name; check their licence first.

---

## 1. The board (P1)

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `move` | Any piece moves | Sonniss wood tap | A soft wooden piece set down on a board. *chess piece place*, *wood tap*. 3 to 4 variations. |
| [ ] | `move-pigeon` | A Pigeon piece hops | none | A short flutter plus a light landing. *wing flap short*, *bird hop*. |
| [ ] | `capture` | A piece is taken | Sonniss pieces knocked | A piece knocked over and sliding off. *chess capture*, *wood knock over*. Should feel more final than `move`. 3 variations. |
| [ ] | `capture-pigeon` | A Pigeon is taken | none | An indignant coo plus a flap away. Comedy, not pain. |
| [ ] | `castle` | Castling | `move` twice | Two quick taps, king then rook. |
| [ ] | `check` | A king is in check | none | A short warning: a wooden knock, or a single bell ding. Must cut through. |
| [ ] | `checkmate` | Checkmate | none | A heavier knock plus a falling king rolling. *wood thud*, *piece fall roll*. |
| [ ] | `promote` | A pawn promotes | none | A rising sparkle or a small fanfare. *magic chime up*, *level up*. |
| [ ] | `en-passant` | En passant | `capture` | Optional: a sneaky swipe. *swish*. |
| [ ] | `pick-up` | You pick up or select a piece | none | A tiny wooden lift. *wood lift*, *click soft*. Very quiet. |
| [ ] | `illegal` | You try a move that isn't allowed | none | A soft "nope": a dull wood bonk or a short buzz. Not harsh. |
| [ ] | `premove` | A premove is set (online) | none | A faint tick. |
| [ ] | `stalemate` | Stalemate | `draw` | A shrug: a deflating sound or a slide whistle down. |

## 2. Clocks and timers (P1)

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `clock-tick` | Your last 20 seconds | Sonniss antique clock | A clean single tick. Not stressful at 1 per second. *clock tick single*. |
| [ ] | `clock-low` | You hit 10 seconds | none | A short double tick or soft alarm. |
| [ ] | `flag-fall` | Time runs out | none | A small bell or a clock "clunk". *clock stop*, *bell ding*. |
| [ ] | `clock-press` | A move ends your turn in a timed game | none | A chess clock button press. *chess clock*, *button mechanical*. |
| [ ] | `your-turn` | It becomes your turn online, when the tab is in the background | none | A gentle coo or a soft chime. |

## 3. Match start and end (P1)

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `match-start` | The match begins | none | A soft whistle or a board shuffle. |
| [ ] | `vs-screen` | The vs-screen slides in (story and ranked) | none | A quick whoosh plus an impact. *swoosh hit*. |
| [ ] | `win` | You win | Sonniss confetti | A cheerful burst: confetti, a short music-box flourish, happy coos. 1 to 2 s. |
| [ ] | `lose` | You lose | Sonniss cartoon dizzy | A sad trombone is too much. A deflating "womp", or a pigeon flapping off. 1 s. |
| [ ] | `draw` | A draw | Sonniss | A neutral two-note chime, or a shrug sound. |
| [ ] | `resign` | Someone resigns | none | A piece tipped over gently. |
| [ ] | `reginald` | Reginald's one-line review appears | none | A typewriter line plus a ding. *typewriter ding*. |
| [ ] | `elo-up` | Ranked ELO goes up | none | A small rising tick. |
| [ ] | `elo-down` | Ranked ELO goes down | none | A small falling tick. |

## 4. The draft (P1)

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `card-deal` | Cards fan out | Sonniss dealing | A quick card deal. *card deal*, *card slide*. |
| [ ] | `card-flip` | You open a card's details | Sonniss card flip | A crisp card flip. |
| [ ] | `card-pick` | You draft a card | none | A satisfying "slot in": a card snapped onto a table. |
| [ ] | `card-unpick` | You remove a drafted card | none | A softer reverse slide. |
| [ ] | `card-hover` | Pointer over a card (desktop) | none | A whisper of paper. Very quiet. |
| [ ] | `budget-full` | Not enough points for a card | none | A dull tap or a coin "clink-no". |
| [ ] | `draft-random` | Draft Random shuffles a hand | none | A card shuffle. *riffle shuffle*. |
| [ ] | `draft-lock` | You confirm your draft | none | A stamp or a card stack tapped square. |
| [ ] | `opponent-reveal` | The opponent's picks are shown | none | Cards turned face up. |

## 5. Modifier sounds (P1 for the shared ones, P2 for unique ones)

Today 23 shared sounds cover all 100 cards. The easiest win is to make these 23 great first. Unique sounds per card can come slowly.

### Shared sounds

| Done | Name | Used by | Now | Look for |
|---|---|---|---|---|
| [ ] | `mod-ability` | Active abilities | Sonniss | A "power used" sound: a magic swish plus a tap. |
| [ ] | `mod-berserker` | BOY., Reject Queen | Sonniss | A short battle yell or a drum hit. Cartoonish. |
| [ ] | `mod-boing` | Comedy cards (YEET, Bless You, MINE!) | Sonniss | A spring boing. *boing*, *cartoon spring*. |
| [ ] | `mod-cannon` | Minesweeper, FOR THE EMPEROR, Overseas Hire | Sonniss | A small cartoon cannon or pop. Not a real gun. |
| [ ] | `mod-chime` | Many rule cards | Sonniss | A neutral "rule applied" chime. Heard a lot, so keep it gentle. |
| [ ] | `mod-coin` | Death And Taxes, Moneyball, Stonks, Everyone Has A Price | Sonniss | Coins dropped in a jar. *coin drop*. |
| [ ] | `mod-dice` | Roll For Initiative | Sonniss | Dice rolled on wood. |
| [ ] | `mod-fog` | Fog of War cards | Sonniss | A soft swell of air. *fog*, *wind soft swell*. |
| [ ] | `mod-freeze` | Winter Is Coming, Let It Go | Sonniss | Ice crackling over. *ice freeze*. |
| [ ] | `mod-gong` | YOU DIED, Gravitational Anomaly | Sonniss | A deep gong or a low boom. |
| [ ] | `mod-lava` | The Floor Is Lava | Sonniss | A bubbling sizzle. *lava bubble*, *sizzle*. |
| [ ] | `mod-reveal` | Hidden pieces revealed | Sonniss | A curtain pulled, or a magic "ta-da" shimmer. |
| [ ] | `mod-rumble` | Shake It Off | Sonniss | A short table rumble. |
| [ ] | `mod-splash` | Tide Goes In, Tide Goes Out | Sonniss | A small wave. |
| [ ] | `mod-squelch` | Cordyceptic Spread, This Is My Swamp | Sonniss | A wet squelch. Gross but cute. |
| [ ] | `mod-storm` | The Storm Closes In | Sonniss | Thunder far off plus rain hiss. |
| [ ] | `mod-traitor` | They Were The Traitor | Sonniss | A dramatic "dun dun DUN" sting, short. |
| [ ] | `mod-whirr` | Factory Must Grow, Roundabout, Roomba | Sonniss | A machine whirr. |
| [ ] | `mod-whoosh` | Movement abilities | Sonniss | A fast whoosh. |
| [ ] | `coo` | The Birds, Gerald, Hatoful Gambit, Hatchery | synth | A real pigeon coo. **Biggest gap.** See section 9. |

### Ability button (P1)

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `ability-arm` | You tap an ability button | none | A "ready" click, like a pen click. |
| [ ] | `ability-target` | You hover or pick a target square | none | A tiny tick. |
| [ ] | `ability-cancel` | You cancel an ability | none | A soft reverse click. |
| [ ] | `ability-ready` | An ability comes off cooldown | none | A small bright ding. |

### Unique sound ideas, card by card (P2 and P3)

Optional. Tick the ones you want a special sound for. "Now" is the shared sound it uses today.

#### A. Board Mutations

| Done | Card | Now | Idea |
|---|---|---|---|
| [ ] | The Cordyceptic Spread | squelch | Creaky fungus growth, a wet pop when it spreads |
| [ ] | The Floor Is Lava | lava | Lava bubble when it moves, a sizzle when a piece burns |
| [ ] | Vent Tiles | whoosh | A steam vent hiss |
| [ ] | Winter Is Coming | freeze | Wind howl plus ice crackle |
| [ ] | The Storm Closes In | storm | A thunder roll that gets closer each ring |
| [ ] | This Is My Swamp | squelch | Mud plop, a frog croak |
| [ ] | Gravitational Anomaly | gong | A low "wub" bending in pitch |
| [ ] | Bandersnatch Protocol | none | A VHS rewind or a menu choice beep |
| [ ] | The Birds | coo | A flock taking off |
| [ ] | The Factory Must Grow | whirr | A conveyor clank |
| [ ] | Thinking With Portals | whoosh | A portal "vwoom" in and out |
| [ ] | Let It Go | freeze | A sparkly ice shimmer |
| [ ] | The Magic Roundabout | whirr | A merry-go-round tinkle |
| [ ] | Minesweeper | cannon | A small pop, a click when flagged |
| [ ] | The Roomba | whirr | A vacuum bump into a wall |
| [ ] | Monument To Gerald | coo | A tiny choir "ahh" plus a coo |
| [ ] | Tide Goes In, Tide Goes Out | splash | Waves in and out |
| [ ] | Shake It Off | rumble | A table shake with rattling pieces |
| [ ] | Crop Circles | reveal | A UFO "woo-ooo" |
| [ ] | One Way Street | chime | A car horn beep (small, cartoon) |

#### B. Cursed

| Done | Card | Now | Idea |
|---|---|---|---|
| [ ] | YOU DIED | gong | A deep slow boom |
| [ ] | Distracted Piece | none | A "huh?" or a squirrel squeak |
| [ ] | No, I Don't Think I Will | chime | A flat "nope" honk |
| [ ] | Heavy Is The Crown | chime | A heavy metal clunk |
| [ ] | 50 First Moves | fog | A record scratch, "who are you?" |
| [ ] | They Were The Traitor | traitor | A dramatic sting |
| [ ] | Conscientious Objector | chime | A protest whistle |
| [ ] | 7/10 — Too Many Pieces | none | A critic's "hmm" |
| [ ] | Speedrun Any% | chime | A fast-forward zip |
| [ ] | Main Character Syndrome | chime | A spotlight "clunk" plus a choir hit |
| [ ] | Case Of The Mondays | chime | A yawn or a sad coffee slurp |
| [ ] | Bless You | boing | A sneeze |
| [ ] | Death And Taxes | coin | A cash register |
| [ ] | Imposter Syndrome | boing | A suspicious sting |
| [ ] | Commitment Issues | chime | A door creak, then shut |
| [ ] | Lunch Break | chime | A lunch bell, a paper bag crinkle |
| [ ] | MINE! | boing | A seagull "MINE" squawk |
| [ ] | Rubber Banding | boing | A rubber band twang |
| [ ] | Peer Pressure | chime | A crowd "ooh" |
| [ ] | Roll For Initiative | dice | A d20 clatter |
| [ ] | Whack-A-Mole | boing | A springy "pop" as a pawn pops up, with a toy hammer knock |

#### C. Active Abilities

| Done | Card | Now | Idea |
|---|---|---|---|
| [ ] | I Hereby Declare | none | A gavel bang |
| [ ] | Forgive Me, For I Have Moved | ability | A church bell tink |
| [ ] | Did I Do That? | ability | A cartoon oops |
| [ ] | Retaliatory Swipe | ability | A claw swipe |
| [ ] | Quiet Quitting | ability | A sigh, a chair creak |
| [ ] | FOR THE EMPEROR | cannon | A war horn, short |
| [ ] | This Is Necessary | none | A grim drum hit |
| [ ] | I've Been Waiting For This | none | A slow menacing chuckle |
| [ ] | YEET | boing | A big throw whoosh plus a distant thud |
| [ ] | Leap Of Faith | whoosh | A long jump whoosh, a hay-bale landing |
| [ ] | GET OVER HERE! | whoosh | A rope or chain zip |
| [ ] | Freaky Friday | whoosh | A body-swap warble |
| [ ] | Wonderbread | ability | A bread bag crinkle |
| [ ] | Run, Forrest, Run | whoosh | Quick footsteps |
| [ ] | Ctrl+Z | ability | A tape rewind |
| [ ] | Bullet Time | whoosh | A slow-motion "whooom" |
| [ ] | Get Off My Lawn | boing | A grumpy shout, a cane tap |
| [ ] | Dirt Hut | ability | Dirt shovelled, block placed |
| [ ] | Everyone Has A Price | coin | Coins counted |
| [ ] | Gotta Go Fast | whoosh | A super-speed zip |

#### D. Fog of War

| Done | Card | Now | Idea |
|---|---|---|---|
| [ ] | It's Dark And I'm Scared | fog | A light switch off, a whimper |
| [ ] | I'm Literally Right Here | none | A cough |
| [ ] | What's In The Cloud, Bro | none | A smoke puff |
| [ ] | Known Unknowns | fog | A question-mark "hm?" |
| [ ] | Sus | reveal | A "sus" sting |
| [ ] | Cat Mode | reveal | A meow |
| [ ] | Recalculating… | boing | A sat-nav chime |
| [ ] | Big Beak Is Watching | reveal | A camera shutter |
| [ ] | Invisibility Cloak | reveal | A fabric swish, a shimmer |
| [ ] | Night Shift | fog | Crickets, a night owl |
| [ ] | Footprints | reveal | Soft steps |
| [ ] | Flashlight | reveal | A flashlight click |
| [ ] | Poker Face | chime | Poker chips |
| [ ] | Shell Game | reveal | Cups sliding on a table |
| [ ] | Camouflage | reveal | Leaves rustling |
| [ ] | Jump Scare | fog | A mild "boo" (keep it gentle) |
| [ ] | Crystal Ball | reveal | A mystic shimmer |
| [ ] | Tells | reveal | A heartbeat thump |
| [ ] | Spoiler Alert | chime | A gasp |
| [ ] | Masquerade | reveal | A masquerade waltz sting |

#### E. Asymmetric Armies

| Done | Card | Now | Idea |
|---|---|---|---|
| [ ] | Hatoful Gambit | coo | Pigeon squad coos |
| [ ] | The Small Council | chime | Murmured whispers |
| [ ] | Yeah, There Are Three Of Them | chime | Three trumpet blasts |
| [ ] | Equivalent Exchange | none | An alchemy clap |
| [ ] | Twin Telepathy | whoosh | A psychic "wee-ooo" |
| [ ] | BOY. | berserker | A war roar |
| [ ] | Reject Queen, Embrace Knight | berserker | A horse whinny |
| [ ] | Moneyball | coin | A bat crack, coins |
| [ ] | Slay Queen | chime | A sassy finger snap |
| [ ] | Holy Knight | chime | A choir "ahh" |
| [ ] | Lawrence Of Arabia | chime | A desert wind, a camel grunt |
| [ ] | Hopscotch | chime | A chalk hop |
| [ ] | Overseas Hire | cannon | A ship horn |
| [ ] | Crab Rave | chime | A crab click-clack |
| [ ] | Stonks | coin | A stock ticker up |
| [ ] | Hatchery | coo | An egg crack, a chick cheep |
| [ ] | The Bodyguard | whoosh | A "get down!" dive |
| [ ] | Zerg Rush | chime | Many tiny footsteps |
| [ ] | Knight Rider | whoosh | A synth "woo-woo" |
| [ ] | Elephant In The Room | chime | An elephant trumpet |
| [ ] | Respawn | chime | A soft "pop" as a pawn appears, like a video game spawn |

### Tactical Nuke kill streak (P2, design)

From `docs/design/tactical-nuke.md`. All sounds must be our own. Never use the Modern Warfare 2 sounds, its voice line, or anything made to sound like them. Keep them silly, not scary.

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `nuke-streak` | Kill streak hits 5, 10, 15 or 20 (streak owner only) | none | A quick rising coo plus a soft wood tick. Pitch goes up one step at each milestone. *coo short*, *wood tick*. |
| [ ] | `nuke-warning` | Kill streak hits 24 (both players hear it) | none | Two tense notes on a toy horn. *toy horn*, *kazoo two note*. |
| [ ] | `nuke-ready` | A Tactical Nuke is earned | none | A crackly walkie-talkie click, then a proud coo. *radio click*, *walkie talkie static short*. |
| [ ] | `nuke-siren` | The nuke is called in | none | A wobbly two-tone siren on a kazoo or slide whistle, with coos mixed in. 2 to 3 s. A loop under the countdown, so it may break the 2 s stinger rule. *slide whistle*, *kazoo siren*. |
| [ ] | `nuke-tick` | Each second of the 5 second countdown | none | One deep wooden knock. *wood knock deep*. |
| [ ] | `nuke-boom` | The countdown ends | none | A big soft "whump", then a huge flutter of wings and crumbs pattering down. Cartoon, never a real explosion. 1.5 to 2 s. *cartoon boom soft*, *wings flock takeoff*. |

## 6. Menus and UI (P1)

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `click` | Any button | Sonniss vintage click | A soft wooden click. Fits the wooden signs. *ui click wood*. |
| [ ] | `hover` | Pointer over a button (desktop) | none | Almost silent. A tiny tick. |
| [ ] | `back` | Back or Close | none | A lower click. |
| [ ] | `toggle-on` / `toggle-off` | Switches in Settings | none | Two light switch clicks, up and down. |
| [ ] | `slider` | Moving a volume slider | none | A tiny tick at each step. |
| [ ] | `tab` | Switching tabs | none | A paper tab flick. |
| [ ] | `drawer-open` / `drawer-close` | Moves, Chat or Modifiers drawer | none | A wooden drawer slide. |
| [ ] | `popup-open` / `popup-close` | A dialog opens or closes | none | A soft paper swish. |
| [ ] | `error` | Something fails | none | A gentle low "bonk". |
| [ ] | `success` | Something saves or sends | none | A small bright tick. |
| [ ] | `notify` | A badge appears (friend request, message) | none | A short coo or a bell tink. |
| [ ] | `update-ready` | The "Update ready" pop-up | none | A soft chime. |
| [ ] | `transition` | Pigeons sweep between screens | none | A flock of wings, 0.6 s. *wings flutter flock*. |
| [ ] | `type` | Typing in chat or a name | none | Optional. Very soft keys. |

## 7. The Park menu (P2)

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `park-bench` | Tap the bench (Play) | `click` | A creaky bench, a pigeon coo. |
| [ ] | `park-belltower` | Tap the bell tower (Story) | `click` | A single distant bell. |
| [ ] | `park-clocktower` | Tap the clocktower (Online) | `click` | A clock chime. |
| [ ] | `park-chess` | Tap the chess table (Puzzles) | `click` | Pieces rattled. |
| [ ] | `park-coop` | Tap the coop (Friends) | `click` | Coos from inside. |
| [ ] | `park-notice` | Tap the notice board (Achievements) | `click` | A pinned paper rustle. |
| [ ] | `park-stall` | Tap the bread stall (Skins) | `click` | A paper bag. |
| [ ] | `park-stump` | Tap the stump (Scrapbook) | `click` | A book opened. |
| [ ] | `park-lost` | Tap the lost-and-found (Replays) | `click` | A box lid. |
| [ ] | `park-gerald-step` | Gerald walks | none | Tiny pigeon footsteps. |
| [ ] | `park-peck` | A pigeon pecks | none | A small peck tap. |
| [ ] | `amb-park-day` | Park ambience, day (loop) | none | Distant birds, faint city, a fountain. 30 to 60 s loop. |
| [ ] | `amb-park-dusk` | Park ambience, dusk (loop) | none | Quieter birds, evening crickets. |
| [ ] | `amb-park-night` | Park ambience, night (loop) | none | Crickets, a far-off car, an owl. |

## 8. Progression and rewards (P2)

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `achievement` | Achievement popup | Sonniss twinkle | A happy twinkle with a coo. |
| [ ] | `achievement-rare` | Rare achievement | Sonniss music box | A music-box flourish. |
| [ ] | `xp-tick` | Mastery XP bar fills | none | A soft rising tick. |
| [ ] | `mastery-up` | A card's Mastery level goes up | none | A small fanfare. |
| [ ] | `trinket-drop` | You get a Trinket | none | A pouch jingle. |
| [ ] | `mythic-unlock` | A Mythic unlocks | none | A grand shimmer plus a choir hit. Rare, so it can be big. |
| [ ] | `title-unlock` | A title unlocks | none | A stamp plus a ding. |
| [ ] | `collect` | An item joins the Scrapbook | none | A photo pasted in. |
| [ ] | `page-turn` | Scrapbook pages | Sonniss | A thick page turn. |
| [ ] | `equip` | You equip a skin, board or set | none | A satisfying snap. |
| [ ] | `avatar-change` | Avatar editor changes | none | A soft pop. |

## 9. Pigeons and voices (P1, the biggest gap)

The Sonniss bundle has no pigeons. Recording real pigeons in a park on a phone is free and often the best option. Record close, on a quiet day.

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `coo-1` to `coo-4` | Generic coos | synth | Short, calm rock pigeon coos. 4 variations. |
| [ ] | `coo-long` | A long coo for story lines | none | A full "roo-coo-coo". |
| [ ] | `coo-question` | A pigeon asks something | none | A rising coo. |
| [ ] | `coo-happy` | A pigeon is pleased | none | A bubbly, quick coo. |
| [ ] | `coo-angry` | A pigeon is annoyed | none | A puffed-up, low coo. |
| [ ] | `coo-confused` | Pigeons react to Viktor's nonsense coo | none | A short head-tilt "rr?". |
| [ ] | `viktor-coo` | Viktor coos back (Tower 5 Easter egg) | none | A human doing a bad pigeon impression. You could record this yourself. |
| [ ] | `wing-flap` | A pigeon flaps | none | 2 to 3 wing flaps. |
| [ ] | `flock-takeoff` | A flock takes off | none | Many wings at once. |
| [ ] | `land` | A pigeon lands | none | A soft flutter and a tap. |
| [ ] | `peck` | Pecking | none | A small beak tap on stone. |

**Talking characters.** Each speaker could have a short "voice blip" that plays with their lines, like Animal Crossing:

| Done | Name | Character | Look for |
|---|---|---|---|
| [ ] | `voice-viktor` | Viktor | A low wooden "mm". |
| [ ] | `voice-wren` | Wren | A bright, quick music-box note. |
| [ ] | `voice-margaret` | Margaret | A small proud coo. |
| [ ] | `voice-reginald` | Reginald Beak | A typewriter key. |
| [ ] | `voice-archivist` | Ignatius Ledger | A page flick or a stamp. |
| [ ] | `voice-groundskeeper` | Hazel Moss | A garden trowel scrape or leaves. |
| [ ] | `voice-diplomat` | The Diplomat | An old phone ring blip. |
| [ ] | `voice-magnus` | Magnus | A deep chess-clock thunk. |
| [ ] | `voice-flock` | Tower 5 voters | Several coos at once, then a murmur. |
| [ ] | `voice-gerald` | Gerald | A single dignified coo. |

## 10. Story mode (P2)

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `map-select` | Pick a floor on the story map | none | A crayon tap or a paper tap. |
| [ ] | `map-travel` | Move to the next floor | none | Footsteps on stairs. |
| [ ] | `shop-buy` | Buy at the Roost or shop | none | A bell on a shop door plus coins. |
| [ ] | `feathers` | Gain Feathers | none | A light feather "fwip". |
| [ ] | `madness-up` | Madness rises | none | A wobbly warble. |
| [ ] | `life-lost` | Lose a life | none | A heart "thump" going down. |
| [ ] | `run-start` | A run starts | none | A door opening, footsteps in. |
| [ ] | `run-won` | A tower is cleared | none | A bigger fanfare than `win`. |
| [ ] | `run-lost` | A run ends in defeat | none | A slow door close. |
| [ ] | `boss-intro` | A boss appears | none | A sting per boss, below. |
| [ ] | `phase-bell` | A boss phase changes | none | A single small bell. (The animator added a bell picture for this.) |
| [ ] | `boss-defeat` | A boss is beaten | none | A big impact plus a cheer. |
| [ ] | `credits` | Tower 5 credits | none | Music covers this, but a page-roll sound can start it. |

**Per tower**

| Done | Name | Tower | Plays when | Look for |
|---|---|---|---|---|
| [ ] | `t1-pretend-drop` | Tower 1, Wren | Pretend Rule card drops in | A paper card slap. |
| [ ] | `t1-pretend-stamp` | Tower 1, Wren | The rule starts | A rubber stamp. |
| [ ] | `t1-amb` | Tower 1 | Ambience loop | A bell tower: wind, a far bell, pigeons in the rafters. |
| [ ] | `t2-written` | Tower 2, Archivist | "It Is Written" | A typewriter burst plus a stamp. |
| [ ] | `t2-amb` | Tower 2 | Ambience loop | Clock ticks layered, a page turn now and then. |
| [ ] | `t3-season` | Tower 3, Groundskeeper | The season changes | Wind and leaves, then birdsong. |
| [ ] | `t3-amb` | Tower 3 | Ambience loop | A garden: bees, a hose, birds. |
| [ ] | `t4-treaty` | Tower 4, Diplomat | A treaty or phone call | An old phone ring, a pen scratch. |
| [ ] | `t4-amb` | Tower 4 | Ambience loop | Soft fog, a far foghorn. |
| [ ] | `t5-motion` | Tower 5, the Flock | A Motion is seconded | A gavel tap plus a coo. |
| [ ] | `t5-vote` | Tower 5 | The vote tally | A crowd murmur of coos, then a hush. |
| [ ] | `t5-margaret-vote` | Tower 5 | Margaret's deciding vote | A single loud coo plus a gavel bang. |
| [ ] | `t5-rain` | Tower 5 | Nimbus Pluvial's indoor rain | Light rain on a roof, indoors. |
| [ ] | `t5-amb` | Tower 5 | Ambience loop | A cathedral of pigeons: echoey coos, wings. |

## 11. Online and friends (P2)

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `opponent-found` | Matchmaking finds a game | none | A cheerful two-note chime. |
| [ ] | `opponent-joined` | A friend joins | none | A door bell. |
| [ ] | `opponent-left` | The opponent leaves or disconnects | none | A door close. |
| [ ] | `reconnect` | Connection comes back | none | A soft "blip". |
| [ ] | `chat-in` | A chat message arrives | none | A short coo or a paper slip. |
| [ ] | `chat-out` | You send a message | none | A quieter tick. |
| [ ] | `friend-request` | A friend request arrives | none | A letter arriving. |
| [ ] | `challenge` | A friend challenges you | none | A glove slap or a bell. |
| [ ] | `draw-offer` | A draw is offered | none | A polite cough. |
| [ ] | `rematch` | A rematch is offered | none | A board shuffle. |

## 12. 2v1 mode (P3)

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `2v1-handoff` | The turn passes between teammates | none | A baton tap. |
| [ ] | `2v1-eliminated` | A teammate is knocked out | none | A sad flap away. |
| [ ] | `2v1-revive` | A teammate comes back | none | A rising "ta-da". |

## 13. Replays, puzzles and tutorial (P3)

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `replay-scrub` | Step through a replay | `move` | A soft tick per step. |
| [ ] | `puzzle-right` | A puzzle move is right | none | A bright ding. |
| [ ] | `puzzle-wrong` | A puzzle move is wrong | none | A gentle bonk. |
| [ ] | `puzzle-solved` | A puzzle is solved | none | A small fanfare. |
| [ ] | `tutorial-step` | The tutorial moves on | none | A page flick. |

## 14. Skins and sets (P3)

| Done | Name | Plays when | Now | Look for |
|---|---|---|---|---|
| [ ] | `ascii-type` | The Typed Trail move effect | none | Old keyboard clicks. |
| [ ] | `ascii-capture` | A capture with the ASCII Set | none | A glitchy blip and a scatter. |
| [ ] | `terminal-hum` | The Terminal board (quiet loop) | none | A CRT hum, very low. |
| [ ] | `gerald-crown` | Gerald's Crown is placed | none | A tiny royal fanfare. |

---

## Already done elsewhere

- **Music** is a separate list: `docs/audio/music-list.md` (Suno prompts).
- **Sonniss picks** and the gap notes: `docs/audio/sonniss-picks.md`.
- **Volume:** Settings has the sound controls. If new groups are added (UI, board, voices, ambience), the team can split the sliders.
