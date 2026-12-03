# Pigeon Chess: Character Sheet

The flock, by name. Every chess piece has a pigeon behind it, and every pigeon takes the job very seriously.

This sheet follows the art direction's first rule, Deadpan Grandeur: the names are puns, but nobody in the game acknowledges it. A king called Coo-ward is announced with full ceremony.

## How to use this sheet

- **Names and bios** are canon for menus, tooltips, the Collection screen, Reginald's reviews and future story text.
- **Art descriptors** are written in the same prompt format as the existing sprites (`game/src/assets/characters/README.md`), so they can go straight into PixelLab or a similar tool. 64x64, 8 directions, low top-down view, full body.
- **Readability rule.** Each piece pigeon wears a signature item that echoes the chess piece silhouette (crown cross, mitre, tower, helmet plume). At board size the item must say "bishop" before the pigeon says anything at all.
- **Sides.** White pigeons have pale, cream or silver feathers with gold accents. Black pigeons have charcoal or slate feathers with plum or deep red accents. This keeps the two armies apart at a glance, as art direction 5.4 asks.
- **Rendering.** Sprites stay behind the swappable piece layer, so a "Full Pigeon Set" can be a cosmetic piece set (art direction 12) that drops in without code changes.

---

## The existing cast

These seven already have sprites. Their names stay as they are. Each gets an optional full title for formal occasions.

| Character | Full title | Role | Notes |
|---|---|---|---|
| Gerald | Gerald, Interference Specialist | Cursed modifier (B, Distracted Piece). Sits on your piece. | Not impressed. Never has been. Holds a small trophy for every interference. |
| Egg | Egg, Provisional | Easiest bot | Has not hatched at all. There is a small crack. Nobody knows who is inside. Moves pieces more or less at random, and once in a while notices a free one. |
| Chick | Chick, Rated Pending | Easy bot | Has not hatched fully. Plays like it. |
| Pigeon | Pigeon, Street Theory Grandmaster | Medium bot | Learned chess in a park from old men who never let him win. |
| Magnus | Magnus Carl-seed | Hard bot (built: `engine/magnus.ts`, 4 of 4 pips) | Refuses all bread that is not artisanal. Has never once looked surprised. |
| Margaret | Margaret, 1,400 | The Prodigy's pigeon (Tower 1 boss, [tower-1.md](story/tower-1.md)) | Rated 1,400. Has been on the board since last Tuesday. Never speaks. The only one in the belfry who agrees with Viktor, and would never say so. |
| Reginald Beak | Reginald Beak, Chief Critic | Post-game reviews | His face does not change. Not for a brilliancy, not for a blunder. |

---

## The White Court: House Parchment

A respectable flock that roosts in the eaves of a chess club and believes it owns the building.

### King Coo-ward the Confessor (White King)

- **Personality:** Regal, anxious, deeply committed to staying behind other pigeons.
- **Bio:** King Coo-ward has never lost a battle, because he has never attended one. He considers castling the finest move in chess and does it at every opportunity, including twice in one game when nobody was watching.
- **Line:** "We shall lead from the back. As is tradition."
- **Art descriptor:** a plump pale cream and silver pigeon wearing a tall gold crown topped with a small cross, a heavy ermine cape dragging behind him, nervous wide eyes, slightly hunched posture as if about to hide, iridescent green neck, pink feet, full body

### Queen Featherine the Great (White Queen)

- **Personality:** Tireless, decisive, faintly disappointed in her husband.
- **Bio:** Featherine does the work of eight pigeons and the paperwork of nine. She moves in every direction because she has somewhere to be in every direction. Her crown is taller than the King's. Nobody mentions it.
- **Line:** "Stand aside, dear. I'll handle it."
- **Art descriptor:** a tall elegant white pigeon with silver-tipped wings, wearing a tall ornate gold crown with many points and pearls, a high lace collar, sharp confident eyes, upright commanding posture, iridescent purple neck, pink feet, full body

### Bishop Pecksniff (White Bishop)

