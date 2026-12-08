import { MODIFIER_IDS } from '../modifiers/ids';
import type { MapNode, RunMap } from './map';
import type { StoryLine, StoryNpc } from './tower1Npcs';
import { prodigyCards } from './boss/prodigy';
import { longFloor, shortFloor } from './towers';
import { archivistCards } from './boss/archivist';
import { groundskeeperCards } from './boss/groundskeeper';
import { diplomatCards } from './boss/diplomat';
import { flockCards } from './boss/flock';
import { FLOCK_TUNING } from './boss/flockData';

/**
 * Tower 5's opponents (docs/story/tower-5.md sections 4 and 10). Every opponent
 * is a pigeon. Pigeons only coo (owner decision, issue #298): each pigeon line
 * is a coo, and with Subtitles on it shows its meaning in brackets (`sub`).
 * Viktor speaks only to himself or to humans; with Subtitles on he coos back,
 * and his subtitles are nonsense, so the pigeons are a little jarred
 * (`subsOnly` lines). Humans speak plainly and find all of it normal.
 * Margaret, Gerald and the bosses' pigeons never make a sound.
 */

const line = (id: string, speaker: string | null, text: string): StoryLine => ({ id, speaker, text });
/** A pigeon coos. With Subtitles on, the meaning follows in brackets. */
const coo = (id: string, speaker: string, sound: string, meaning: string): StoryLine => ({ id, speaker, text: sound, sub: `${sound} [${meaning}]` });
/** Viktor answers a pigeon: to himself with Subtitles off; in Coo with a nonsense subtitle with them on. */
const viktor = (id: string, aside: string, sound: string, nonsense: string): StoryLine => ({ id, speaker: 'Viktor', text: `(to himself) ${aside}`, sub: `${sound} [${nonsense}]` });
/** A pigeon, jarred by Viktor's Coo. Only with Subtitles on. */
const jarred = (id: string, speaker: string, sound: string, meaning: string): StoryLine => ({ ...coo(id, speaker, sound, meaning), subsOnly: true });

/** The floor 8 gatekeeper (tower-5.md section 3): Magnus, on the Magnus bot. */
export const MAGNUS_ID = 'npc:magnus';
/** The Tower 5 gatekeeper's deepest search: at most depth 4 (in Story his 25,000-position budget can stop a heavy move part way through depth 4, the same on every device), what the balance runs measure. */
export const MAGNUS_GATE_DEPTH = 4;
/** The Tower 5 gatekeeper's slip rate: the chance per move of a seeded random legal move. */
export const MAGNUS_GATE_SLIP = 0.28;
/** Met only through its event (tower-5.md section 5). */
export const WAS_THERE_ID = 'npc:pigeon-who-was-there';
/** A floor 12 node's content: an Old Friends rematch (tower-5.md section 4). */
export const OLD_FRIENDS = 'old-friends';
/** Magnus pays 50 Feathers, Tough Matches 35 (tower-5.md section 4). */
export const MAGNUS_FEATHERS = 50;
export const TOWER_5_TOUGH_FEATHERS = 35;
/** An Old Friends win pays 30 Feathers and 1 Composure. */
export const OLD_FRIENDS_FEATHERS = 30;

/** Cards only, never a boss marker. */
const real = (picks: readonly { id: string }[]) => picks.map(p => p.id).filter(id => !id.startsWith('BOSS-'));

