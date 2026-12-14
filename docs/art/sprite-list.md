# Sprite list: the Overhaul

Every sprite and animation the Overhaul needs, with sizes, frame counts and prompts. Rules for the look are in [art-direction.md section 15](../art-direction.md#15-overhaul-the-park-25d). Character names and bios are in [characters.md](../characters.md).

**Status key:** done · partly done (needs more directions or states) · to make

## How to generate with PixelLab

- **Account:** a PixelLab account at pixellab.ai. The existing sprites were made on a **trial account**. For a full run you need a paid plan (generations and animation are metered), and you must confirm the licence allows commercial use before release.
- **Web app or API.** Everything below can be pasted into the PixelLab web app. To script it, use the PixelLab API with an API key from your account page (the key goes in an `Authorization: Bearer` header). Keep the key out of the repo.
- **Characters:** "Create character" (v3), **64×64, 8 directions, low top-down view**, as for the existing set. Paste the prompt as is.
- **Animations:** "Animate character" on the finished character. Paste the action line. Generate the south-facing direction first, then the others. Pieces only need **south** and **north** (white faces up the board, black faces down) plus **east** and **west** for moves.
- **Props and scenery:** "Create image" (or "Create map object" for props), transparent background, the size in the table, **side view with a slight high angle** so they sit in the 2.5D park.
- **Style suffix.** Add this to every prop and scenery prompt so they match the characters:
  `pixel art, chunky shapes, dark outline, soft shading, light from the top left, limited palette, no text`
- **Export:** PNG with transparency. Piece sheets follow art direction 5.4 exactly: `{type}-{color}-{dir}.png` plus a `.json` of frame rects, one row per state. Park art: one PNG per object, `{id}-{state}.png`, frames left to right.
- **Where files go:** characters in `game/src/assets/characters/<id>/`, park art in `game/src/assets/park/`, piece sheets in `game/src/assets/pieces/sprites/`.

## 1. Park scene layers

Wide strips that scroll a little for parallax. Desktop shows the full width; phones crop the middle. Make each layer at **1x pixel scale** (the game scales it up 2x to 4x with crisp pixels). One version per time of day where marked; otherwise one version, tinted in code.

| Layer | Id | Size (px) | Versions | Status | Prompt |
|---|---|---|---|---|---|
| 0 Sky | `sky` | drawn in code | gradient per time of day | done (code) | none, CSS gradient |
| 0 Clouds | `clouds` | 400×80 | 1 (tinted) | done | `a horizontal strip of soft puffy pixel clouds with gaps of clear sky between them, transparent background` |
| 0 Sun / moon | `sun`, `moon` | 32×32 each | 1 each | to make | `a round pale warm sun disc with a soft glow` / `a pale crescent moon with a faint glow` |
| 1 Skyline | `skyline` | 400×100 | 1 (tinted per time in code) | done | `a distant old European city skyline of slate roofs and chimneys in muted blue grey, a tall stone bell tower with an open belfry rising on the left third, silhouette style with few details, transparent sky` (night: `same skyline at night, a few warm lit windows, darker blue`) |
| 2 Back | `park-back` | 400×86 | 1 (tinted; clocktower is its own object) | done (redone, see 6) | `the back edge of a small city park: a low red brick wall with iron railings, three round leafy trees, a tall thin stone clocktower with a large round white clock face standing behind the wall, transparent background` |
| 4 Ground | `park-ground` | 400×200 | 1 (tinted; fountain is its own prop) | done (redone, see 6) | `a city park ground seen from a slight high angle: a curving pale gravel path, short green grass on both sides, a round stone fountain with a thin water jet in the middle, a few breadcrumbs on the path` |
| 5 Front frame | `park-front` | 400×36 | 1 | done (see 6) | `the near foreground of a park: dark green bushes and a few flowers along the bottom edge, transparent top half` |

Ambient extras:

| Item | Id | Size | Frames | Status | Prompt or action |
|---|---|---|---|---|---|
| Fountain water | `fountain-water` | 32×32 | 4, loop, 8 fps | to make | `a thin water jet with splashing droplets falling into a stone basin` |
| Lamp glow (night) | `lamp-glow` | 32×32 | 1 | to make | `a soft warm yellow round light glow, transparent background` |
| Clocktower flag | `flag` | 16×16 | 4, loop, 6 fps | to make | `a small blue and white pennant flag waving` |
| Falling feather | `feather` | 8×8 | 4, loop | to make | `a tiny grey pigeon feather turning as it falls` |

## 2. Menu objects

Each object needs three states. **Idle** loops gently, **hover** is a lit or lifted pose (desktop only), **tap** is a short one-shot. Hover can reuse idle frame 1 with a brighter tint if time is short. Labels are drawn in code, never in the art.

| Object | Opens | Id | Size | Idle | Hover | Tap | Status |
|---|---|---|---|---|---|---|---|
| Park bench (Viktor sitting) | Play | `bench` | 96×64 | 4 f, Viktor breathes, a pigeon pecks by his shoe | 1 f, Viktor looks up (done) | 4 f, Viktor stands and nods | idle done |
| Clocktower | Ranked | `clocktower` | 64×160 | 2 f, clock hand ticks | 1 f, clock face lights up (done) | 4 f, bell swings | idle done |
| Bell tower | Story | `belltower` | 48×128 | 2 f, light flickers in the belfry | 1 f, belfry glows (done) | 4 f, bell rings, pigeons fly off | idle done (bell swings) |
| Pigeon coop | Friends, 2v1 | `coop` | 80×80 | 4 f, heads pop in and out of holes | 1 f, door opens a crack (done) | 4 f, two pigeons come out | idle done |
| Notice board | Achievements | `notice-board` | 64×80 | 2 f, a paper corner flutters | 1 f, pinned medals shine | 3 f, a new note pinned | idle done |
| Bread stall | Skins | `bread-stall` | 96×96 | 4 f, awning flaps, steam from loaves | 1 f, the Seller leans out (done) | 4 f, a loaf is held up | idle done |
| Lost-and-found box | Replays | `lost-found` | 48×48 | 2 f, a tag sways | 1 f, lid lifts slightly | 3 f, lid opens, a scroll peeks out | idle done |
| Chess table under a lamp | Puzzles | `chess-table` | 96×96 | 2 f, lamp light flickers | 1 f, lamp brightens (done) | 3 f, a piece hops one square | idle done |

Prompts (add the style suffix):

- **bench:** `a green painted wooden park bench with iron armrests, a middle-aged man in a dark formal jacket and white shirt with an old tournament badge sits on it with a composed face, one pigeon pecking on the ground by his shoe, side view with a slight high angle, transparent background`
- **clocktower:** `a tall thin stone clocktower with a large round white clock face, a pointed slate roof and a small blue and white flag on top, side view with a slight high angle, transparent background`
- **belltower:** `a tall stone bell tower with an open arched belfry holding a bronze bell, a few pigeons on the ledge, side view, transparent background`
- **coop:** `a wooden pigeon coop on a short post, three round entry holes, a little ramp, a pigeon head peeking out of one hole, painted pale blue with white trim, side view with a slight high angle, transparent background`
- **notice-board:** `a small wooden park notice board on two legs with a little roof, pinned paper notes, a ribbon medal and a gold star sticker, side view with a slight high angle, transparent background`
- **bread-stall:** `a small market bread stall with a blue and white striped awning, baskets of round loaves and baguettes on the counter, a chalk price board with no words, side view with a slight high angle, transparent background`
- **lost-found:** `a battered cardboard box with a luggage tag tied to it, a scarf, a glove and a rolled scroll poking out of the top, side view with a slight high angle, transparent background`
- **chess-table:** `a round stone park table with a chess board painted on top and a few chess pieces on it, two stone stools, an old iron street lamp beside it casting a warm glow, side view with a slight high angle, transparent background`

## 3. Piece pigeons

One sheet per piece and colour, following [art direction 5.4](../art-direction.md#54-sprite-sheet-spec-animated-pieces). Make the character at **64×64** in PixelLab, then place each frame in a **128×128** cell at 2x nearest-neighbour scale. 12 fps unless noted.

Animations for every piece (paste as the action line in "Animate character"):

| State | Row | Frames | Loop | Action prompt |
|---|---|---|---|---|
| idle | 0 | 4 | yes, 6 fps | `standing still, gentle breathing bob, blinks once` |
| selected | 1 | 2 | yes | `straightens up proudly, chest puffed` |
| hop (move) | 2 | 6 | no | `a small hop forward with wings half open, lands on both feet` |
| capture | 3 | 6 | no | `flaps wings once and lunges forward with a peck` |
| hit | 4 | 4 | no | `startled, feathers puff out, wobbles` (the game adds the dust puff) |
| blocked | 5 | 4 | yes, 8 fps | `tries to step, stuck in place, annoyed shuffle` (made with 4, the v3 minimum) |
| check | 6 | 4 | yes | `feathers puffed up in alarm, looks left and right nervously` (kings only; other pieces have no row 6) |

Directions: south and north have every row; east and west only need idle, hop and capture. West is PixelLab's free Mirror of east. The web board packs one sheet per piece and side, in its board facing, with four extra rows: 7 move east, 8 move west, 9 capture east, 10 capture west. The east and west idle frames stay in the raw folders for the Godot port, which can pack separate `-e` and `-w` sheets.

| Piece | White id | Black id | Character | Animations |
|---|---|---|---|---|
| King | `king-white` | `king-black` | done, done | S and N done (with check and blocked); E, W done |
| Queen | `queen-white` | `queen-black` | done, done | S and N done (with blocked); E, W done |
| Bishop | `bishop-white` | `bishop-black` | done, done (re-rolled) | S and N done (with blocked); E, W done |
| Knight | `knight-white` | `knight-black` | done, done | S and N done (with blocked); E, W done |
| Rook | `rook-white` | `rook-black` | done (re-rolled), done (re-rolled) | S and N done (with blocked); E, W done |
| Pawn | `pawn-white` | `pawn-black` | done, done | S and N done (with blocked); E, W done |
| Chancellor (E004) | `chancellor-white` | `chancellor-black` | done, done | S and N done (with blocked); E, W done |
| Royal Guard (E003) | `royal-guard-white` | `royal-guard-black` | done, done | S and N done (with blocked); E, W done (black capture E re-rolled) |
| Pigeon (E001) | `pigeon` | same | done (8 dirs) | S and N both done for both sides; E, W done |

Status above is for the **Pigeon Set** (made 4 Dec 2026, see "Pigeon Set" at the end). "S and N" means White's south sheet and Black's north sheet, the two the web board uses.

For Chancellor and Royal Guard, make the white version from the prompt. For the black version, replace the colour words (`stout grey`, `sturdy silver grey`) with `dark charcoal` and `pink feet` with `dark red feet`, as the character sheet's Sides rule says.

Character prompts (from [characters.md](../characters.md)):

### King Coo-ward the Confessor: `king-white`

```
a plump pale cream and silver pigeon wearing a tall gold crown topped with a small cross, a heavy ermine cape dragging behind him, nervous wide eyes, slightly hunched posture as if about to hide, iridescent green neck, pink feet, full body
```

### Queen Featherine the Great: `queen-white`

```
a tall elegant white pigeon with silver-tipped wings, wearing a tall ornate gold crown with many points and pearls, a high lace collar, sharp confident eyes, upright commanding posture, iridescent purple neck, pink feet, full body
```

### Bishop Pecksniff: `bishop-white`

```
a thin pale grey pigeon wearing a tall white and gold bishop's mitre leaning slightly to one side, long white robes with a gold stole, small round spectacles, a disapproving squint, pink feet, full body
```

### Sir Lance-a-Coo: `knight-white`

```
a sturdy light grey pigeon wearing a silver knight's helmet shaped like a horse head with the visor up, a small white tabard with a gold cross, a tiny lance held under one wing, heroic puffed chest, pink feet, full body
```

### Lady Roostwell of the Keep: `rook-white`

```
a broad square-shouldered cream and fawn pigeon wearing a stone castle tower as a hat with crenellations on top, a small heraldic shield on her chest, calm stern expression, solid planted stance, pink feet, full body
```

### Private Pecks and the Squab Squad: `pawn-white`

```
a small round young pale grey pigeon wearing a little white paper soldier hat, a tiny wooden shield, determined eyes, stubby wings at its sides, standing at attention, pink feet, full body
```

### Emperor Coo-lius Caesar: `king-black`

```
a large dark charcoal pigeon wearing a gold laurel wreath around a small dark crown with a cross, a deep purple toga draped over one shoulder, narrowed suspicious eyes, proud raised chin, iridescent purple neck, dark red feet, full body
```

### Queen Coo-leopatra: `queen-black`

```
a sleek slate black pigeon with glossy plum-tinted feathers, wearing a tall golden crown with a cobra crest, heavy dark eyeliner, a broad gold and turquoise collar necklace, elegant posture with one wing raised, dark red feet, full body
```

### Friar Tuck-in: `bishop-black`

```
a round chubby dark grey pigeon in a brown hooded monk's robe tied with a rope belt, a black bishop's mitre perched on the hood, a half-eaten bread roll held under one wing, crumbs on his chest, cheerful eyes, dark red feet, full body
```

### Sir Pidgeval the Unhorsed: `knight-black`

```
a lean dark slate pigeon wearing a black iron knight's helmet shaped like a horse head with a tall deep red plume, a tattered black cape, a small dark shield, glowing pale eyes behind the visor, tense ready stance, dark red feet, full body
```

### Count Rookula: `rook-black`

```
a tall pale grey and black pigeon with a widow's peak of dark feathers, wearing a high-collared black cape with a deep red lining, a small dark stone castle tower worn as a hat, pale stern face, two tiny pointed beak tips, folded wings, dark red feet, full body
```

### Corporal Crumb and the Grey Area: `pawn-black`

```
a small round young dark charcoal pigeon wearing a little black iron helmet with a short spike, a tiny dark shield, serious narrow eyes, upright soldier stance, dark red feet, full body
```

### Chancellor Featherstonehaugh: `chancellor-white / -black`

```
a stout grey pigeon wearing a stone tower hat with a small horse head carving rising from the top, a long black chancellor's robe with gold trim, a quill tucked behind one wing, half-moon spectacles, a rolled scroll, pink feet, full body
```

### Sergeant Coo-rage: `royal-guard-white / -black`

```
a sturdy silver grey pigeon wearing a tall bearskin guard hat and a red tunic with silver buttons, a small round silver shield with a crown emblem, stern unblinking eyes, rigid at attention, pink feet, full body
```

## 4. Key characters

64×64, 8 directions, low top-down view, unless noted. Park cameos need idle, walk and peck; menu-object characters need the states listed in section 2.

| Character | Id | Base sprite | Park animations | Status |
|---|---|---|---|---|
| Gerald | `gerald` | done 8 dirs | walk 4 f, peck 4 f, look round 1 f: done (`park/gerald-walk.webp`, built from `west.png`); land 4 f (from above) to make | partly done |
| Pigeon (Medium bot) | `pigeon` | done 8 dirs | peck and look round 8 f: done (`park/pigeon-peck.webp`, built from `south-east.png`); strut walk 6 f to make | partly done |
| Margaret | `margaret` | done 8 dirs | idle 4 f, peck 4 f, "steals bread" walk 6 f | partly done |
| Magnus | `magnus` | done 8 dirs | idle 4 f | partly done |
| Chick | `chick` | done 8 dirs | idle 4 f, hop 4 f | partly done |
| Egg | `egg` | done 8 dirs (hand-drawn) | wobble 4 f (hand-drawn) | partly done |
| Reginald Beak | `reginald` | done 8 dirs | idle 4 f, disapproving head shake 4 f | partly done |
| Viktor | `viktor` | partly done south only (hand-drawn avatar) | seated idle, stand, nod (part of `bench`) | to make full body |
| Wren | `wren` | partly done south only (hand-drawn avatar) | idle 4 f, looks through binoculars 4 f | to make full body |
| The Seller | `seller` | partly done south only (hand-drawn avatar) | lean out, hold up loaf (part of `bread-stall`) | to make |
| Wandering park pigeons (3 colours) | `park-pigeon-a/b/c` | to make | idle 4 f, walk 6 f, peck 4 f, fly off 6 f | to make |

Animation action prompts: idle `standing still, gentle breathing bob, blinks once` · walk `walking forward with a bobbing head` · peck `pecks at the ground twice` · fly off `takes off and flies up and away` · land `flutters down from above and lands`.

New character prompts:

- **viktor (full body):** `a middle-aged man in his fifties in a dark formal three-piece suit, white shirt and dark red tie, an old tournament badge and a small gold pawn pin on the lapel, neat grey hair and a grey moustache, a composed unsurprised face, upright posture, full body`
- **wren (full body):** `an 8 year old girl in an oversized bright mid blue blazer covered in colourful bird badges, binoculars around her neck, a crayon tucked behind one ear, big delighted smile, full body`
- **park-pigeon-a:** `a plain grey city rock pigeon with an iridescent green and purple neck, red feet, full body`
- **park-pigeon-b:** `a plain brown and white patchy city pigeon, pink feet, full body`
- **park-pigeon-c:** `a plain dark slate city pigeon with a white wing bar, red feet, full body`

Hand-drawn avatars (Viktor, Wren, Seller and the rest of the Tower 1 cast) stay as they are for dialogue. The full-body park versions above are new sprites; they must keep the same colours as the avatars in `game/scripts/draw-story-avatars.py`.

## 5. Order of work

1. Park layers (section 1) and the eight menu objects in idle only. That makes the menu preview look finished.
2. Wandering park pigeons and Gerald's park animations.
3. Piece pigeons: pawns, then kings (check row), then the rest.
4. Hover and tap states for menu objects.
5. Story map scenes (later, same method).

## 6. Made so far (prompts as used)

First run, 2026-12-02, on the PixelLab API (`api.pixellab.ai`, v2). **Licence:** made on a **trial account**, like the characters. Confirm PixelLab's licence terms allow commercial use before a release.

Files are in `game/src/assets/park/` as lossless WebP. Object files are horizontal sheets of idle frames (`{id}-idle.webp`), played forward then back by `ParkArt.tsx`.

**Still images:** `POST /v2/create-image-pixflux`, `outline: single color black outline`, `shading: basic shading`, `detail: medium detail`, `no_background: true` (except the ground). Every prompt ends with the style suffix above. The width limit is 400px, so strips are 400 wide, not 480.

| File | Size | View | Prompt |
|---|---|---|---|
| `skyline.webp` | 400×100 | side | `a distant old European city skyline of slate roofs and chimneys in muted blue grey, a tall stone bell tower with an open belfry rising on the left third, silhouette style with few details, transparent sky` (seed 1234) |
| `park-back.webp` | 400×100 | side | `the back edge of a small city park: a low red brick wall with dark iron railings along the whole width, five round leafy green trees of different sizes behind the wall, transparent background` |
| `park-ground.webp` | 400×200 | high top-down | `a city park ground seen from a slight high angle: a wide curving pale gravel path winding from the bottom middle up to the top middle, short green grass on both sides with a few small flowers, a round stone fountain with a thin water jet in the middle of the path near the top, a few breadcrumbs on the path`. Two corner trees were inpainted to grass (`POST /v2/inpaint`, 128×128 crops, `short green grass lawn with a few small grass tufts and a pale gravel path, top-down, no trees, no shadows`), then touched up by hand. The fountain was painted out by hand because it was much bigger than the objects. |
| `clouds.webp` | 400×80 | side | `a horizontal strip of three soft puffy white pixel clouds with wide gaps of clear sky between them, transparent background` |
| `bench` | 96×64 | low top-down | `a green painted wooden park bench with iron armrests, a middle-aged man in a dark formal suit and white shirt with a red tie and grey hair sits on it with a composed face, one grey pigeon pecking on the ground by his shoe, side view with a slight high angle, transparent background` |
| `clocktower` | 64×160 | side | `a tall thin stone clocktower with a large round white clock face, a pointed blue slate roof and a small blue and white flag on top, side view with a slight high angle, transparent background` |
| `belltower` | 48×128 | side | `a tall stone bell tower with an open arched belfry holding a bronze bell, a pointed slate roof, a few pigeons on the ledge, side view, transparent background` |
| `coop` | 80×80 | low top-down | `a wooden pigeon coop on a short post, three round entry holes, a little ramp, a pigeon head peeking out of one hole, painted pale blue with white trim, side view with a slight high angle, transparent background` |
| `notice-board` | 64×80 | low top-down | `a small wooden park notice board on two legs with a little roof, pinned white paper notes, a ribbon medal and a gold star sticker, side view with a slight high angle, transparent background` |
| `bread-stall` | 96×96 | low top-down | `a small market bread stall with a blue and white striped awning, baskets of round loaves and baguettes on the wooden counter, side view with a slight high angle, transparent background` |
| `lost-found` | 48×48 | low top-down | `a battered cardboard box with a white luggage tag tied to it, a red scarf, a glove and a rolled scroll poking out of the top, side view with a slight high angle, transparent background` |
| `chess-table` | 96×96 | low top-down | `a round stone park table with a black and white chess board painted on top and a few chess pieces on it, two stone stools, an old black iron street lamp beside it with a warm glowing lantern, side view with a slight high angle, transparent background` |

**Idle frames:** each still was imported (`POST /v2/objects/import`, free) and animated with `POST /v2/objects/{id}/animations`, `mode: v3`, `frame_count: 4` (5 frames with the start frame). Frames that drifted were dropped.

| Object | Action prompt | Frames kept |
|---|---|---|
| `bench` | `the seated man breathes gently and the pigeon by his shoe pecks the ground once; the bench stays still` | 0 to 4 |
| `clocktower` | `the small flag on top waves in the wind and the clock hand ticks forward; the tower stays still` | 0 to 4 |
| `belltower` | `the bronze bell inside the open belfry swings gently left and right, nothing else moves, no people, no effects` (second try) | 0 to 4 |
| `coop` | `a pigeon head pops out of a round hole, looks around, and ducks back in; the coop itself stays still` | 0 to 4 |
| `notice-board` | `the corner of the top left white paper note lifts slightly and falls back, nothing else moves, no particles, no effects` (second try) | 0 to 2 |
| `bread-stall` | `the striped awning flaps gently in the wind and a little steam rises from the loaves; the stall stays still` | 1 to 4 |
| `lost-found` | `the luggage tag sways gently on its string; the box stays still` | 0 to 4 |
| `chess-table` | `the lantern light of the street lamp flickers softly; the table and lamp stay still` | 0, 1, 4 |

**Hover poses (desktop):** same endpoint and settings as the idle frames, `display_name: hover`. One frame of each result is kept as `{id}-hover.webp` and shown while the object or its label is hovered. Notice board and lost-and-found barely changed, so they keep the CSS lift and brighten only.

| Object | Action prompt | Frame kept |
|---|---|---|
| `bench` | `the seated man slowly lifts his head and looks up towards the viewer, nothing else moves` | 4 |
| `clocktower` | `the round clock faces light up with a warm glow from inside, nothing else moves` | 3 |
| `belltower` | `the open belfry fills with a warm golden glow around the bell, nothing else moves` | 3 |
| `coop` | `the little front door of the coop opens a crack, nothing else moves` | 2 |
| `bread-stall` | `a baker leans out from behind the counter of the stall and smiles, nothing else moves` | 2 |
| `chess-table` | `the street lamp lantern brightens with a strong warm glow, nothing else moves` | 1 |
| `notice-board` (not used) | `the pinned ribbon medal and gold star shine with a small sparkle, nothing else moves` | none |
| `lost-found` (not used) | `the lid of the cardboard box lifts slightly, nothing else moves` | none |

Tap one-shots are not made: a tap opens the screen at once (15.5), so the art would not be seen. The CSS squash stays.

Cost of this run: 35 generations, 27 for the layers and idle frames and 8 for hover poses (the trial's free ones first, then about $0.01 each from credit, about $0.10 in all).

### Second run: a city park, sprites as buttons (2026-12-03)

Owner feedback: the park read like a beach, and the white label circles had to go. The ground, back strip and new props were made again with the same endpoint and settings as above (`view` as listed). Each prompt ends with the style suffix.

| File | Size | View | Prompt |
|---|---|---|---|
| `park-ground.webp` | 400×200 | high top-down | `a green city park seen from a slight high angle: rich green mown grass lawns covering most of the ground, grey stone paved footpaths with neat edges crossing the lawn in a wide Y shape from the bottom middle, low trimmed dark green box hedges along the paths, round flower beds with red and yellow tulips, no trees, no buildings, no sand` (no background). Two big corner trees were painted out by hand with copies of the lawn and hedge, because they were bigger than the objects. |
| `park-back.webp` | 400×86 | side | `the far edge of a city park: black iron railings along the whole width in front, a row of round leafy green trees of different sizes behind the railings, and behind the trees a row of tall old city apartment buildings in cream, pale blue and brick red with many small windows and slate roofs, transparent background` (seed 7; cropped to drop the ledge under the railings) |
| `park-front.webp` | 400×36 | side | `the near foreground edge of a city park: a long low trimmed dark green box hedge along the bottom with small red and yellow flowers in front of it, transparent top half, transparent background` (desktop near edge and the phone dock) |
| `fountain.webp` | 88×56 | low top-down | `a round grey stone park fountain with a wide shallow basin of blue water and a small tiered centre with a water jet splashing, side view with a slight high angle, transparent background` |
| `lamp-post.webp` | 14×94 | side | `a single tall black iron Victorian park street lamp post with one glass lantern on top, thin pole, side view, transparent background` (glows at night in CSS) |
| `tree.webp` | 88×121 | side | `a single big round leafy green park tree with a brown trunk, full rich foliage, side view with a slight high angle, transparent background` |

Tried and not used: three more ground seeds (11, 22, 33; too flat or mostly path) and a back strip with bigger trees but few buildings.

Labels are drawn in code as painted wooden signs (art direction 15.2), not in the art.

Cost of this run: 11 generations, about $0.07 (balance $19.90 before, $19.83 after).

## Park additions (3 Dec 2026)

- **Scrapbook stump** (`park/scrapbook-stump.webp`, 64×64, PixelLab pixflux): an old cut oak stump with an open scrapbook on top, moss and mushrooms. Opens the Scrapbook.
- **Ambient pigeon frames** are built from each bird's own direction sprite (head and feet shifted a pixel or a few), so they stay on model. PixelLab's animate-with-text drifted off model for these birds, so it was not used.
- **Park verge** (`park/park-verge.webp`): the top of `park-front.webp`, a row of bushes that softens the join between the railings and the lawn.

## Tower 2 cast avatars (3 Dec 2026)

Front-facing 64×64 avatars for the Clocktower, registered in `game/src/characters.ts`.

**Hand-drawn** in `game/scripts/draw-tower2-avatars.py` (same helpers and look as the Tower 1 cast): Ignatius Ledger with Folio on his shoulder (`ignatius`, ids `archivist` and `ignatius-ledger`), Penny Farthing (`penny`), Mr. Tick and Mr. Tock (`tick-and-tock`), Agatha Overdue (`agatha`), Barnaby Snooze (`barnaby`), Dr. Wendell Hindsight (`hindsight`), Madame Horologe (`horologe`), "Blitz" Bertrand (`bertrand`). Reginald Beak reuses `reginald`.

**PixelLab** (`POST /v2/create-image-pixflux`, 64×64, `view: low top-down`, `direction: south`, single colour black outline, basic shading, medium detail, no background, seed 7):

| File | Prompt |
|---|---|
| `characters/carrier/south.png` | `a plump grey city rock pigeon postman standing facing the viewer, wearing a navy blue postman's peaked cap with a small brass badge, a big brown leather mail bag on a strap across its chest, old yellow envelopes sticking out of the bag, iridescent green and purple neck, red feet, full body, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| `characters/clock-shop/south.png` | `a small pale grey pigeon watchmaker standing facing the viewer, a big round brass jeweller's loupe lens over its right eye, a dark green waistcoat with a gold pocket watch chain, holding a tiny screwdriver, pink feet, full body, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |

Tried and not used: the same two birds with `create-image-bitforge` and Reginald's sprite as the style image (strength 40). Both copied his tweed jacket and lost their props.

Cost: 4 generations, about $0.03.

## Pigeon avatar parts (3 Dec 2026)

Real art for every avatar part, replacing the placeholder vectors. Same part ids. All layers are 64×64 on one grid, in `game/src/assets/avatar/`, drawn by `game/scripts/draw-avatar-parts.py`.

- **Base bust** (`game/scripts/avatar-base.png`, PixelLab `create-image-pixflux`, 64×64, `view: side`, `direction: east`, seed 23, same outline and shading settings as the cast): `a portrait bust of a plump grey city rock pigeon, head and upper chest only, three-quarter view facing right, round head, iridescent green and purple neck feathers, bright orange eye, small dark grey beak with a white cere, pale grey breast, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text, transparent background`. Seed 11 was tried and not used (smaller, less detail).
- **Feathers:** Rock Dove is the base. Slate, Pied and Golden are colour swaps of it, so the shape never changes.
- **Hats, eyes, neck and held items** are drawn by hand in the script, on the same grid: Beanie, Winter Beanie, Graduation Cap, Odd Socks, The Crumb Crown, Suspicious Eyes, Viktor's Monocle, Gold Chain, Park Whistle, Tin Whistle, Baguette, Golden Baguette, Bottle Cap.

Cost: 2 generations, about $0.01.


## Tower 5 cast avatars (3 Dec 2026)

The Sanctum cast and staff from `docs/characters.md`, 64×64, front facing, in `game/src/assets/characters/<id>/south.png`, registered in `game/src/characters.ts`. PixelLab `create-image-pixflux`, `view: low top-down`, `direction: south`, single colour black outline, basic shading, medium detail, no background, seed 7 (Doug: seed 31). Each prompt is the character's art descriptor plus `facing the viewer` and the style suffix.

| Character | Prompt |
|---|---|
| Brother Pip, the Novice | `a small young light grey pigeon almost lost inside an enormous brown monk's robe with the hood fallen over one eye, the sleeves trailing on the floor, a tiny wooden prayer bead string, bowing slightly, worried round eyes, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| Sister Crumb | `a plump soft grey pigeon wearing a black and white nun's habit and wimple, a small wooden cross on a cord, one wing raised in blessing over a breadcrumb, calm half-closed eyes, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| Ambrose Quill, Notary Public | `a neat slate grey pigeon wearing a black frock coat and a white legal collar, small round spectacles, a large brass rubber stamp held under one wing and a ledger tucked under the other, a quill behind his head feathers, upright formal stance, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| Doug | `three grey pigeons stacked on top of each other hiding inside one long beige belted trench coat, the top pigeon's grey head and orange beak clearly sticking out of the coat collar under a brown fedora hat, a second pigeon head peeking out between the coat buttons, two small pink pigeon feet under the hem, lumpy coat, facing the viewer, full body, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| Ruy Lopeck | `a lean pale grey pigeon in a brown tweed jacket with elbow patches and a knitted tie, wire spectacles, a small open chess book held in one wing with notation on the pages, an intent studious look, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| Geraldine | `a large round grey pigeon with Gerald's flat unimpressed expression, wearing a lilac cardigan, a string of small pearls and a little flowered hat, a handbag over one wing, iridescent green neck, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| Nimbus Pluvial, the Weatherpigeon | `a glossy blue grey pigeon in a sharp navy suit and a red tie, perfectly groomed head feathers, holding a small pointer stick toward an unseen weather map, a broadcast smile, a tiny clip-on microphone, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| The Feral Choir | `six small grey pigeons standing in two neat rows, each wearing a white choir robe with a red collar ruff, beaks open in the same note, one holding a sheet of music, all leaning the same way, pink feet, full body group, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| Dr. Hildegard Plume, Psychoanalyst | `a dignified silver grey pigeon wearing a long grey wool cardigan and a pearl brooch, small round glasses on a chain, a notepad and pencil in one wing, seated beside a tiny red velvet chaise longue, a calm attentive look, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| Sid | `a scruffy dark grey pigeon wearing a large cone-shaped paper beak painted bright yellow with a red dot, held on with string, wings spread wide, mouth open in a shout, a single chip clutched in one foot, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| The Pigeon Who Was There | `a thin scruffy mid grey pigeon with ruffled feathers and one wing feather bent at an odd angle, a folded paper score sheet held in its beak, steady unblinking eyes, slightly hunched, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| Mrs. Dumpling | `a very round warm grey pigeon in a floral pinafore and a white baker's cap, flour on her wings, a basket of bread rolls, kind eyes, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| Deputy Registrar Wimbleton Coo | `a narrow grey pigeon in a beige cardigan and a lanyard, half-moon glasses, sitting behind a tiny wooden desk with a rubber stamp and a stack of forms, a bored patient look, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| Verger Pidgely | `a thin dark grey pigeon in a long black verger's gown, holding a slim silver staff and a folded programme, head slightly bowed, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| The Archdeacon of Crumbs | `a very old pale grey pigeon with thinning feathers, a purple archdeacon's stole, reading glasses on the end of his beak, a card index drawer under one wing, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| The ticket inspector | `a stout grey pigeon in a navy peaked cap and a waistcoat, a ticket punch on a chain, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |

Re-rolled once: Doug. The first try (his descriptor as written) drew an empty trench coat with no pigeons showing; the prompt above puts the heads first.

Cost: 17 generations, about $0.11.

## Tower 3 cast avatars (3 Dec 2026)

Front-facing 64×64 avatars for the Old Palm House, registered in `game/src/characters.ts`. Sheet: `docs/art/mockups/tower3-avatars.png`.

**Hand-drawn** in `game/scripts/draw-tower3-avatars.py` (same helpers as Towers 1 and 2): Hazel Moss, the Groundskeeper, with Basil in his pot (`hazel`, ids `groundskeeper` and `hazel-moss`), Rowan Thistle (`rowan`), the Allotment Committee (`allotment-committee`), Petunia Pottage (`petunia`), Ferdinand Fungus (`ferdinand`), Barry the Beekeeper (`barry`), Dr. Lichen (`lichen`), Mortimer Mole (`mortimer`), Professor Mycelia Spore (`spore`). The Hedge Maze gatekeeper reuses `pigeon`.

**PixelLab** (`POST /v2/create-image-pixflux`, 64×64, `view: low top-down`, `direction: south`, single colour black outline, basic shading, medium detail, no background, seed 7):

| File | Prompt |
|---|---|
| `characters/basil/south.png` | `a fat round grey city pigeon sitting snugly inside a terracotta flowerpot, only its plump body, head and wings showing above the pot rim, a little soil on the rim, a small green seedling sprouting beside it, calm half-closed eyes, iridescent green neck, facing the viewer, full body, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| `characters/potting-shed/south.png` | `a small brown and grey pigeon gardener wearing a wide straw hat and a green canvas apron, standing behind a wooden seed tray full of paper seed packets, a tiny trowel under one wing, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |

No re-rolls. Cost: 2 generations, about $0.01.

## Tower 4: the Diplomat and Envoy (3 Dec 2026)

Front-facing 64×64 avatars, registered in `game/src/characters.ts` (ids `diplomat`, `the-diplomat`, `envoy`). Sheet: `docs/art/mockups/tower4-diplomat.png`.

- **The Diplomat** (`characters/diplomat/south.png`): hand-drawn in `game/scripts/draw-tower4-avatars.py`. A silver mask with gold trim hides the whole face, chin included, above a high dark collar. A long dark coat, a sash of many colours, white gloves, a pen in each hand and the head a little bowed.
- **Envoy** (`characters/envoy/south.png`): PixelLab `create-image-pixflux`, same settings as the Tower 3 pigeons (seed 7): `a neat slate grey pigeon diplomat's aide standing facing the viewer, a tiny brown leather briefcase held under one wing, a thin silver and blue sash across its chest, a small folded paper treaty in its beak, polite upright posture, pink feet, full body, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text`. No re-rolls.

Cost: 1 generation, about $0.006.

## Tower 4: the rest of the Mirror Palace cast (3 Dec 2026)

Front-facing 64×64 avatars, registered in `game/src/characters.ts`. Sheet: `docs/art/mockups/tower4-avatars.png`.

**Hand-drawn** in `game/scripts/draw-tower4-avatars.py` (same helpers as Towers 1 to 3): the Footman (`footman`), Lady Lorgnette (`lorgnette`, id `lady-lorgnette`), Monsieur and Monsieur Reflet (`reflets`, id `reflet-twins`, also the speaker "Both"), Count Fumée (`fumee`), the Jester (`jester`), Madame Vex (`vex`), "Nobody" (`nobody`: a face in deep shadow, no features at all).

**Viktor's Reflection** (`reflection`): made by the same script from Viktor's own avatar, mirrored left to right and cooled to silver and violet glass, with two glints. It is not a new character, so it always matches Viktor.

**PixelLab** (`POST /v2/create-image-pixflux`, 64×64, `view: low top-down`, `direction: south`, single colour black outline, basic shading, medium detail, no background, seed 7):

| File | Prompt |
|---|---|
| `characters/pigeon-ambassador/south.png` | `a plump dignified blue grey city pigeon ambassador standing facing the viewer, a wide red and gold diplomatic sash across its chest with a round gold medal, a tiny black leather briefcase with gold clasps held in one wing, a small black bicorne hat, iridescent green and purple neck, proud puffed chest, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |
| `characters/cloakroom/south.png` (the Cloakroom attendant) | `a neat pale grey pigeon cloakroom attendant standing facing the viewer behind a small polished wooden counter, white gloves on its wings, a black waistcoat and a small black bow tie, a wooden coat hanger with a numbered brass ticket held up in one wing, polite upright posture, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text` |

No re-rolls. Cost: 2 generations, about $0.012.

**The Diplomat's second mask** (`characters/diplomat-gold/south.png`, id `diplomat-unmasked`): the same drawing as the Diplomat, with the mask in gold and the trim in silver. It is shown after the Final Offer is refused. Drawn by `draw-tower4-avatars.py`; no PixelLab cost.

## Tower 5: the Flock and Gerald's skins (3 Dec 2026)

Front-facing 64×64 avatars, registered in `game/src/characters.ts`. Sheet: `docs/art/mockups/tower5-flock-avatars.png`. In-match: `docs/art/mockups/tower5-flock-portraits-phone.png` and `-desk.png`.

**PixelLab** (`POST /v2/create-image-pixflux`, 64×64, `view: low top-down`, `direction: south`, single colour black outline, basic shading, medium detail, no background, seed 7). Voter prompts end with `, pink feet, full body, facing the viewer, pixel art, chunky shapes, dark outline, soft shading, light from the top left, no text`.

| File | Prompt (before the suffix) |
|---|---|
| `characters/beakonsfield/south.png` | `a plump dignified pale grey pigeon, the Speaker of a pigeon parliament, wearing a tiny white curly judge's Speaker wig and a long black gown, a small olive branch badge pinned on the chest, holding a tiny wooden gavel, stern solemn eyes` |
| `characters/dovey-jones/south.png` | `a soft pale grey pigeon with a small olive branch badge, a dusty grey cardigan, a small tin locker key on a string, a jar of confiscated breadcrumbs held under one wing, suspicious narrow eyes` |
| `characters/plumella/south.png` | `a gentle white and pale grey pigeon with a small olive branch badge, knitting a long pale blue scarf with two knitting needles, a ball of yarn at her feet, calm busy eyes` |
| `characters/coo-per/south.png` | `a small tidy light grey pigeon with a small olive branch badge, round spectacles, writing the minutes in a tiny notebook with a pencil, earnest eyes` |
| `characters/wingston/south.png` | `a broad dark slate grey pigeon with a small silver talon badge, a dark three piece suit and a pocket watch chain, one wing raised mid speech, a cigar shaped twig in the beak, fierce defiant eyes` |
| `characters/squabrina/south.png` | `a sharp dark grey pigeon with a small silver talon badge, a red scarf and a leather jacket, wings folded, a proud smug look` |
| `characters/peckham/south.png` | `a small excited mottled grey pigeon with a small silver talon badge, both feet off the ground mid hop, wide eager eyes, wings flapping` |
| `characters/hatchworth/south.png` | `a very young fluffy pale grey pigeon with downy fluff on the head and a small silver talon badge pinned on slightly crooked, a blank confused innocent look` |
| `characters/crumbert/south.png` | `a round brown and grey pigeon with a small bread roll badge, a half eaten sandwich tucked under one wing, crumbs on his chest, contented eyes` |
| `characters/gustav-grain/south.png` | `a stern old grey pigeon with a small bread roll badge, bushy eyebrow feathers, one wing raised in objection, a grumpy frown` |
| `characters/pidge-podge/south.png` | `a plump mild grey pigeon with a small bread roll badge, head tilted, looking sideways at someone off screen, an agreeable vague smile` |
| `characters/flock/south.png` (the Flock, group) | `three grey pigeons sitting side by side on one wooden perch rail like a small parliament bench, the middle pigeon wearing a white curly Speaker wig and holding a tiny gavel, the left pigeon with a green olive branch badge, the right pigeon with a gold bread roll badge, all staring at the viewer, pink feet` + style suffix |

What came out differs from a few prompts: Hatchworth and Peckham show no visible talon badge, and Wingston wears a gold pendant instead of a silver talon. The portraits always show the name, so the bloc is never read from colour alone. Re-rolled once: the Flock. The first try (twelve pigeons on three rows of perches) was too small to read at 64×64; three on one bench reads.

**Gerald's companion skins** (`GERALD_SKINS` in `characters.ts`), made with Gerald's own `south.png` as the init image so the body and face match:

| File | Settings and prompt |
|---|---|
| `characters/gerald-goth/south.png` | init strength 90, seed 11: `a very plump round blue grey city pigeon with a flat unimpressed half-lidded stare, orange eyes, an iridescent green and purple neck, red feet, bare head with no hat, goth: all black feathers dyed, thick black eyeliner, a black spiked choker collar, a long black velvet cape with purple lining, a small silver ankh pendant` + style suffix |
| `characters/gerald-corporate/south.png` (Coo-rporate Gerald) | init strength 60, seed 23: `a very plump round blue grey city pigeon office worker with a flat unimpressed half-lidded stare, orange eyes, bare head, wearing a white shirt and a bright red necktie hanging down its chest, a blue ID card on a lanyard, holding a small black leather briefcase by the handle in one wing, red feet` + style suffix. The green body was then shifted to Gerald's blue grey (hue 0.3 to 0.55 set to 0.6, saturation capped at 0.22). |

Goth Gerald kept Gerald's blue grey under the black cape and eyeliner, which keeps him recognisable. Re-rolled: Coo-rporate Gerald twice and Goth Gerald once. At init strength 250 both came back as plain Gerald in his cap.

**Gerald's Crown** (single piece, Rare): `GERALDS_CROWN_KING` in `game/src/skins/pigeonArt.ts`, hand-drawn SVG on the Full Pigeon Set grid. Gerald's half-lidded eye and iridescent neck line, and the king's crown and cross tilted 14 degrees. Preview: `docs/art/mockups/tower5-geralds-crown.png`.

**Where the voters show:** the Flock and Beakonsfield show in the banner, speech box and chat now. The ten other voters speak in the fight with their portraits: one seconds each Motion their bloc tables, and each says goodbye when captured (`VOTER_LINES` in `story/matchLines.ts`). They also show in the Tower 5 credits.

**Wired:** Gerald's Crown is the `geralds_crown` single-piece set (`piece:geralds_crown:king`, the Quorum reward), chosen as the King in Scrapbook > Your set. The two skins are `companion:gerald_corporate` (Tower 5 clear) and `companion:gerald_goth` (beat the Pigeon Who Was There), chosen in Settings > Looks > Gerald (`SkinChoice.companion`). `BoardScene.ts` draws each side's Gerald in that side's choice.

Cost: 19 generations, about $0.12.

## List menu pictures: Skins and Scrapbook (4 Dec 2026)

**Update (14 Dec 2026):** the List menu is now a park panel with buttons, not picture cards. Only the Play, Online and Puzzles pictures are still used, as small thumbnails on the Play buttons. The Skins, Scrapbook, Collection, Stats and Settings card pictures were removed. `make-menu-cards.py` can rebuild the Skins and Scrapbook ones if they are wanted again.

The plain list menu gave Skins and Scrapbook the old Collection picture. Each now has its own, built from the Park pixel art with no new generations: the bread stall (with the Seller leaning out) for Skins, and the scrapbook stump for Scrapbook, on the park lawn with a street pigeon. A dusk tint, darker on the left, keeps the white words readable. Built by `python3 game/scripts/make-menu-cards.py` into `game/src/assets/menu/skins-card.webp` and `scrapbook-card.webp` (720×576, nearest-neighbour, `image-rendering: pixelated`). On phones these two pictures fill the whole card (their left side is dark for the words); the other cards keep their art on the left. Mockups: `docs/art/mockups/menu-skins-scrapbook-*.png`. Cost: none.

## Pigeon Set: the piece pigeons (4 Dec 2026)

The twelve chess piece pigeons from section 3, animated, as a free piece set: **Pigeon Set** (`pigeon_pixel`), chosen in Settings > Display and in the Scrapbook like the ASCII Set. Mockups: `docs/art/mockups/pigeon-set-sheet.png`, `-phone.png`, `-phone-360.png`, `-desktop.png`, `-check-phone.png` and the clip `pigeon-set-capture.webm`.

**Files**
- Raw frames (for the Godot port, 05-assets.md 5.2): `art/pieces/pigeon_pixel/<type>-<color>/<state>/<dir>/<frame>.png`, 64×64 as made, plus all 8 rotation stills in `rotations/` and a `meta.json` per piece (prompt, seed, PixelLab character id, action lines, job ids).
- Board sheets: `game/src/assets/pieces/sprites/<type>-<color>-<s|n>.png` and `.json` (art direction 5.4: 128×128 cells at 2x, one row per state), and `<type>-<color>.png` (the still pose for menus). Packed by `python3 game/scripts/pack-pigeon-set.py`. Black sprites get a 1 px light rim (`#ece4d4`) in the sheet so they read on dark squares.

**PixelLab settings**
- Characters: `POST /v2/create-character-v3`, from scratch, `image_size` 64×64, `view: low top-down`, `outline: single color black outline`, `detail: medium detail`, `no_background: true`, `template_id: mannequin`, seed 7 (re-rolls seed 11). Prompts as in section 3, pasted as is, except the re-rolls below.
- Animations: `POST /v2/characters/animations`, `mode: v3`, one direction per job (White `south`, Black `north`), seed 7, `keep_first_frame: true` (raw frame 0 is the still pose). Action lines from the table in section 3; frame counts: idle 4, selected 4, hop 6, capture 6, hit 4, check 4. The animation canvas is 84 to 92 px; frames were cut back to the 64×64 character box (every frame 0 matched its rotation exactly). Rook White's tower top loses a few pixels at the top of its hop.
- Download: `GET /v2/characters/{id}/zip` (the image host behind the rotation URLs is not reachable from the cloud sessions).

**Rows kept in the sheets** (raw frame numbers): idle 0 to 3 (6 fps, loop), selected 2, 3, 4, 3 (8 fps, loop), move = hop 1 to 6 (24 fps), capture 1 to 6 (20 fps), hit 1 to 4 (16 fps), check 1 to 4 (8 fps, loop, kings).

**Re-rolls and why**
- `rook-white`: the first tower hat read as a crown at phone size, too close to the King. New prompt: `...wearing a tall grey stone castle tower as a hat, the tower taller than her head with square crenellations on top...` (seed 11).
- `rook-black`: from behind (north) the tower hat was hidden by the cape. Same tall grey tower wording, the rest of Count Rookula's prompt kept (seed 11).
- `bishop-black`: from behind, Friar Tuck-in's hood hid the mitre. New wording: `a tall pointed black and gold bishop's mitre on his head, the mitre clearly visible from every side` (seed 11).
- `knight-black` idle: the first try turned round to face the viewer. Re-rolled with `standing still with its back to the viewer, gentle breathing bob, the head and helmet keep facing away, the plume sways slightly` (seed 11).
- `rook-black` capture threw a few loose sparkle pixels; specks under 10 px were removed.

**On the board** (`BoardScene.ts`): idle loops start at a random step so the board never bobs in time; a selected piece plays `selected`; a King in check plays `check`; a moving piece plays `move` as it glides; the piece that takes plays `capture` when it lands; the taken piece plays `hit` with a small dust puff and fades in 260 ms. Reduce Motion shows frame 0 only. The tab being hidden stops it (Phaser's clock pauses, and the step skips while `document.hidden`). A frozen piece (2v1) holds its still pose. The frame choice is `spriteFrameAt` in `skins/pigeonSprites.ts`, with tests. Measured with 32 pieces at 4x CPU throttle (phone size, headless, two runs): Pigeon Set 49.8 to 57.8 fps, Engraved 48.6 to 49.6 fps, ASCII 47.4 to 52.8 fps. So the set costs no more than the still sets. The sheets are 128 px cells per the spec; packing at 64 px would save about 19 MB of video memory if low-end phones struggle.

**Still to make**
- South sheets for Black and north sheets for White (if the board ever turns pieces to face their own player), and the diagonal directions for Godot.
- The Chancellor's tower hat reads a little like a crown at phone size. Worth a re-roll if players mix it up with the King.

**Licence:** trial account, like the rest. Confirm PixelLab's terms allow commercial use before a release.

Cost: 15 characters (12 plus 3 re-rolls) and 63 animations (62 plus 1 re-roll), $0.94 from credit (balance $19.46 before, $18.51 after).

## Pigeon Set: second pass (4 Dec 2026)

Made with `python3 game/scripts/pixellab-pigeon-pass2.py` (same endpoints and settings as the first pass, seed 7) and packed with `python3 game/scripts/pack-pigeon-set.py`.

**What is new**
- East idle, hop and capture for all twelve pieces. West is PixelLab's free Mirror of east (`POST /v2/characters/{id}/animations/{group}/mirror`), so both sides move the same way.
- The blocked row (4 frames, 8 fps loop) for every piece in its board facing.
- Chancellor (E004) and Royal Guard (E003), white and black, as new characters (prompts from section 3; Black uses `dark charcoal` and `dark red feet`), with idle, selected, hop, capture, hit and blocked, plus east and west.
- The E001 Pigeon: the existing `pigeon` character (PixelLab `1ec04c09-…`, the same art as `characters/pigeon`), animated south and north for every row, plus east and west. Both sides use it; Black gets the light rim like the rest of the Black set.
- Re-roll: `royal-guard-black` sideways capture threw red blobs that read like blood. Re-rolled with seed 11.

**Files**: raw frames in `art/pieces/pigeon_pixel/<piece>/<state>/<dir>/` as before (new folders `chancellor-*`, `royal-guard-*`, `pigeon`), each `meta.json` now has a `directions` map with the job ids. Board sheets `royal_guard-*` use the game's type name.

**On the board**: east and west read well, so the web board uses them. A move that covers more files than ranks on screen plays `move-e` or `move-w`, and a capture after it plays `capture-e` or `capture-w`; straight up or down and true diagonals keep the home facing. The side comes from the squares the piece left and reached, so a drag or a late online move turns the same as a tap. A picked piece with no legal square plays `blocked` instead of `selected` (whether or not the move dots are shown). Reduce Motion still shows frame 0 only. Chancellor, Royal Guard and Pigeon now use their own sheets instead of the classic stand-in; their sheets load only once one is on the board, so most games hold the same 12 sheets as before. A Pigeon on its own Hatoful hop arc does not also play its sheet's hop.

**Speed**: 32 pieces at 4x CPU throttle, phone size, headless, three runs each: Pigeon Set 52.4 to 57.4 fps, classic 52.5 to 56.8 fps. Level with the classic set. Each board sheet is now 768×1408 (11 rows).

**Mockups**: `docs/art/mockups/pigeon-set-pass2-sheet.png` (every piece: idle, blocked, move E and W, capture E and W), `-phone.png`, `-phone-360.png`, `-desktop.png`, `-blocked.png` and `-blocked-reduce-motion.png` (a stuck rook, 4 steps), `-sideways.webm` and `-sideways-strip.png` (a rook moving a3 to h3), `-new-pieces.png` (a composite: the Royal Guard card is not built yet, so no live game has all three).

Cost: 4 characters and 100 animation jobs (including 2 top-ups and 1 re-roll), $1.03 from credit (balance $18.51 before, $17.48 after). Mirrors are free.

## Pigeon Set: third pass, the armies face each other (5 Dec 2026)

Made with `python3 game/scripts/pixellab-pigeon-pass3.py` (it reuses pass 2's settings, seed 7) and packed with `python3 game/scripts/pack-pigeon-set.py`.

**What is new**
- White north and Black south for every piece but the E001 Pigeon (which already had both): idle, selected, hop, capture, hit and blocked, plus check for the Kings. The new folders are `<piece>/<state>/north` for White and `<piece>/<state>/south` for Black, listed in each `meta.json` under `directions`.
- The pack script packs both facings when the raw rows exist: `<type>-white-n` and `<type>-black-s` sit next to the home sheets. The menu still stays the home facing.

**On the board**: the side at the bottom of the screen faces north (towards the enemy) and the side at the top faces south, whichever colour that is. So it follows a flipped board, online games, 2v1, replays and bot views. Sheets first load in the facing the board needs, so a game still holds one sheet per piece. A board that turns mid-game loads the other facing the first time it is needed. Sideways moves and captures still use east and west. PixelLab's `north` is a three-quarter back view, so each piece's hat and beak still read at phone size; I kept it rather than a full back.

**Mockups**: `docs/visual-pass/pigeon-set-facing-phone-grid.png` and `-desktop-grid.png` (before on top, after below; White at the bottom on the left, Black on the right), plus the single shots `pigeon-set-facing-{before,after}-{phone,desktop}-{white,black}.png`.

Cost: 98 animation jobs (2 hop rows retried after the API gave up), $0.82 from credit (balance $17.48 before, $16.66 after).