- **Personality:** Pious, judgemental, will not walk in a straight line.
- **Bio:** The Right Reverend Pecksniff believes the straight path is for the unenlightened. He moves only on the diagonal and blesses breadcrumbs before eating them, which takes a long time.
- **Line:** "Bless this crumb. And that one. And that one."
- **Art descriptor:** a thin pale grey pigeon wearing a tall white and gold bishop's mitre leaning slightly to one side, long white robes with a gold stole, small round spectacles, a disapproving squint, pink feet, full body

### Sir Lance-a-Coo (White Knight)

- **Personality:** Gallant, dramatic, has never moved in a straight line in his life.
- **Bio:** Sir Lance-a-Coo jumps over his own allies to reach the enemy and calls it chivalry. He does not own a horse. He wears a helmet shaped like one and hopes nobody asks.
- **Line:** "Over the pawns! Into glory! Mind your heads."
- **Art descriptor:** a sturdy light grey pigeon wearing a silver knight's helmet shaped like a horse head with the visor up, a small white tabard with a gold cross, a tiny lance held under one wing, heroic puffed chest, pink feet, full body

### Lady Roostwell of the Keep (White Rook)

- **Personality:** Immovable, sensible, extremely protective of corners.
- **Bio:** Lady Roostwell has held the same corner square since the opening and sees no reason to leave until the endgame. She is not a rook. She is aware rooks are birds. She would like that to stop coming up.
- **Line:** "I am a pigeon. The tower is a hat."
- **Art descriptor:** a broad square-shouldered cream and fawn pigeon wearing a stone castle tower as a hat with crenellations on top, a small heraldic shield on her chest, calm stern expression, solid planted stance, pink feet, full body

### Private Pecks and the Squab Squad (White Pawns)

- **Personality:** Brave, small, numerous, slightly confused about the plan.
- **Bio:** Eight young pigeons who were promised that one of them would become a queen. They march forward and never back. Private Pecks leads the squad because he was standing at the front.
- **Line:** "Forward! Only forward. We were told there'd be a promotion."
- **Art descriptor:** a small round young pale grey pigeon wearing a little white paper soldier hat, a tiny wooden shield, determined eyes, stubby wings at its sides, standing at attention, pink feet, full body

---

## The Black Flock: The Ink Murmuration

A flock that roosts under the clock tower and insists it is not sinister, only well dressed.

### Emperor Coo-lius Caesar (Black King)

- **Personality:** Grand, suspicious, trusts no pigeon, least of all his bishops.
- **Bio:** Coo-lius came, he saw, he stayed on his starting square for forty moves. He has read every chess book ever written and believes all of them are about him. He is wary of anyone named Brutus, and of any pawn on the seventh rank.
- **Line:** "Et tu, pawn?"
- **Art descriptor:** a large dark charcoal pigeon wearing a gold laurel wreath around a small dark crown with a cross, a deep purple toga draped over one shoulder, narrowed suspicious eyes, proud raised chin, iridescent purple neck, dark red feet, full body

### Queen Coo-leopatra (Black Queen)

- **Personality:** Glamorous, ruthless, always three moves ahead and bored by it.
- **Bio:** Coo-leopatra captures with style and leaves a single dark feather behind. Her eyeliner is perfect. Her diagonals are perfect. She once took a rook and both of its knights in one evening and called it a light supper.
- **Line:** "Bring me the next one."
- **Art descriptor:** a sleek slate black pigeon with glossy plum-tinted feathers, wearing a tall golden crown with a cobra crest, heavy dark eyeliner, a broad gold and turquoise collar necklace, elegant posture with one wing raised, dark red feet, full body

### Friar Tuck-in (Black Bishop)

- **Personality:** Jolly, hungry, surprisingly vicious on the long diagonal.
- **Bio:** Friar Tuck-in took a vow of poverty and a separate, stronger vow of breakfast. He is always eating. He slides across the board at speed, mostly toward food, and captures pieces mainly because they were in the way.
- **Line:** "Is anyone finishing that rook?"
- **Art descriptor:** a round chubby dark grey pigeon in a brown hooded monk's robe tied with a rope belt, a black bishop's mitre perched on the hood, a half-eaten bread roll held under one wing, crumbs on his chest, cheerful eyes, dark red feet, full body

### Sir Pidgeval the Unhorsed (Black Knight)

