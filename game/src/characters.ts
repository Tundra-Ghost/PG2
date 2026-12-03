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

import brotherPip from './assets/characters/brother-pip/south.png';
import sisterCrumb from './assets/characters/sister-crumb/south.png';
import ambroseQuill from './assets/characters/ambrose-quill/south.png';
import doug from './assets/characters/doug/south.png';
import ruyLopeck from './assets/characters/ruy-lopeck/south.png';
import geraldine from './assets/characters/geraldine/south.png';
import nimbusPluvial from './assets/characters/nimbus-pluvial/south.png';
import feralChoir from './assets/characters/feral-choir/south.png';
import hildegardPlume from './assets/characters/hildegard-plume/south.png';
import sid from './assets/characters/sid/south.png';
import pigeonWhoWasThere from './assets/characters/pigeon-who-was-there/south.png';
import mrsDumpling from './assets/characters/mrs-dumpling/south.png';
import wimbletonCoo from './assets/characters/wimbleton-coo/south.png';
import vergerPidgely from './assets/characters/verger-pidgely/south.png';
import archdeaconOfCrumbs from './assets/characters/archdeacon-of-crumbs/south.png';
import ticketInspector from './assets/characters/ticket-inspector/south.png';

import hazel from './assets/characters/hazel/south.png';
import basil from './assets/characters/basil/south.png';
import rowan from './assets/characters/rowan/south.png';
import allotmentCommittee from './assets/characters/allotment-committee/south.png';
import petunia from './assets/characters/petunia/south.png';
import ferdinand from './assets/characters/ferdinand/south.png';
import barry from './assets/characters/barry/south.png';
import lichen from './assets/characters/lichen/south.png';
import mortimer from './assets/characters/mortimer/south.png';
import spore from './assets/characters/spore/south.png';
import pottingShed from './assets/characters/potting-shed/south.png';

import diplomat from './assets/characters/diplomat/south.png';
import diplomatGold from './assets/characters/diplomat-gold/south.png';
import envoy from './assets/characters/envoy/south.png';
import footman from './assets/characters/footman/south.png';
import lorgnette from './assets/characters/lorgnette/south.png';
import reflets from './assets/characters/reflets/south.png';
import fumee from './assets/characters/fumee/south.png';
import jester from './assets/characters/jester/south.png';
import pigeonAmbassador from './assets/characters/pigeon-ambassador/south.png';
import vex from './assets/characters/vex/south.png';
import nobody from './assets/characters/nobody/south.png';
import reflection from './assets/characters/reflection/south.png';
import cloakroom from './assets/characters/cloakroom/south.png';

// Tower 5: the Flock (tower-5.md section 9) and Gerald's companion skins.
import beakonsfield from './assets/characters/beakonsfield/south.png';
import flockGroup from './assets/characters/flock/south.png';
import doveyJones from './assets/characters/dovey-jones/south.png';
import plumella from './assets/characters/plumella/south.png';
import cooPer from './assets/characters/coo-per/south.png';
import wingston from './assets/characters/wingston/south.png';
import squabrina from './assets/characters/squabrina/south.png';
import peckham from './assets/characters/peckham/south.png';
import hatchworth from './assets/characters/hatchworth/south.png';
import crumbert from './assets/characters/crumbert/south.png';
import gustavGrain from './assets/characters/gustav-grain/south.png';
import pidgePodge from './assets/characters/pidge-podge/south.png';
import geraldCorporate from './assets/characters/gerald-corporate/south.png';
import geraldGoth from './assets/characters/gerald-goth/south.png';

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
  // Tower 3: the Old Palm House
  'rowan-thistle': rowan,
  'allotment-committee': allotmentCommittee,
  'petunia-pottage': petunia,
  'ferdinand-fungus': ferdinand,
  'barry-the-beekeeper': barry,
  'dr-lichen': lichen,
  'mortimer-mole': mortimer,
  'mycelia-spore': spore,
  'hedge-maze-pigeon': pigeon,
  groundskeeper: hazel,
  'hazel-moss': hazel,
  basil,
  'potting-shed': pottingShed,
  // Tower 4: the Mirror Palace
  diplomat,
  'the-diplomat': diplomat,
  // After the Final Offer is refused: the silver mask is off, a gold one underneath.
  'diplomat-unmasked': diplomatGold,
  envoy,
  footman,
  'lady-lorgnette': lorgnette,
  'reflet-twins': reflets,
  'count-fumee': fumee,
  jester,
  'pigeon-ambassador': pigeonAmbassador,
  'madame-vex': vex,
  nobody,
  reflection,
  cloakroom,
  // Tower 5: the Sanctum (docs/characters.md)
  'brother-pip': brotherPip,
  'sister-crumb': sisterCrumb,
  'ambrose-quill': ambroseQuill,
  'doug': doug,
  'ruy-lopeck': ruyLopeck,
  'geraldine': geraldine,
  'nimbus-pluvial': nimbusPluvial,
  'feral-choir': feralChoir,
  'hildegard-plume': hildegardPlume,
  'sid': sid,
  'pigeon-who-was-there': pigeonWhoWasThere,
  'mrs-dumpling': mrsDumpling,
  'wimbleton-coo': wimbletonCoo,
  'verger-pidgely': vergerPidgely,
  'archdeacon-of-crumbs': archdeaconOfCrumbs,
  'ticket-inspector': ticketInspector,
  // Tower 5 NPC ids (story/tower5Npcs.ts) that reuse an avatar: Margaret, the Old Friends, the Flock.
  'margaret-sanctum': margaret,
  'margaret-old-friends': margaret,
  'folio-old-friends': pigeon,
  'basil-old-friends': basil,
  'envoy-old-friends': envoy,
  flock: flockGroup,
  beakonsfield,
  // The Flock's voters (flockData.ts), by name.
  'dovey-jones': doveyJones,
  plumella,
  'coo-per': cooPer,
  wingston,
  squabrina,
  peckham,
  hatchworth,
  crumbert,
  'gustav-grain': gustavGrain,
  'pidge-podge': pidgePodge,
};