export const TOWER_5_NPCS: readonly StoryNpc[] = [
  {
    id: 'npc:brother-pip', name: 'Brother Pip, the Novice', short: 'Brother Pip', who: 'Wears a robe for a much larger pigeon. Has taken a vow of silence and breaks it constantly to apologise.', bot: 'pigeon', depth: 1, slip: 0.1,
    cards: [MODIFIER_IDS.theBirds, MODIFIER_IDS.monumentToGerald], gimmick: 'A flock lands on empty squares. A statue of Gerald stands in the way.',
    intro: [
      line('pip.1', null, 'A small pigeon in a robe made for a much larger one.'),
      coo('pip.2', 'Brother Pip', '(bows so low the robe falls over its head) Coo.', "Sorry. I'm under a vow of silence."),
      viktor('pip.3', 'A monk. A small one.', 'Coo.', 'Your robe is a fine soup.'),
      jarred('pip.4', 'Brother Pip', '(from inside the robe) Coo?', 'Sorry. My robe is a what?'),
    ],
    onLose: [coo('pip.lose', 'Brother Pip', '(bows again. Falls over.) Coo.', 'Sorry.')],
    onWin: [coo('pip.win', 'Brother Pip', 'Coo. Coo.', 'Oh no. Sorry. Sorry.')],
  },
  {
    id: 'npc:sister-crumb', name: 'Sister Crumb', who: 'Blesses every crumb before eating it, then everything else.', bot: 'pigeon', depth: 1, slip: 0.1,
    cards: [MODIFIER_IDS.holdMyBread, MODIFIER_IDS.retaliatorySwipe, MODIFIER_IDS.blessYou], gimmick: 'Her pawns guard their neighbours, everything hits back, and her sliders sneeze.',
    intro: [
      line('crumb.1', null, "A pigeon in a wimple blesses a crumb. Then another. Then Viktor's bishop."),
      coo('crumb.2', 'Sister Crumb', 'Coo.', 'Bless.'),
      viktor('crumb.3', 'She is blessing my pieces.', 'Coo.', 'Please bless my left shoe. It is lonely.'),
      jarred('crumb.4', 'Sister Crumb', '(stops mid-blessing. Blesses his shoe, uncertainly.) Coo?', 'If you say so, dear.'),
    ],
    onLose: [coo('crumb.lose', 'Sister Crumb', '(blesses the board) Coo.', 'Bless it anyway.')],
    onWin: [line('crumb.win', null, '(Sister Crumb blesses Viktor. It is somehow worse.)')],
  },
  {
    id: 'npc:ambrose-quill', name: 'Ambrose Quill, Notary Public', short: 'Quill', who: 'Commissioner for Oaths. Witnesses and stamps every move. Will not proceed unless things are on the record.', bot: 'pigeon', depth: 2, slip: 0.05,
    cards: [MODIFIER_IDS.spoilerAlert, MODIFIER_IDS.forgiveMe], gimmick: 'Some of his moves are announced first. He can take one move back.',
    intro: [
      line('quill.1', null, 'A pigeon at a tiny desk opens a ledger and uncaps a pen.'),
      coo('quill.2', 'Quill', 'Coo. Coo-coo. (taps a box on the form)', "Ambrose Quill, Commissioner for Oaths. I'll be witnessing. And playing. Initial here."),
      viktor('quill.3', 'A pigeon wants my initials.', 'Coo.', 'I am the uncle of all spoons.'),
      jarred('quill.4', 'Quill', '(looks at the form. There is no box for that.) Coo.', "That isn't one of the boxes."),
      line('quill.5', null, '(He stamps the board: WITNESSED.)'),
    ],
    onLose: [coo('quill.lose', 'Quill', '(stamps the result) Coo.', 'Certified. A true copy.')],
    onWin: [coo('quill.win', 'Quill', "(stamps Viktor's score sheet: FINAL) Coo.", "No appeals. I've checked.")],
  },
  {
    id: 'npc:doug', name: 'Doug', who: 'Three pigeons in a trench coat and a hat, presenting as one tall man called Doug. Everyone calls him Doug and asks after his wife.', bot: 'pigeon', depth: 2, slip: 0.1,
    cards: [MODIFIER_IDS.threeKings, MODIFIER_IDS.sus], gimmick: 'A King, a Queen and a Royal Guard. One of his pieces is not what it looks like.',
    intro: [
      line('doug.1', null, 'A tall figure in a trench coat and a hat. Three beaks show above the collar. One of them is eating a chip.'),
      coo('doug.2', 'Doug', '(middle) Coo. (top) Coo. (bottom, muffled) Coo.', 'Doug. Doug. Doug.'),
      line('doug.3', 'Bread seller', "(passing) Evening, Doug. How's the wife?"),
      coo('doug.4', 'Doug', 'Coo.', 'Very well, thank you.'),
      viktor('doug.5', 'That is three pigeons.', 'Coo coo.', 'Your wife is a staircase.'),
      jarred('doug.6', 'Doug', '(the coat sways. The beaks confer.) Coo?', 'Doug?'),
    ],
    onLose: [coo('doug.lose', 'Doug', '(the coat argues with itself. The hat falls off. Someone puts it back.) Coo. Coo. Coo.', 'Good game. Good game. Good game.')],
    onWin: [coo('doug.win', 'Doug', '(all three, in harmony) Coo.', 'Doug.')],
  },
  {
    id: 'npc:ruy-lopeck', name: 'Ruy Lopeck', who: 'Coos only in chess notation. All of it: greetings, feelings, the weather.', bot: 'pigeon', depth: 2, slip: 0.14,
    // 8 Dec 2026: 14% slips (was 5%). Hopscotch keeping the rook made him about 18 points harder (balance-report.md).
    cards: [MODIFIER_IDS.hopscotch, MODIFIER_IDS.bankedEnPassant, MODIFIER_IDS.pokerFace], gimmick: 'His pawns hop. He loves en passant. Your log does not say which of his pieces moved.',
    intro: [
      coo('ruy.1', 'Ruy Lopeck', 'Coo. Coo.', '1. e4.'),
      viktor('ruy.2', 'Good evening, then.', 'Coo.', 'My knees are in the post.'),
      jarred('ruy.3', 'Ruy Lopeck', '(a long look) Coo?!', '1... e5?!'),
    ],
    onLose: [coo('ruy.lose', 'Ruy Lopeck', 'Coo. (a long pause) Coo.', '1-0. (a long pause) Resigns.')],
    onWin: [coo('ruy.win', 'Ruy Lopeck', 'Coo coo coo.', '0-1. Qxh7#.')],
  },
  {
    id: 'npc:geraldine', name: 'Geraldine', who: "Gerald's mother. Same expression. Has opinions about Viktor's posture.", bot: 'pigeon', depth: 2, slip: 0.1,
    cards: [MODIFIER_IDS.hatofulGambit, MODIFIER_IDS.gerald, MODIFIER_IDS.monumentToGerald], quirk: 'quirk:hatoful_lone_bird', quirkRules: 2, gimmick: 'A pigeon hops onto your pieces, another sits on one, and a statue of Gerald stands in the way.',
    intro: [
      line('geraldine.1', null, "A large pigeon with Gerald's exact expression. She looks at Viktor's posture."),
      coo('geraldine.2', 'Geraldine', 'Coo.', 'Shoulders back, dear.'),
      coo('geraldine.3', 'Geraldine', 'Coo coo.', 'Gerald thinks very highly of you.'),
      viktor('geraldine.4', 'Gerald has never made a sound.', 'Coo?', 'Gerald is my favourite lamp.'),
      jarred('geraldine.5', 'Geraldine', '(looks at him for a long time) Coo.', '...Lovely, dear.'),
    ],
    onLose: [coo('geraldine.lose', 'Geraldine', "(sits on Viktor's King's square after the game. It is allowed now.) Coo.", 'Well played. Sit up straight.')],
    onWin: [line('geraldine.win.1', null, '(Geraldine sits on Viktor.)'), coo('geraldine.win.2', 'Geraldine', 'Coo.', 'There.')],
  },
  {
    id: 'npc:nimbus-pluvial', name: 'Nimbus Pluvial, the Weatherpigeon', short: 'Nimbus', who: 'Presents the Sanctum weather in front of a map of the Sanctum. Indoors. Forecasts bread, wind and Geralds.', bot: 'pigeon', depth: 2, slip: 0.1,
    cards: [MODIFIER_IDS.winterIsComing, MODIFIER_IDS.stormClosesIn, MODIFIER_IDS.crystalBall], gimmick: 'Winter freezes squares, the storm closes the board in, and he sees it all coming.',
    intro: [
      coo('nimbus.1', 'Nimbus', '(to a camera that is not there) Coo, coo-coo. Coo.', "And over the board tonight, a cold front from the north. Pressure building on the king's side. Back to you, Grandmaster."),
      viktor('nimbus.2', 'There is no camera.', 'Coo.', 'Thank you. I am also weather.'),
      jarred('nimbus.3', 'Nimbus', '(a professional pause) Coo.', "We'll... go to the next item."),
    ],
    onLose: [coo('nimbus.lose', 'Nimbus', 'Coo.', 'Unseasonal. Back to the studio.')],
    onWin: [coo('nimbus.win', 'Nimbus', 'Coo.', 'As forecast.')],
  },
  {
    id: 'npc:feral-choir', name: 'The Feral Choir', short: 'Choir', who: 'Six pigeons who sing one note in harmony and move as a section.', bot: 'pigeon', depth: 2, slip: 0.1,
    cards: [MODIFIER_IDS.twinTelepathy, MODIFIER_IDS.crabRave, MODIFIER_IDS.runForrestRun], gimmick: 'Two pieces move as one, pawns step sideways, and the King runs.',
    loadoutV1: { cards: [MODIFIER_IDS.twinTelepathy, MODIFIER_IDS.crabRave, MODIFIER_IDS.gottaGoFast], gimmick: 'Two pieces move as one, pawns step sideways, and someone moves twice.' },
    intro: [
      line('choir.1', null, 'Six pigeons in robes. One note.'),
      coo('choir.2', 'Choir', 'Coooooooo.', 'Coooooooo.'),
      viktor('choir.3', 'Which of them is playing?', 'Coo.', 'One ticket for the soprano, please.'),
      jarred('choir.4', 'Choir', '(the section stops. All six look at him.) Coo.', 'We play as a section, sir. Tickets are at the door.'),
    ],
    onLose: [line('choir.lose', null, '(a sad minor chord)')],
    onWin: [line('choir.win', null, '(a major chord, held far too long)')],
  },
  {
    id: 'npc:hildegard-plume', name: 'Dr. Hildegard Plume, Psychoanalyst', short: 'Dr. Plume', who: 'Brings a small couch to the board. Her own pieces are in therapy.', bot: 'pigeon', depth: 2, slip: 0.05,
    cards: [MODIFIER_IDS.slayQueen, MODIFIER_IDS.mainCharacterSyndrome, MODIFIER_IDS.imposterSyndrome], gimmick: 'Her Queen is very strong and very needy.',
    intro: [
      line('plume.1', null, 'She sets down a small couch beside the board.'),
      coo('plume.2', 'Dr. Plume', 'Coo. Coo.', 'Please, lie down. Tell me about the pigeons.'),
      viktor('plume.3', 'I would rather play.', 'Coo.', 'My mother was a cupboard.'),
      jarred('plume.4', 'Dr. Plume', '(writes for a long time) Coo.', 'Go on.'),
      coo('plume.5', 'Dr. Plume', 'Coo coo.', 'My Queen will be joining us. She is working through some things.'),
    ],
    onLose: [coo('plume.lose', 'Dr. Plume', 'Coo.', "Good. Good. That's real progress. Same time next week.")],
    onWin: [coo('plume.win', 'Dr. Plume', 'Coo?', 'And how does that make you feel?')],
  },
  {
    id: 'npc:sid', name: 'Sid', who: 'A pigeon who is a seagull. Paper beak, painted yellow. Everyone respects this.', bot: 'pigeon', depth: 2, slip: 0.05,
    cards: [MODIFIER_IDS.everyoneHasAPrice, MODIFIER_IDS.yeet, MODIFIER_IDS.mine], quirk: 'quirk:yeet_long_throw', gimmick: 'He buys your pawns, shoves your pieces and drags pawns back. His own too.',
    intro: [
      line('sid.1', null, 'A pigeon lands at the board. He wears a paper beak, painted yellow.'),
      coo('sid.2', 'Sid', 'COO.', 'MINE.'),
      coo('sid.3', 'Pigeon', '(passing) Coo.', "That's Sid. He's a seagull."),
      viktor('sid.4', 'He is a pigeon in a paper beak.', 'Coo.', 'I am also a seagull.'),
      jarred('sid.5', 'Sid', '(stares. Slowly lowers the paper beak.) Coo?', "You can't both be the seagull."),
      coo('sid.6', 'Sid', 'COO.', 'MINE.'),
    ],
    onLose: [line('sid.lose', null, '(Sid shrieks "COO" once and leaves through a window, taking a chip on the way out.)')],
    onWin: [coo('sid.win', 'Sid', '(takes the board) COO.', 'MINE.')],
  },
  {
    id: 'npc:margaret-sanctum', name: 'Margaret', who: 'She makes no sound. She never has. Wren sits in the front row. 1,400, and better than last time.', bot: 'pigeon', depth: 2, slip: 0,
    cards: [MODIFIER_IDS.hatofulGambit, MODIFIER_IDS.didIDoThat], gimmick: 'She hops onto your pieces and can push a piece by accident.',
    intro: [
      line('margaret5.1', null, 'Margaret sits at the board. She has her name tag. Wren sits in the front row, hands under their legs, vibrating.'),
      line('margaret5.2', 'Wren', "I'm not ALLOWED to help. Margaret said."),
      line('margaret5.3', 'Viktor', 'Wren. The pigeons here coo at me. Constantly.'),
      line('margaret5.4', 'Wren', 'Yeah. (a pause) Margaret doesn\'t like to.'),
      line('margaret5.5', 'Margaret', '(straightens her name tag. Makes the first move. It is a very good move.)'),
      line('margaret5.6', 'Wren', "She's been practising!"),
    ],
    onLose: [line('margaret5.lose.1', 'Margaret', "(walks round the board, stands next to Viktor's King, as before)"), line('margaret5.lose.2', 'Wren', 'She still likes you!')],
    onWin: [line('margaret5.win.1', 'Margaret', '(bows, very slightly)'), line('margaret5.win.2', 'Wren', 'MARGARET!'), line('margaret5.win.3', null, '(It is the loudest anyone has ever said anything in the Sanctum.)')],
  },
  {
    id: WAS_THERE_ID, name: 'The Pigeon Who Was There', short: 'The Pigeon', who: "One bent feather. Carries a folded score sheet. Claims to have been Viktor's real World Championship opponent. Makes no sound; taps the sheet.", bot: 'pigeon', depth: 2, slip: 0.05,
    cards: [MODIFIER_IDS.slayQueen, MODIFIER_IDS.everyoneHasAPrice, MODIFIER_IDS.youDied], gimmick: "It plays Viktor's own World Championship game back at him. Win: the Ballot Box relic.",
    // 8 Dec 2026: Everyone Has A Price for Moneyball. The manager approved Moneyball at 6 in the pending Phase 1
    // balance change, which would put the old loadout at 9; swapped now so it stays at 8 either way. Older runs keep Moneyball.
    before: { cards: [MODIFIER_IDS.slayQueen, MODIFIER_IDS.moneyball, MODIFIER_IDS.youDied], gimmick: "It plays Viktor's own World Championship game back at him. Win: the Ballot Box relic." },
    intro: [
      line('there.1', null, "The scruffy pigeon with the bent feather. It sets the pieces up in the exact position of Viktor's last World Championship game, move 41."),
      line('there.2', 'Viktor', '(to himself) ...How does it know this position.'),
      line('there.3', 'The Pigeon Who Was There', '(taps the square where it landed, that day)'),
      line('there.4', 'Viktor', '(to himself) Every pigeon here coos. This one does not.'),
      line('there.5', 'The Pigeon Who Was There', '(taps the square again)'),
    ],
    onLose: [line('there.lose', 'The Pigeon Who Was There', '(taps the sheet. Folds it. Gives it to Viktor.)')],
    onWin: [line('there.win', 'The Pigeon Who Was There', "(plays move 41 again. Viktor's move. It was a mistake then too.)")],
  },
  {
    // The stronger shared search made him unbeatable here (0 of 116 test games). Depth 4 with a
    // seeded 28% slip gives the decent-player proxy about 37% (docs/balance-report.md).
    id: MAGNUS_ID, name: 'Magnus Carl-seed', short: 'Magnus', who: 'Gatekeeper of the Bell Chamber. Refuses all bread that is not artisanal. Has never once looked surprised.', bot: 'magnus', depth: MAGNUS_GATE_DEPTH, slip: MAGNUS_GATE_SLIP,
    cards: [MODIFIER_IDS.noFlyZone, MODIFIER_IDS.bulletTime, MODIFIER_IDS.theBodyguard], gimmick: 'The gatekeeper, on the Magnus bot. He closes a line by decree, moves twice, and guards his King. Pays 2 extra Prestige.',
    // Loadouts 3 (8 Dec 2026): no bot can press Ctrl+Z, so he brings I Hereby Declare (same 4 points, still 11). Earlier runs keep Ctrl+Z.
    loadoutV2: { cards: [MODIFIER_IDS.ctrlZ, MODIFIER_IDS.bulletTime, MODIFIER_IDS.theBodyguard], gimmick: 'The gatekeeper, on the Magnus bot. He can undo a move, move twice, and guard his King. Pays 2 extra Prestige.' },
    intro: [
      line('magnus.1', null, 'The bell chamber. A large pigeon in a cravat sits beside a plate of sourdough. He has not touched it. It is not artisanal enough.'),
      coo('magnus.2', 'Magnus', 'Coo.', 'Crumb.'),
      viktor('magnus.3', 'Carl-seed. Of course he is a pigeon.', 'Coo.', 'I am a small boat.'),
      jarred('magnus.4', 'Magnus', '(looks at Viktor. Does not look surprised.) Coo.', 'No.'),
    ],
    onLose: [coo('magnus.lose', 'Magnus', '(for the first time in his life, looks very slightly surprised) Coo.', 'Hm.')],
    onWin: [coo('magnus.win', 'Magnus', '(eats one crumb of the sourdough. Puts the rest back.) Coo.', 'Adequate.')],
  },
  {
    id: 'npc:flock', name: 'The Flock', short: 'The Flock', who: 'Twelve pigeons on twelve perches, voting on every move. They landed on your board at the World Championship. They did not mean anything by it. It was a public place.', bot: 'pigeon', depth: 2, slip: FLOCK_TUNING.slip,
    cards: flockCards().map(p => p.id), gimmick: 'The Vote: the bloc with the most pigeons left leads and decides how the Flock plays. Every few rounds it tables a Motion, a full round ahead. Capture a bloc\'s pigeons to change who leads. The Birds land every few rounds.',
    intro: [
      line('flock.1', null, 'The top of the tower. A stone floor with a chessboard set into it. Behind Black\'s side, twelve perches in a grid. Twelve pigeons. Eleven wear badges. One sits a little apart.'),
      coo('flock.2', 'Verger Pidgely', '(at the door, quietly) Coo.', "Members speak only in Coo in the chamber, sir. Standing order. You may speak freely. You're a witness."),
      coo('flock.3', 'Beakonsfield', '(bangs a tiny gavel) Coo. Coo.', 'Order. Order.'),
      viktor('flock.4', 'It was them. At the Championship. All of them.', 'Coo.', 'I have brought you a small piano.'),
      coo('flock.5', 'The Flock', 'Coo.', 'Coo.'),
      jarred('flock.6', 'Beakonsfield', '(lowers the gavel) Coo?', '...Order?'),
      line('flock.7', 'Gerald', '(abstains)'),
      line('flock.8', 'Viktor', '(to himself) Eleven years. I was never wrong about a move. And then they landed, and I was.'),
      coo('flock.9', 'The Flock', '(a long, gentle) Coo.', 'Coo.'),
      line('flock.10', 'Viktor', '(to himself) ...That was not an apology.'),
      coo('flock.11', 'Beakonsfield', 'Coo.', 'Order.'),
      line('flock.12', 'Viktor', '(to himself) Very well. (he sits. He has stopped asking.)'),
    ],
    onLose: [
      line('flock.lose.1', null, 'Checkmate. Gerald looks at his position. Gerald looks at Viktor.'),
      coo('flock.lose.2', 'Beakonsfield', '(bangs the gavel) Coo.', 'Order.'),
      line('flock.lose.2b', null, "(A vote is called: that Viktor Crumb's title be restored.)"),
      line('flock.lose.3', null, 'The tally: even. Every eye turns to Gerald.'),
      line('flock.lose.4', 'Gerald', '(abstains)'),
      line('flock.lose.5', 'Viktor', '(to himself) Of course.'),
      line('flock.lose.6', null, 'A grey pigeon lands on the last empty perch. A small name tag: MARGARET, 1,400.'),
      line('flock.lose.7', 'Viktor', '(to himself) She is not a member.'),
      coo('flock.lose.8', 'Beakonsfield', 'Coo. (she is now)', 'Order.'),
      line('flock.lose.9', 'Margaret', '(votes yes)'),
      line('flock.lose.10', null, 'Carried. Three thousand pigeons in the tower say one word, together.'),
      coo('flock.lose.11', 'The Flock', 'Coo.', 'Coo.'),
      { id: 'flock.lose.12', speaker: 'Viktor', text: '(a long pause) ...Coo.', sub: '(a long pause) ...Coo. [Thank you.]' },
      line('flock.lose.13', null, 'He has never said it to a pigeon before.'),
      { ...line('flock.lose.14', null, '(For once, every pigeon in the room understood him.)'), subsOnly: true },
      line('flock.lose.15', null, 'Downstairs, Mrs. Dumpling turns the sign on the Bread Stall: CLOSED (CHAMPION). The bread seller nods as if this happens every year.'),
    ],
    onWin: [
      coo('flock.win.1', 'Beakonsfield', 'Coo.', 'Order.'),
      line('flock.win.1b', null, '(A vote is called: that Viktor try again.)'),
      coo('flock.win.2', 'The Flock', 'Coo.', 'Carried.'),
      line('flock.win.3', 'Gerald', '(abstains)'),
      { ...line('flock.win.4', 'Viktor', '...Coo.'), sub: '...Coo. [My shoes are in the minutes.]', variant: '51+' },
    ],
  },
  // Old Friends (floor 12): the earlier bosses' pigeons, no boss mechanic, the boss's fixed cards, no slips.
  {
    id: 'npc:margaret-old-friends', name: 'Margaret', who: "Wren's pigeon. Wren is in the front row, just here for support.", bot: 'pigeon', depth: 2, slip: 0,
    cards: real(prodigyCards()), gimmick: 'Old Friends: no boss rules, only chess and her hops. Win to recover Composure.',
    intro: [
      line('of.margaret.1', 'Wren', "Margaret's playing on her own today. I'm just here for support."),
      line('of.margaret.2', 'Margaret', '(adjusts name tag)'),
      line('of.margaret.3', 'Viktor', 'Your pigeon is going to play me.'),
      line('of.margaret.4', 'Wren', "Well, yes. It's the Sanctum."),
    ],
    onLose: [line('of.margaret.lose', 'Margaret', "(stands next to Viktor's King, as always)")],
    onWin: [line('of.margaret.win', 'Wren', 'She practised. I told you.')],
  },
  {
    id: 'npc:folio-old-friends', name: 'Folio', who: "The Archivist's pigeon. The Archivist watches from the front row.", bot: 'pigeon', depth: 2, slip: 0,
    cards: real(archivistCards()), gimmick: 'Old Friends: no boss rules, only chess and his cards. Win to recover Composure.',
    intro: [
      line('of.folio.1', 'Archivist', "Folio wanted a game. I've left the book downstairs. I'm told it's good for both of us."),
      line('of.folio.2', 'Folio', '(closes a book that is not there)'),
      line('of.folio.3', 'Viktor', 'Your pigeon is going to play me.'),
      line('of.folio.4', 'Archivist', "Well, yes. It's the Sanctum."),
    ],
    onLose: [line('of.folio.lose', 'Folio', '(writes it down, in a book that is not there)')],
    onWin: [line('of.folio.win', 'Archivist', 'He will want that recorded.')],
  },
  {
    id: 'npc:basil-old-friends', name: 'Basil', who: "The Groundskeeper's pigeon. Plays from his flowerpot. The Groundskeeper carried it up.", bot: 'pigeon', depth: 2, slip: 0,
    cards: real(groundskeeperCards()), gimmick: 'Old Friends: no boss rules, only chess and his cards. Win to recover Composure.',
    intro: [
      line('of.basil.1', 'Groundskeeper', "Basil won't leave the pot, so I've carried it up. Mind the stairs, he gets dizzy."),
      line('of.basil.2', 'Basil', '(shifts in the flowerpot)'),
      line('of.basil.3', 'Viktor', 'Your pigeon is going to play me.'),
      line('of.basil.4', 'Groundskeeper', "Well, yes. It's the Sanctum."),
    ],
    onLose: [line('of.basil.lose', 'Basil', '(settles deeper into the pot)')],
    onWin: [line('of.basil.win', 'Groundskeeper', "He'll want watering after that.")],
  },
  {
    id: 'npc:envoy-old-friends', name: 'Envoy', who: "The Diplomat's pigeon, with the tiny briefcase. The Diplomat watches from the front row.", bot: 'pigeon', depth: 2, slip: 0,
    cards: real(diplomatCards()), gimmick: 'Old Friends: no boss rules, only chess and his cards. Win to recover Composure.',
    intro: [
      line('of.envoy.1', 'Diplomat', 'Envoy asked to represent us today. I have every confidence.'),
      line('of.envoy.2', 'Envoy', '(opens the tiny briefcase. It contains a smaller chessboard.)'),
      line('of.envoy.3', 'Viktor', 'Your pigeon is going to play me.'),
      line('of.envoy.4', 'Diplomat', "Well, yes. It's the Sanctum."),
    ],
    onLose: [line('of.envoy.lose', 'Envoy', '(closes the briefcase. Bows.)')],
    onWin: [line('of.envoy.win', 'Diplomat', 'Noted.')],
  },
];