- **Personality:** Brooding, loyal, prone to sudden L-shaped exits.
- **Bio:** Sir Pidgeval lost his horse in a forfeit and has worn its helmet ever since. He speaks rarely. He never moves straight. Opponents say he appears where he should not be, and leaves before anyone can argue.
- **Line:** "..."
- **Art descriptor:** a lean dark slate pigeon wearing a black iron knight's helmet shaped like a horse head with a tall deep red plume, a tattered black cape, a small dark shield, glowing pale eyes behind the visor, tense ready stance, dark red feet, full body

### Count Rookula (Black Rook)

- **Personality:** Aristocratic, nocturnal, does not enjoy daylight or open files.
- **Bio:** Count Rookula has lived in the same dark tower for centuries. He only comes out in the endgame, when the board is empty and the shadows are long. He does not drink blood. He drinks the opponent's time on the clock.
- **Line:** "I never castle. I am the castle."
- **Art descriptor:** a tall pale grey and black pigeon with a widow's peak of dark feathers, wearing a high-collared black cape with a deep red lining, a small dark stone castle tower worn as a hat, pale stern face, two tiny pointed beak tips, folded wings, dark red feet, full body

### Corporal Crumb and the Grey Area (Black Pawns)

- **Personality:** Grim, disciplined, secretly hopeful.
- **Bio:** Eight pigeons from the clock tower who march in perfect step and speak only in whispers. Corporal Crumb has been a pawn for a long time. He knows the way to the eighth rank. He has never made it. This time feels different.
- **Line:** "Steady. One square at a time."
- **Art descriptor:** a small round young dark charcoal pigeon wearing a little black iron helmet with a short spike, a tiny dark shield, serious narrow eyes, upright soldier stance, dark red feet, full body

---

## Special pieces

These appear through Asymmetric Armies (Category E) modifiers. Their side colouring follows the player who drafted them.

### Chancellor Featherstonehaugh (Chancellor, E004)

- **Personality:** Bureaucratic, versatile, impossible to pronounce. It is said "Fanshaw".
- **Bio:** Half rook, half knight, entirely paperwork. The Chancellor moves straight or jumps, depending on which form was filed first. He has never been on time and has never been late.
- **Line:** "I'll need that in triplicate."
- **Art descriptor:** a stout grey pigeon wearing a stone tower hat with a small horse head carving rising from the top, a long black chancellor's robe with gold trim, a quill tucked behind one wing, half-moon spectacles, a rolled scroll, pink feet, full body

### Sergeant Coo-rage (Royal Guard, E003)

- **Personality:** Loyal, loud, believes every square is a threat.
- **Bio:** Sergeant Coo-rage protects the King at all costs, and mostly from the King's own decisions. When captured, she bursts into silver confetti, which she considers a dignified exit.
- **Line:** "Nobody touches His Majesty. Not even His Majesty."
- **Art descriptor:** a sturdy silver grey pigeon wearing a tall bearskin guard hat and a red tunic with silver buttons, a small round silver shield with a crown emblem, stern unblinking eyes, rigid at attention, pink feet, full body

### The Pigeon (E001)

The modifier pigeon is the existing **Pigeon** character. No new design. Its dotted hop arrow and nameplate stay as in art direction 5.6.

---

## Tower 5: the Sanctum cast

Everyone Viktor plays in Tower 5 is a pigeon ([tower-5.md](story/tower-5.md) section 4). In the Sanctum pigeons talk in plain words, run the shops and fill in the forms, and nobody but Viktor finds it strange. Each has one signature weirdness. Played straight: no pigeon ever explains itself.

These are not chess-piece pigeons, so the side colouring rule does not apply. Each has natural pigeon colouring and one prop that reads at icon size.

### Brother Pip, the Novice

- **Personality:** Earnest, nervous, endlessly sorry.
- **Bio:** Brother Pip joined the Order of the Crumb last week and was given a robe meant for a much larger pigeon. He has taken a vow of silence. He breaks it to apologise, then apologises for that.
- **Line:** "Sorry. I'm under a vow of silence. Sorry."
- **Art descriptor:** a small young light grey pigeon almost lost inside an enormous brown monk's robe with the hood fallen over one eye, the sleeves trailing on the floor, a tiny wooden prayer bead string, bowing slightly, worried round eyes, pink feet, full body

