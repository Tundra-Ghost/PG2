import { MODIFIER_IDS } from '../modifiers/ids';
import type { StoryEvent } from './events';
import { SHORTCUT_FLAG } from './tower3Events';
import { SCOUT_TWO_FLAG } from './tower4Events';

/**
 * Tower 5 Flock Events (tower-5.md section 5). Lines live in TOWER_5_TEXT.
 * Pigeons only coo (owner decision, issue #298). With Subtitles on in Settings,
 * TOWER_5_SUBS replaces a line: the coos get their meaning in brackets, and
 * Viktor coos back. He does not speak pigeon, so his subtitles are nonsense.
 */

/** Fixed on floor 2 of the first Tower 5 run. */
export const BREAD_AT_DOOR_EVENT: StoryEvent = {
  id: 'bread-at-the-door',
  scene: 't5.event.door.scene',
  choices: [
    { id: 'feed', text: 't5.event.door.feed', reply: 't5.event.door.feed.reply', effects: [{ t: 'feathers', n: -10 }, { t: 'composure', n: 1 }, { t: 'gainCard', id: MODIFIER_IDS.monumentToGerald }] },
    { id: 'keep', text: 't5.event.door.keep', reply: 't5.event.door.keep.reply', effects: [{ t: 'feathers', n: -10 }, { t: 'gainRelic', id: 'stale-baguette' }] },
    { id: 'walk', text: 't5.event.door.walk', reply: 't5.event.door.walk.reply', effects: [{ t: 'feathers', n: 10 }] },
  ],
};

/** Set by The Pigeon Who Was There, "Play it": the next match or event node is a Tough Match against it. */
export const WAS_THERE_FLAG = 'pigeon-was-there';
/** Set when Margaret is an opponent on this map (A Letter from Wren is then never drawn). */
export const MARGARET_ON_MAP_FLAG = 'margaret-on-map';
/** Set by the Crypt of Lost Bread's very old roll: one extra Trinket drop roll at run end. */
export const CRYPT_ROLL_FLAG = 'crypt-roll';