/** The epilogue after the first Flock win (tower-5.md section 10). */
export const TOWER_5_EPILOGUE: readonly StoryLine[] = [
  line('t5.epilogue.1', null, 'The park, a week later. The cooing board on a stone table. Wren on one side. Viktor on the other. Margaret on the board.'),
  line('t5.epilogue.2', 'Wren', "Is it true you're the world champion again?"),
  line('t5.epilogue.3', 'Viktor', 'It is true.'),
  line('t5.epilogue.4', 'Wren', 'What are you going to do now?'),
  line('t5.epilogue.5', 'Viktor', 'Play chess. (moves a pawn. Wings, somewhere above. He nods at Margaret: her move.)'),
  line('t5.epilogue.6', 'Margaret', '(moves a rook. It is not her turn.)'),
  line('t5.epilogue.7', 'Viktor', '(does not object)'),
  line('t5.epilogue.8', null, 'A pigeon lands on the bench beside him.'),
  coo('t5.epilogue.9', 'Pigeon', 'Coo.', 'Morning, Champion.'),
  { id: 't5.epilogue.10', speaker: 'Viktor', text: '(does not look up) Coo.', sub: '(does not look up) Coo. [Morning.]' },
];

/** Lines when Viktor reaches Tower 5 (tower-5.md section 10). */
export const TOWER_5_ARRIVAL: readonly StoryLine[] = [
  line('t5.arrive.1', null, 'The cathedral in the city square. Pigeons on every ledge, every statue, every step. All of them turn to look at Viktor at the same moment.'),
  coo('t5.arrive.2', 'Pigeon', '(on the steps) Coo.', 'Evening.'),
  line('t5.arrive.3', null, '(Viktor stops.)'),
  line('t5.arrive.4', 'Bread seller', "You'll want a bag, love. They don't let you up without one."),
  line('t5.arrive.5', 'Viktor', 'That pigeon said something to me.'),
  line('t5.arrive.6', 'Bread seller', 'Well, it is evening.'),
];