### Sister Crumb

- **Personality:** Serene, firm, blesses without asking.
- **Bio:** Sister Crumb blesses every crumb before she eats it, and every piece before she takes it. Viktor's pieces get blessed whether he likes it or not. She believes they need it more than hers.
- **Line:** "Bless. And bless. And that one, dear, especially."
- **Art descriptor:** a plump soft grey pigeon wearing a black and white nun's habit and wimple, a small wooden cross on a cord, one wing raised in blessing over a breadcrumb, calm half-closed eyes, pink feet, full body

### Ambrose Quill, Notary Public

- **Personality:** Precise, procedural, unshakeable.
- **Bio:** Commissioner for Oaths for the Sanctum. Ambrose Quill witnesses every move, certifies every result and stamps anything left still for long enough. He has never been surprised by anything that was properly filed.
- **Line:** "Initial here. And here. Witnessed."
- **Art descriptor:** a neat slate grey pigeon wearing a black frock coat and a white legal collar, small round spectacles, a large brass rubber stamp held under one wing and a ledger tucked under the other, a quill behind his head feathers, upright formal stance, pink feet, full body

### Doug

- **Personality:** Friendly, tall, structurally uncertain.
- **Bio:** Doug is three pigeons in a trench coat and a hat. Everyone in the Sanctum knows him as Doug, a tall man with a wife. They ask after her. Doug's moves come from three minds, which is why he sometimes changes his plan halfway through the coat.
- **Line:** "Doug." (and again, from lower down) "Doug."
- **Art descriptor:** a tall figure in a long beige belted trench coat and a brown fedora, three grey pigeon heads stacked inside the collar with one peeking out above, one beak holding a chip, two tiny pink pigeon feet showing under the hem, the coat slightly lumpy, full body

### Ruy Lopeck

- **Personality:** Scholarly, intense, overjoyed by en passant.
- **Bio:** Ruy Lopeck speaks only in chess notation. All of it: greetings, feelings, the weather. "1. e4" means good evening. "Qxh7#" means lovely to meet you. Nobody in the Sanctum needs a translation.
- **Line:** "1. e4. !?"
- **Art descriptor:** a lean pale grey pigeon in a brown tweed jacket with elbow patches and a knitted tie, wire spectacles, a small open chess book held in one wing with notation on the pages, an intent studious look, pink feet, full body

### Geraldine

- **Personality:** Proud, proper, quietly devastating.
- **Bio:** Gerald's mother. She has his exact expression and none of his silence. She has opinions about Viktor's posture and has decided he is family.
- **Line:** "Shoulders back, dear."
- **Art descriptor:** a large round grey pigeon with Gerald's flat unimpressed expression, wearing a lilac cardigan, a string of small pearls and a little flowered hat, a handbag over one wing, iridescent green neck, pink feet, full body

### Nimbus Pluvial, the Weatherpigeon

- **Personality:** Smooth, upbeat, always live.
- **Bio:** Nimbus presents the Sanctum weather in front of a map of the Sanctum. It is indoors. He forecasts crumbs, draughts and Geralds with total confidence, and is usually right.
- **Line:** "Scattered Geralds by evening. Back to you."
- **Art descriptor:** a glossy blue grey pigeon in a sharp navy suit and a red tie, perfectly groomed head feathers, holding a small pointer stick toward an unseen weather map, a broadcast smile, a tiny clip-on microphone, pink feet, full body

### The Feral Choir

- **Personality:** Devout, harmonious, one note.
- **Bio:** Six pigeons who have rehearsed the same hymn since 1802. It is one word. The word is "coo". They play chess as a section, which means sideways and together.
- **Line:** "Coooooooo." (in six-part harmony)
- **Art descriptor:** six small grey pigeons standing in two neat rows, each wearing a white choir robe with a red collar ruff, beaks open in the same note, one holding a sheet of music, all leaning the same way, pink feet, full body group

### Dr. Hildegard Plume, Psychoanalyst