/**
 * Gerald's companion skins (art direction 12, tower-5.md section 11): same Gerald,
 * same size, different despair. Front-facing 64x64, like his own sprite.
 */
export const GERALD_SKINS = { corporate: geraldCorporate, goth: geraldGoth } as const;

/** Speaker names in story lines, mapped to character ids. */
const SPEAKER_IDS: Record<string, string> = {
  viktor: 'viktor',
  'viktor crumb': 'viktor',
  // Tower 4: the Reflection is Viktor, a beat late, in silver glass.
  reflection: 'reflection',
  "viktor's reflection": 'reflection',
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
  groundskeeper: 'groundskeeper',
  'the groundskeeper': 'groundskeeper',
  hazel: 'groundskeeper',
  'hazel moss': 'groundskeeper',
  basil: 'basil',
  rowan: 'rowan-thistle',
  'rowan thistle': 'rowan-thistle',
  chair: 'allotment-committee',
  second: 'allotment-committee',
  third: 'allotment-committee',
  'the allotment committee': 'allotment-committee',
  petunia: 'petunia-pottage',
  'petunia pottage': 'petunia-pottage',
  ferdinand: 'ferdinand-fungus',
  'ferdinand fungus': 'ferdinand-fungus',
  barry: 'barry-the-beekeeper',
  'barry the beekeeper': 'barry-the-beekeeper',
  'dr. lichen': 'dr-lichen',
  lichen: 'dr-lichen',
  mortimer: 'mortimer-mole',
  'mortimer mole': 'mortimer-mole',
  spore: 'mycelia-spore',
  'professor mycelia spore': 'mycelia-spore',
  'potting shed': 'potting-shed',
  diplomat: 'diplomat',
  'the diplomat': 'diplomat',
  envoy: 'envoy',
  footman: 'footman',
  'the footman': 'footman',
  lorgnette: 'lady-lorgnette',
  'lady lorgnette': 'lady-lorgnette',
  reflet: 'reflet-twins',
  // In Tower 4 "Both" is only ever the Reflet twins.
  both: 'reflet-twins',
  'monsieur and monsieur reflet': 'reflet-twins',
  'fumée': 'count-fumee',
  'count fumée': 'count-fumee',
  jester: 'jester',
  'the jester': 'jester',
  ambassador: 'pigeon-ambassador',
  'the pigeon ambassador': 'pigeon-ambassador',
  vex: 'madame-vex',
  'madame vex': 'madame-vex',
  nobody: 'nobody',
  '"nobody"': 'nobody',
  'cloakroom attendant': 'cloakroom',
  'brother pip': 'brother-pip',
  'sister crumb': 'sister-crumb',
  'ambrose quill': 'ambrose-quill',
  'doug': 'doug',
  'ruy lopeck': 'ruy-lopeck',
  'geraldine': 'geraldine',
  'nimbus pluvial': 'nimbus-pluvial',
  'nimbus': 'nimbus-pluvial',
  'the feral choir': 'feral-choir',
  'dr. hildegard plume': 'hildegard-plume',
  'dr. plume': 'hildegard-plume',
  'sid': 'sid',
  'the pigeon who was there': 'pigeon-who-was-there',
  'mrs. dumpling': 'mrs-dumpling',
  'wimbleton coo': 'wimbleton-coo',
  'deputy registrar wimbleton coo': 'wimbleton-coo',
  'verger pidgely': 'verger-pidgely',
  'the archdeacon of crumbs': 'archdeacon-of-crumbs',
  'the ticket inspector': 'ticket-inspector',
  'ticket inspector': 'ticket-inspector',
  registrar: 'wimbleton-coo',
  archdeacon: 'archdeacon-of-crumbs',
  verger: 'verger-pidgely',
  quill: 'ambrose-quill',
  choir: 'feral-choir',
  magnus: 'magnus',
  'magnus carl-seed': 'magnus',
  beakonsfield: 'beakonsfield',
  'the flock': 'flock',
  'dovey jones': 'dovey-jones',
  plumella: 'plumella',
  'coo-per': 'coo-per',
  wingston: 'wingston',
  squabrina: 'squabrina',
  peckham: 'peckham',
  hatchworth: 'hatchworth',
  crumbert: 'crumbert',
  'gustav grain': 'gustav-grain',
  'pidge podge': 'pidge-podge',
  'bread seller': 'seller',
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