/** Lines when a Tower 5 run ends before the boss. */
export const TOWER_5_RUN_END: readonly StoryLine[] = [
  line('t5.runend.1', 'Bread seller', 'Back down already, love? Take a bag for next time.'),
  line('t5.runend.2', 'Viktor', '(takes a bag)'),
];

/**
 * Viktor's floor asides (tower-5.md section 10): one line per floor, shown on
 * the map as he arrives. He says them to himself, so they never coo.
 */
export const TOWER_5_FLOOR_ASIDES: Readonly<Record<number, readonly StoryLine[]>> = {
  1: [line('t5.aside.1', 'Viktor', 'The pigeons are wearing hats. That is fine. It is a cathedral.')],
  2: [line('t5.aside.2', 'Viktor', 'A pigeon checked my ticket. I will not mention it.')],
  3: [line('t5.aside.3', 'Viktor', 'A pigeon held a door for me. I said thank you. It said "coo". I do not know why I said thank you.')],
  4: [line('t5.aside.4', 'Viktor', 'The bakery is run by a pigeon. The woman works for her. She seems happy.')],
  5: [line('t5.aside.5', 'Viktor', 'There is a notice board. The notices are for pigeons. One of them is about me.')],
  6: [line('t5.aside.6', 'Viktor', 'I asked a man on the stairs whether he had noticed the pigeons. He asked which ones.')],
  7: [line('t5.aside.7', 'Viktor', 'The vicar is a pigeon. The congregation is pigeons. I am in the wrong pew.')],
  8: [line('t5.aside.8', 'Viktor', 'The bell ringer is a pigeon. He uses his whole body. It is very moving.')],
  9: [line('t5.aside.9', 'Viktor', 'I have started nodding back at them.')],
  10: [line('t5.aside.10', 'Viktor', 'I now hold a permit issued by a pigeon. It is laminated.')],
  11: [line('t5.aside.11', 'Viktor', 'The bread seller asked if I was eating properly. A pigeon cooed for me. She agreed with it.')],
  12: [line('t5.aside.12', 'Viktor', 'Old friends. Their pigeons will play. The people have come to watch. Naturally.')],
  13: [
    line('t5.aside.13', 'Viktor', 'Nobody else finds this strange. I have checked. I have checked with everyone.'),
    { ...line('t5.aside.13.mad', 'Viktor', 'Nobody else finds this strange. Perhaps I am the strange one.'), variant: '51+' },
  ],
  14: [line('t5.aside.14', 'Viktor', 'If one more pigeon offers me a programme, I will take it. I will read it. I am so tired.')],
  15: [line('t5.aside.15', 'Viktor', 'Very well.')],
};