- **Personality:** Patient, probing, never surprised.
- **Bio:** Dr. Plume brings a small couch to every match and asks her opponents how they feel about pigeons. Her own pieces are in therapy. Her Queen is working through some things, and she will not apologise for giving her space.
- **Line:** "And how does that make you feel?"
- **Art descriptor:** a dignified silver grey pigeon wearing a long grey wool cardigan and a pearl brooch, small round glasses on a chain, a notepad and pencil in one wing, seated beside a tiny red velvet chaise longue, a calm attentive look, pink feet, full body

### Sid

- **Personality:** Loud, hungry, a seagull.
- **Bio:** Sid is a pigeon who is a seagull. He wears a paper beak painted yellow and says one word. The Sanctum respects this completely. He takes things, including, sometimes, his own pawns.
- **Line:** "MINE."
- **Art descriptor:** a scruffy dark grey pigeon wearing a large cone-shaped paper beak painted bright yellow with a red dot, held on with string, wings spread wide, mouth open in a shout, a single chip clutched in one foot, pink feet, full body

### The Pigeon Who Was There

- **Personality:** Silent, certain, patient.
- **Bio:** A scruffy pigeon with one bent feather and a folded score sheet in its beak. In a building where every pigeon talks, it does not. It claims, by tapping the sheet, to have been Viktor's real World Championship opponent. Under Ivo Stannard's name, in very small writing: "and associates".
- **Line:** (taps the score sheet)
- **Art descriptor:** a thin scruffy mid grey pigeon with ruffled feathers and one wing feather bent at an odd angle, a folded paper score sheet held in its beak, steady unblinking eyes, slightly hunched, pink feet, full body

Margaret and Magnus Carl-seed (above) also play in Tower 5. Margaret is the only pigeon in the Sanctum who does not talk, and Magnus talks less than the others, which here makes him seem reserved. The bosses' pigeons **Folio**, **Basil** and **Envoy** return on the Old Friends floor and stay silent.

### Sanctum staff

Not opponents. Portraits for events, the Roost and the Perch.

- **Mrs. Dumpling** (Roost shopkeeper). Runs the Bread Stall since 1974. The old woman from the door works the till for her. *Art descriptor:* a very round warm grey pigeon in a floral pinafore and a white baker's cap, flour on her wings, a basket of bread rolls, kind eyes, pink feet, full body
- **Deputy Registrar Wimbleton Coo** (Department of Perches). Issues Form P-1, the Permit to Climb. Is also the manager, and the complaints form. *Art descriptor:* a narrow grey pigeon in a beige cardigan and a lanyard, half-moon glasses, sitting behind a tiny wooden desk with a rubber stamp and a stack of forms, a bored patient look, pink feet, full body
- **Verger Pidgely** (the Perches). Shows Viktor to a pew, hands out programmes for the Sitting, and explains standing orders in a whisper. *Art descriptor:* a thin dark grey pigeon in a long black verger's gown, holding a slim silver staff and a folded programme, head slightly bowed, pink feet, full body
- **The Archdeacon of Crumbs** (the Crypt). Keeps the catalogue of lost bread from every century. *Art descriptor:* a very old pale grey pigeon with thinning feathers, a purple archdeacon's stole, reading glasses on the end of his beak, a card index drawer under one wing, pink feet, full body
- **The ticket inspector** (Bread at the Door). *Art descriptor:* a stout grey pigeon in a navy peaked cap and a waistcoat, a ticket punch on a chain, pink feet, full body

---

## Possible extras

Ideas for later, not yet tied to a feature.

- **Owlmaster** (rank reward companion): a pigeon in an owl costume. The costume is very good. He is still a pigeon.
- **Coo-rporate Gerald** and **Goth Gerald**: the companion skins already named in art direction 12. Same Gerald, same face, different despair.
- **The Flock** (Tower 5 boss): twelve pigeons in a grid, voting on every move: Beakonsfield, Pidge Podge, Squabrina, Coo-per, Wingston, Crumbert, Plumella, Gustav Grain, Hatchworth, Dovey Jones, Peckham, and Gerald. Gerald looks like he knew. Their blocs and quirks are in [tower-5.md](story/tower-5.md) section 9.