export const TOWER_5_EVENTS: readonly StoryEvent[] = [
  {
    id: 'department-of-perches',
    scene: 't5.event.perches.scene',
    floors: [5, 10],
    choices: [
      { id: 'form', text: 't5.event.perches.form', reply: 't5.event.perches.form.reply', effects: [{ t: 'feathers', n: -15 }, { t: 'gainRelic', id: 'pigeon-whistle' }] },
      { id: 'manager', text: 't5.event.perches.manager', reply: 't5.event.perches.manager.reply', effects: [{ t: 'feathers', n: 20 }, { t: 'gainCard', id: MODIFIER_IDS.caseOfTheMondays }] },
      { id: 'climb', text: 't5.event.perches.climb', reply: 't5.event.perches.climb.reply', effects: [{ t: 'gainTierCard', tiers: ['A'] }, { t: 'composure', n: -1 }] },
    ],
  },
  {
    id: 'the-forecast',
    scene: 't5.event.forecast.scene',
    floors: [2, 13],
    choices: [
      { id: 'trust', text: 't5.event.forecast.trust', reply: 't5.event.forecast.trust.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.crystalBall }, { t: 'gainTimedCard' }] },
      { id: 'long', text: 't5.event.forecast.long', reply: 't5.event.forecast.long.reply', effects: [{ t: 'flag', id: SCOUT_TWO_FLAG }] },
      { id: 'window', text: 't5.event.forecast.window', reply: 't5.event.forecast.window.reply', effects: [{ t: 'feathers', n: 25 }, { t: 'gainCard', id: MODIFIER_IDS.blessYou }] },
    ],
  },
  {
    id: 'the-council-meets',
    scene: 't5.event.council.scene',
    choices: [
      { id: 'yes', text: 't5.event.council.yes', reply: 't5.event.council.yes.reply', effects: [{ t: 'gainTierCard', tiers: ['A', 'S'] }, { t: 'gainRandomCurse', ratings: [1, 2] }] },
      { id: 'no', text: 't5.event.council.no', reply: 't5.event.council.no.reply', effects: [{ t: 'feathers', n: 25 }] },
      { id: 'abstain', text: 't5.event.council.abstain', reply: 't5.event.council.abstain.reply', effects: [{ t: 'composure', n: 1 }] },
    ],
  },
  {
    id: 'a-breadcrumb-trail',
    scene: 't5.event.trail.scene',
    choices: [
      { id: 'follow', text: 't5.event.trail.follow', reply: 't5.event.trail.follow.reply', effects: [{ t: 'flag', id: SHORTCUT_FLAG }, { t: 'gainRandomRelic' }, { t: 'composure', n: -1 }] },
      { id: 'eat', text: 't5.event.trail.eat', reply: 't5.event.trail.eat.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.lunchBreak }, { t: 'feathers', n: 30 }] },
      { id: 'sweep', text: 't5.event.trail.sweep', reply: 't5.event.trail.sweep.reply', effects: [{ t: 'removeCurse' }], condition: { t: 'hasCurse' } },
    ],
  },
  {
    id: 'crypt-of-lost-bread',
    scene: 't5.event.crypt.scene',
    choices: [
      { id: 'roll', text: 't5.event.crypt.roll', reply: 't5.event.crypt.roll.reply', effects: [{ t: 'flag', id: CRYPT_ROLL_FLAG }, { t: 'gainCard', id: MODIFIER_IDS.rubberBanding }] },
      { id: 'offering', text: 't5.event.crypt.offering', reply: 't5.event.crypt.offering.reply', effects: [{ t: 'feathers', n: -20 }, { t: 'gainRelic', id: 'viktors-old-scoresheet' }] },
      { id: 'leave', text: 't5.event.crypt.leave', reply: 't5.event.crypt.leave.reply', effects: [] },
    ],
  },
  {
    id: 'geralds-family-reunion',
    scene: 't5.event.reunion.scene',
    choices: [
      { id: 'photo', text: 't5.event.reunion.photo', reply: 't5.event.reunion.photo.reply', effects: [{ t: 'composure', n: 1 }] },
      { id: 'find', text: 't5.event.reunion.find', reply: 't5.event.reunion.find.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.gerald }, { t: 'feathers', n: 40 }] },
      { id: 'join', text: 't5.event.reunion.join', reply: 't5.event.reunion.join.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.hatchery }] },
    ],
  },
  {
    id: 'the-choir-loft',
    scene: 't5.event.choir.scene',
    choices: [
      { id: 'join', text: 't5.event.choir.join', reply: 't5.event.choir.join.reply', effects: [{ t: 'composure', n: 1 }, { t: 'gainRelic', id: 'birdseed-pouch' }] },
      { id: 'quiet', text: 't5.event.choir.quiet', reply: 't5.event.choir.quiet.reply', effects: [{ t: 'feathers', n: 20 }] },
      { id: 'conduct', text: 't5.event.choir.conduct', reply: 't5.event.choir.conduct.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.peerPressure }, { t: 'pickCard', tiers: ['S'] }] },
    ],
  },
  {
    id: 'the-pigeon-who-was-there',
    scene: 't5.event.there.scene',
    floors: [9, 11],
    choices: [
      { id: 'play', text: 't5.event.there.play', reply: 't5.event.there.play.reply', effects: [{ t: 'flag', id: WAS_THERE_FLAG }] },
      { id: 'read', text: 't5.event.there.read', reply: 't5.event.there.read.reply', effects: [{ t: 'composure', n: 1 }] },
      { id: 'shoo', text: 't5.event.there.shoo', reply: 't5.event.there.shoo.reply', effects: [{ t: 'feathers', n: 15 }] },
    ],
  },
  {
    id: 'a-letter-from-wren',
    scene: 't5.event.letter.scene',
    unless: MARGARET_ON_MAP_FLAG,
    choices: [
      { id: 'keep', text: 't5.event.letter.keep', reply: 't5.event.letter.keep.reply', effects: [{ t: 'gainRelic', id: 'margarets-feather' }, { t: 'composure', n: 1 }] },
      { id: 'write', text: 't5.event.letter.write', reply: 't5.event.letter.write.reply', effects: [{ t: 'feathers', n: 25 }] },
    ],
  },
];

/** Every Tower 5 event, the fixed Bread at the Door included. */
export const ALL_TOWER_5_EVENTS: readonly StoryEvent[] = [BREAD_AT_DOOR_EVENT, ...TOWER_5_EVENTS];

/** English lines for Tower 5 events, by text id, with Subtitles off: pigeons only coo. */
export const TOWER_5_TEXT: Readonly<Record<string, string>> = {
  't5.event.door.scene': 'At the foot of the tower an old woman sells bags of bread. Beside her, a pigeon in a peaked cap checks tickets. Viktor does not have a ticket. The bread is the ticket.',
  't5.event.door.feed': 'Buy a bag and feed them. Pay 10 Feathers. Gain 1 Composure. Gain Monument To Gerald.',
  't5.event.door.feed.reply': 'Ticket inspector: "Coo." (stands aside) Viktor: (to himself) "It cooed at me. Politely."',
  't5.event.door.keep': 'Buy a bag and keep it. Pay 10 Feathers. Gain the Stale Baguette relic.',
  't5.event.door.keep.reply': 'Ticket inspector: (punches the bag. Hands it back.) "Coo."',
  't5.event.door.walk': 'Walk past. Gain 10 Feathers.',
  't5.event.door.walk.reply': 'Ticket inspector: (writes something down) Bread seller: "He\'s only doing his job, love."',
  't5.event.perches.scene': 'A tiny desk on the landing. Deputy Registrar Wimbleton Coo sits behind it, under a sign: Visitors above this floor must hold Form P-1 (Permit to Climb). There is a queue. It is all pigeons, and Viktor.',
  't5.event.perches.form': 'Fill in the form. Pay 15 Feathers. Gain the Pigeon Whistle relic.',
  't5.event.perches.form.reply': 'Viktor: (to himself, at the box marked Species) "...Other." Registrar: (stamps it) "Coo."',
  't5.event.perches.manager': 'Ask to see the manager. Gain 20 Feathers. Gain Case Of The Mondays (curse 1).',
  't5.event.perches.manager.reply': 'Registrar: (points at its own name badge. Stamps something.) "Coo." (slides over another form)',
  't5.event.perches.climb': 'Climb without one. Gain 1 random Tier A card. Lose 1 Composure.',
  't5.event.perches.climb.reply': 'Registrar: (does not look up) "Coo."',
  't5.event.forecast.scene': 'A pigeon in a sharp suit stands in front of a weather map of the Sanctum. It is indoors. Nimbus Pluvial gestures at a cloud over the choir loft. "Coo, coo-coo. Coo." Viktor: (to himself) "We are inside."',
  't5.event.forecast.trust': "Trust the forecast. Gain Crystal Ball and one random timed-event card, so Crystal Ball always has a partner.",
  't5.event.forecast.trust.reply': 'Nimbus: (points firmly at the cloud) "Coo."',
  't5.event.forecast.long': "Ask for the long-range forecast. The next two matches' opponent cards are shown on the map.",
  't5.event.forecast.long.reply': 'Nimbus: (sweeps a wing across the whole map) "Coo. Coo. Coo."',
  't5.event.forecast.window': 'Open a window. Gain 25 Feathers. Gain Bless You (curse 1).',
  't5.event.forecast.window.reply': 'Nimbus: (holds its hat on) "Coo."',
  't5.event.council.scene': 'A small council of pigeons on a window ledge holds a vote on Viktor. They have an agenda. He is item 4.',
  't5.event.council.yes': 'Vote yes. Gain a random Tier A or S card. Gain a random curse (rating 1 or 2).',
  't5.event.council.yes.reply': 'Chair: "Coo." (bangs a pebble) Viktor: (to himself) "What was the motion?"',
  't5.event.council.no': 'Vote no. Gain 25 Feathers.',
  't5.event.council.no.reply': 'Chair: "Coo." (bangs a pebble) Viktor: (to himself) "What was the motion?"',
  't5.event.council.abstain': 'Abstain. Gain 1 Composure.',
  't5.event.council.abstain.reply': 'Chair: "Coo." Gerald: (from somewhere, approves of this)',
  't5.event.trail.scene': 'A line of breadcrumbs leads into the dark of the crypt. A small sign by the first one reads: Trail maintained by the Sanctum Trails Committee.',
  't5.event.trail.follow': 'Follow it. Your next move may skip a floor to a node the map links to. Gain 1 random Tower 5 relic. Lose 1 Composure.',
  't5.event.trail.follow.reply': 'Viktor: (to himself) "This is a trap." (it is a well-maintained trap)',
  't5.event.trail.eat': 'Eat one. Gain Lunch Break (curse 2). Gain 30 Feathers.',
  't5.event.trail.eat.reply': 'Passing pigeon: (stops. Looks at the gap in the trail. Looks at Viktor.) "Coo."',
  't5.event.trail.sweep': 'Sweep it up. Remove 1 curse.',
  't5.event.trail.sweep.reply': 'Trails Committee: (writes a strongly worded letter)',
  't5.event.crypt.scene': 'Shelves of bread from every century, catalogued. The Archdeacon of Crumbs, a very old pigeon in reading glasses, keeps the index.',
  't5.event.crypt.roll': 'Take a very old roll. Gain one extra Trinket drop roll at the end of the run. Gain Rubber Banding (curse 2).',
  't5.event.crypt.roll.reply': 'Archdeacon: (taps the ledger where Viktor must sign) "Coo."',
  't5.event.crypt.offering': "Leave an offering. Pay 20 Feathers. Gain Viktor's Old Scoresheet relic.",
  't5.event.crypt.offering.reply': 'Archdeacon: (nods, once) "Coo."',
  't5.event.crypt.leave': 'Leave. Nothing happens.',
  't5.event.crypt.leave.reply': 'Archdeacon: (without looking up) "Coo."',
  't5.event.reunion.scene': 'Two hundred pigeons in their best hats. They all look like Gerald. One of them is Gerald. A pigeon with a clipboard hands Viktor a camera, because he has hands.',
  't5.event.reunion.photo': 'Take the photo. Gain 1 Composure.',
  't5.event.reunion.photo.reply': 'Viktor: (raises the camera. Says nothing.) Two hundred Geralds: (do not say anything, perfectly)',
  't5.event.reunion.find': 'Find the real Gerald. Gain Distracted Piece (curse 2) and 40 Feathers.',
  't5.event.reunion.find.reply': 'Gerald: (was standing behind him the whole time)',
  't5.event.reunion.join': 'Get in the photo. Gain Hatchery.',
  't5.event.reunion.join.reply': 'Geraldine: (straightens Viktor\'s tie) "Coo."',
  't5.event.choir.scene': 'The Feral Choir rehearses a hymn. It is one word. The word is "coo". A pigeon with a baton has been rehearsing them since 1802.',
  't5.event.choir.join': 'Join in. Gain 1 Composure. Gain the Birdseed Pouch relic.',
  't5.event.choir.join.reply': 'Viktor: (sings. On key. Nobody expected that.) Choirmaster: (points the baton at the second row) "Coo."',
  't5.event.choir.quiet': 'Ask them to keep it down. Gain 20 Feathers.',
  't5.event.choir.quiet.reply': 'Choir: (louder)',
  't5.event.choir.conduct': 'Conduct. Pick 1 of 3 Tier S cards. Gain Peer Pressure (curse 2).',
  't5.event.choir.conduct.reply': 'Choirmaster: (hands over the baton without a sound, retires on the spot)',
  't5.event.there.scene': 'A scruffy pigeon with one bent feather waits on the stairs. In a building full of pigeons who coo, this one makes no sound at all. It holds a folded score sheet in its beak. It claims, by tapping the sheet, to have been Viktor\'s real opponent at the World Championship.',
  't5.event.there.play': 'Play it. Your next match or event node is a Tough Match against the Pigeon Who Was There. Win: gain the Ballot Box relic.',
  't5.event.there.play.reply': 'Viktor: (to himself) "My opponent was Ivo Stannard." Pigeon: (taps the sheet. Under Stannard\'s name, in very small writing: "and associates".)',
  't5.event.there.read': 'Read the score sheet. Gain 1 Composure.',
  't5.event.there.read.reply': 'Viktor: (reads the last move. It is his. It was always his.)',
  't5.event.there.shoo': 'Shoo it. Gain 15 Feathers.',
  't5.event.there.shoo.reply': 'Pigeon: (does not shoo)',
  't5.event.letter.scene': 'A pigeon in a postman\'s cap delivers a letter, then waits for a tip. A crayon drawing, folded very small: Viktor, Margaret and a lot of birds on top of a tower. Viktor is smiling in it. He has never smiled.',
  't5.event.letter.keep': "Keep it. Gain Margaret's Feather. Gain 1 Composure.",
  't5.event.letter.keep.reply': 'Postman: (still waiting for the tip) "Coo."',
  't5.event.letter.write': 'Write back. Gain 25 Feathers.',
  't5.event.letter.write.reply': 'Viktor: (writes) "Dear Wren. I am not smiling. The pigeons here have jobs. Did you know? Regards. P.S. Margaret is well." Postman: (takes the letter. Reads it. Seems to find nothing unusual in it.)',
};

/**
 * The same lines with Subtitles on: every coo shows what it means, in brackets.
 * Viktor coos back, and his subtitles are nonsense; the pigeons are a little
 * jarred by what he says. Lines with no coo are not repeated here.
 */
export const TOWER_5_SUBS: Readonly<Record<string, string>> = {
  't5.event.door.feed.reply': 'Ticket inspector: "Coo." [Lovely. Through you go, sir. Mind the step.] Viktor: "Coo." [My step is a small duke.] Ticket inspector: (a pause) "Coo." [...Mind the step.]',
  't5.event.door.keep.reply': 'Ticket inspector: (punches the bag. Hands it back.) "Coo." [Valid for one ascent.]',
  't5.event.perches.form.reply': 'Registrar: "Coo." [Species, sir?] Viktor: "Coo-roo." [Thursday.] Registrar: (looks at him over its glasses) "Coo." [...Just put "other", sir. We get a few.]',
  't5.event.perches.manager.reply': 'Registrar: "Coo." [I am the manager.] (stamps something) "Coo." [And this is the complaints form.]',
  't5.event.perches.climb.reply': 'Registrar: (does not look up) "Coo." [We\'ll be in touch.]',
  't5.event.forecast.scene': 'A pigeon in a sharp suit stands in front of a weather map of the Sanctum. It is indoors. Nimbus Pluvial gestures at a cloud over the choir loft. "Coo, coo-coo. Coo." [A band of crumbs moving in from the west. Scattered Geralds by evening. Back to you.] Viktor: "Coo?" [Back to my soup?] Nimbus: (glances off-camera, unsettled) "Coo." [...Back to the studio.]',
  't5.event.forecast.trust.reply': 'Nimbus: (points firmly at the cloud) "Coo." [Mostly inside.]',
  't5.event.forecast.long.reply': 'Nimbus: (sweeps a wing across the whole map) "Coo. Coo. Coo." [Pigeons all week, I\'m afraid.]',
  't5.event.forecast.window.reply': 'Nimbus: (holds its hat on) "Coo." [I did say breezy.]',
  't5.event.council.yes.reply': 'Chair: "Coo." [Carried. Thank you, Mr. Crumb. Item 5: the gutters.] Viktor: "Coo?" [Is the motion a horse?] Chair: (checks the minutes, troubled) "Coo." [It\'s... in the minutes.]',
  't5.event.council.no.reply': 'Chair: "Coo." [Also carried. Item 5.] Viktor: "Coo?" [Is the motion a horse?] Chair: (checks the minutes, troubled) "Coo." [It\'s... in the minutes.]',
  't5.event.council.abstain.reply': 'Chair: "Coo." [Noted.] Gerald: (from somewhere, approves of this)',
  't5.event.trail.eat.reply': 'Passing pigeon: (stops. Looks at the gap in the trail. Looks at Viktor.) "Coo." [Those are for the trail, sir.]',
  't5.event.crypt.roll.reply': 'Archdeacon: (taps the ledger) "Coo." [Sign it out, please. That one\'s on loan from 1640.] Viktor: "Coo." [I am on loan from a goose.] Archdeacon: (writes "goose" in the ledger, carefully, without comment)',
  't5.event.crypt.offering.reply': 'Archdeacon: (nods, once) "Coo." [We\'ll file it under C.]',
  't5.event.crypt.leave.reply': 'Archdeacon: (without looking up) "Coo." [Mind the Tudors on your way out.]',
  't5.event.reunion.photo.reply': 'Viktor: (raises the camera) "Coo." [Everybody say soup.] Two hundred Geralds: (look at each other. Do not say anything, perfectly.)',
  't5.event.reunion.join.reply': 'Geraldine: (straightens Viktor\'s tie) "Coo." [Chin up. You\'re family now.]',
  't5.event.choir.join.reply': 'Viktor: (sings. On key. Nobody expected that.) "Coo." [Hats are my brother.] Choirmaster: (lowers the baton slightly) "Coo." [...Second row, please. Altos.]',
  't5.event.letter.keep.reply': 'Postman: (still waiting for the tip) "Coo." [Anything for the postman, sir?] Viktor: "Coo." [The postman is a door.] Postman: (looks at the door. Leaves through it, unsure.)',
  't5.event.letter.write.reply': 'Viktor: (writes) "Dear Wren. I am not smiling. The pigeons here have jobs. Did you know? Regards. P.S. Margaret is well." Postman: (takes the letter. Reads it.) "Coo." [All seems in order.]',
};