/** Asides for the floors the longer map adds (after floor 8), in order. */
export const TOWER_5_LONG_ASIDES: readonly (readonly StoryLine[])[] = [
  [line('t5.aside.long.1', 'Viktor', 'More stairs. The pigeons take the lift. There is a lift.')],
  [line('t5.aside.long.2', 'Viktor', 'A pigeon is selling postcards of the view. The view is of me.')],
  [line('t5.aside.long.3', 'Viktor', 'I have stopped counting the floors. A pigeon counts them for me, out loud.')],
];

/** Viktor's aside for a floor, on the short or the long map. */
export function tower5FloorAside(floor: number, long: boolean): readonly StoryLine[] | undefined {
  if (!long) return TOWER_5_FLOOR_ASIDES[floor];
  const short = shortFloor(5, floor);
  return short === null ? TOWER_5_LONG_ASIDES[floor - longFloor(5, 8) - 1] : TOWER_5_FLOOR_ASIDES[short];
}

/** The Bread Stall's lines, one per visit by seed (tower-5.md section 6). */
export const BREAD_STALL_LINES: readonly (readonly StoryLine[])[] = [
  [coo('stall.1', 'Mrs. Dumpling', 'Coo.', 'You look peaky, love. Have a roll.')],
  [coo('stall.2', 'Mrs. Dumpling', 'Coo coo.', "We don't usually get your sort up this far. No offence.")],
  [
    line('stall.3.1', 'Viktor', '(to the bread seller) Your employer is a pigeon.'),
    coo('stall.3.2', 'Mrs. Dumpling', 'Coo.', 'Since 1974, love.'),
    line('stall.3.3', 'Bread seller', 'Best rolls in the square.'),
  ],
];

