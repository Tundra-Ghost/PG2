import agatha from './assets/characters/agatha/south.png';
import bartholomew from './assets/characters/bartholomew/south.png';
import barnaby from './assets/characters/barnaby/south.png';
import bertrand from './assets/characters/bertrand/south.png';
import carrier from './assets/characters/carrier/south.png';
import chick from './assets/characters/chick/south.png';
import clockShop from './assets/characters/clock-shop/south.png';
import coachPlover from './assets/characters/coach-plover/south.png';
import daisy from './assets/characters/daisy/south.png';
import egg from './assets/characters/egg/south.png';
import gerald from './assets/characters/gerald/south.png';
import hindsight from './assets/characters/hindsight/south.png';
import horologe from './assets/characters/horologe/south.png';
import ignatius from './assets/characters/ignatius/south.png';
import magnus from './assets/characters/magnus/south.png';
import margaret from './assets/characters/margaret/south.png';
import oliver from './assets/characters/oliver/south.png';
import penny from './assets/characters/penny/south.png';
import pigeon from './assets/characters/pigeon/south.png';
import reginald from './assets/characters/reginald/south.png';
import seller from './assets/characters/seller/south.png';
import tickAndTock from './assets/characters/tick-and-tock/south.png';
import toby from './assets/characters/toby/south.png';
import twins from './assets/characters/twins/south.png';
import viktor from './assets/characters/viktor/south.png';
import wren from './assets/characters/wren/south.png';

/** Front-facing sprites for the characters in play. */
export const SPRITES = { chick, egg, gerald, magnus, pigeon };

/**
 * Every character's avatar, keyed by character id. Story NPC ids drop the
 * `npc:` prefix. All are 64x64 pixel art, so draw them with pixelated scaling.
 */
export const AVATARS: Record<string, string> = {
  viktor,
  wren,
  margaret,
  'coach-plover': coachPlover,
  toby,
  twins,
  priya: twins,
  pim: twins,
  bartholomew,
  daisy,
  oliver,
  'street-pigeon': pigeon,
  seller,
  gerald,
  egg,
  chick,
  pigeon,
  magnus,
  reginald,
  // Tower 2: the Clocktower
  'penny-farthing': penny,
  'tick-and-tock': tickAndTock,
  'agatha-overdue': agatha,
  'barnaby-snooze': barnaby,
  'wendell-hindsight': hindsight,
  'the-carrier': carrier,
  'madame-horologe': horologe,
  'blitz-bertrand': bertrand,
  'reginald-beak': reginald,
  archivist: ignatius,
  'ignatius-ledger': ignatius,
  'clock-shop': clockShop,
};

/** Speaker names in story lines, mapped to character ids. */
const SPEAKER_IDS: Record<string, string> = {
  viktor: 'viktor',
  'viktor crumb': 'viktor',
  wren: 'wren',
  'wren, the prodigy': 'wren',
  margaret: 'margaret',
  'coach plover': 'coach-plover',
  'coach dorothy plover': 'coach-plover',
  plover: 'coach-plover',
  toby: 'toby',
  priya: 'priya',
  pim: 'pim',
  'priya and pim': 'twins',
  'the twins': 'twins',
  bartholomew: 'bartholomew',
  'bartholomew finch': 'bartholomew',
  daisy: 'daisy',
  oliver: 'oliver',
  pigeon: 'pigeon',
  seller: 'seller',
  gerald: 'gerald',
  reginald: 'reginald',
  'reginald beak': 'reginald',
  penny: 'penny-farthing',
  'penny farthing': 'penny-farthing',
  'mr. tick': 'tick-and-tock',
  'mr. tock': 'tick-and-tock',
  'mr. tick and mr. tock': 'tick-and-tock',
  agatha: 'agatha-overdue',
  'agatha overdue': 'agatha-overdue',
  barnaby: 'barnaby-snooze',
  'barnaby snooze': 'barnaby-snooze',
  hindsight: 'wendell-hindsight',
  'dr. wendell hindsight': 'wendell-hindsight',
  'the carrier': 'the-carrier',
  carrier: 'the-carrier',
  horologe: 'madame-horologe',
  'madame horologe': 'madame-horologe',
  bertrand: 'blitz-bertrand',
  '"blitz" bertrand': 'blitz-bertrand',
  archivist: 'archivist',
  'the archivist': 'archivist',
  ignatius: 'archivist',
  'ignatius ledger': 'archivist',
  folio: 'archivist',
  'clock shop': 'clock-shop',
};

/** The avatar for a character id (`wren`, `npc:wren`), or null. */
export function avatarFor(id: string | null | undefined): string | null {
  if (!id) return null;
  return AVATARS[id.replace(/^npc:/, '')] ?? null;
}

/** The avatar for a story line's speaker name, or null for narration and unknown speakers. */
export function avatarForSpeaker(name: string | null | undefined): string | null {
  if (!name) return null;
  const id = SPEAKER_IDS[name.trim().toLowerCase()];
  return id ? avatarFor(id) : null;
}