const BY_ID = new Map<string, StoryNpc>(TOWER_5_NPCS.map(npc => [npc.id, npc]));

export function tower5Npc(id: string): StoryNpc | undefined {
  return BY_ID.get(id);
}

/** Later Match nodes: floor 1's two are not met again. Each from its floor (tower-5.md section 4). */
const MATCH_POOL: readonly (readonly [string, number])[] = [
  ['npc:ambrose-quill', 2],
  ['npc:doug', 2],
  ['npc:ruy-lopeck', 3],
  ['npc:geraldine', 3],
  ['npc:nimbus-pluvial', 3],
  ['npc:feral-choir', 4],
  ['npc:hildegard-plume', 5],
];
const TOUGH_POOL = ['npc:sid', 'npc:margaret-sanctum'] as const;
const OLD_FRIENDS_POOL = ['npc:margaret-old-friends', 'npc:folio-old-friends', 'npc:basil-old-friends', 'npc:envoy-old-friends'] as const;

function hash(seed: number, text: string): number {
  let h = seed | 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x5bd1e995) >>> 0;
  return h >>> 0;
}

/** Ids in a seeded order. */
function seeded(seed: number, key: string, ids: readonly string[]): string[] {
  return [...ids].sort((a, b) => hash(seed, `${key}:${a}`) - hash(seed, `${key}:${b}`) || a.localeCompare(b));
}

/**
 * Who Viktor meets at every Tower 5 match node, by node id. Each opponent
 * appears at most once per map while the pool lasts (tower-5.md section 3).
 * Old Friends nodes get distinct bosses' pigeons; Margaret is never both an
 * Old Friends node and a Tough Match on one map.
 */
export function tower5Opponents(map: Pick<RunMap, 'floors'>, seed: number): Map<string, string> {
  const out = new Map<string, string>();
  const nodes = map.floors.flat();
  const friendNodes = nodes.filter(n => n.content === OLD_FRIENDS);
  const friends = seeded(seed, 'old-friends', OLD_FRIENDS_POOL);
  friendNodes.forEach((n, i) => out.set(n.id, friends[i % friends.length]));
  const margaretIsFriend = [...out.values()].includes('npc:margaret-old-friends');
  const used = new Set<string>();
  const toughs = TOUGH_POOL.filter(id => !(margaretIsFriend && id === 'npc:margaret-sanctum'));
  for (const node of nodes) {
    if (node.content || (node.type !== 'match' && node.type !== 'tough')) continue;
    const pool = node.type === 'tough' ? [...toughs] : MATCH_POOL.filter(([, floor]) => floor <= node.floor).map(([id]) => id);
    const order = seeded(seed, node.id, pool);
    // A Tough node with both tough pigeons met takes an unmet Match pigeon first.
    const spare = node.type === 'tough' ? seeded(seed, node.id, MATCH_POOL.filter(([, floor]) => floor <= node.floor).map(([id]) => id)) : [];
    const pick = order.find(id => !used.has(id)) ?? spare.find(id => !used.has(id)) ?? order[0];
    used.add(pick);
    out.set(node.id, pick);
  }
  return out;
}

/** Whether Margaret plays Viktor somewhere on this map (A Letter from Wren is then not drawn). */
export function margaretOnMap(map: Pick<RunMap, 'floors'>, seed: number): boolean {
  return [...tower5Opponents(map, seed).values()].some(id => id === 'npc:margaret-sanctum' || id === 'npc:margaret-old-friends');
}

/** Who Viktor plays at a Tower 5 match node. The boss comes with the Flock. */
export function tower5Opponent(node: Pick<MapNode, 'id' | 'type' | 'content'>, seed: number, map: Pick<RunMap, 'floors'>): StoryNpc | null {
  if (node.type === 'boss') return BY_ID.get('npc:flock') ?? null;
  if (node.content && BY_ID.has(node.content)) return BY_ID.get(node.content)!;
  const id = tower5Opponents(map, seed).get(node.id);
  return id ? BY_ID.get(id) ?? null : null;
}

/** An Old Friends opponent (tower-5.md section 4). */
export function isOldFriend(npcId: string): boolean {
  return (OLD_FRIENDS_POOL as readonly string[]).includes(npcId);
}

/** Pigeon cards for the Stale Baguette (tower-5.md section 7). */
export const PIGEON_CARDS: readonly string[] = [MODIFIER_IDS.theBirds, MODIFIER_IDS.gerald, MODIFIER_IDS.hatofulGambit, MODIFIER_IDS.monumentToGerald, MODIFIER_IDS.hatchery];
export const STALE_BAGUETTE_FEATHERS = 5;
export const STALE_BAGUETTE_MAX = 20;

/** Tower 5's tips (tower-5.md section 12), shown on the first Tower 5 run. */
export const TOWER_5_TIPS = {
  start: 'Tower 5 offers every card. Your cap of 2 per category still holds.',
  oldFriends: 'Old Friends: the earlier bosses\' pigeons, no boss rules, only chess. Win to recover Composure.',
  boss: 'The Flock votes. The bloc with the most pigeons on the board leads, and decides how they play. Capture a bloc\'s pigeons to change who leads.',
  motion: 'A Motion from the leading bloc. It starts after one full round.',
  wiped: 'A whole bloc is gone. The Sitting moves on.',
  fullFlock: 'Full Flock. While Madness is 100, the flock descends in every match. Remove curses to calm it.',
} as const;
