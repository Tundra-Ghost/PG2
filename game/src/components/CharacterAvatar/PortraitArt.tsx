import { AVATARS } from '../../characters';
import { BOTS } from '../../opponents';
import cast0 from '../../assets/roost/cast0.webp';
import cast1 from '../../assets/roost/cast1.webp';
import cast2 from '../../assets/roost/cast2.webp';
import sovereign from '../../assets/roost/cast3.webp';
import styles from './CharacterAvatar.module.css';

// Preserve sprite URLs in game logic (including speaker aliases and the Diplomat's
// costume change). Only the portrait framing uses the painted cast sheets.
// Each row is a costume, with variants for characters from different towers.
const roles = [
  ['viktor', 'blitz-bertrand', 'petunia-pottage', 'pigeon-ambassador', 'ruy-lopeck', 'wingston'],
  ['margaret', 'agatha-overdue', 'lady-lorgnette', 'sister-crumb', 'mrs-dumpling', 'plumella'],
  ['bartholomew', 'barnaby-snooze', 'barry-the-beekeeper', 'count-fumee', 'brother-pip', 'crumbert'],
  ['gerald', 'the-carrier', 'mortimer-mole', 'nobody', 'pigeon-who-was-there', 'coo-per'],
  ['diplomat-unmasked', 'madame-horologe', 'verger-pidgely', 'ambrose-quill', 'gustav-grain'],
  ['twins', 'tick-and-tock', 'allotment-committee', 'reflet-twins', 'feral-choir', 'flock'],
  ['seller', 'clock-shop', 'dr-lichen', 'cloakroom', 'hildegard-plume', 'hatchworth'],
  ['wren', 'penny-farthing', 'mycelia-spore', 'jester', 'geraldine', 'squabrina'],
  ['oliver', 'wendell-hindsight', 'hazel-moss', 'potting-shed', 'doug', 'dovey-jones'],
  ['coach-plover', 'archivist', 'rowan-thistle', 'envoy', 'ticket-inspector', 'peckham'],
  ['reginald', 'basil', 'madame-vex', 'sid', 'wimbleton-coo', 'pidge-podge'],
  ['toby', 'reflection', 'ferdinand-fungus', 'diplomat', 'nimbus-pluvial', 'footman'],
  ['daisy', 'archdeacon-of-crumbs', 'beakonsfield'],
];
const sheets = [cast0, cast1, cast2, sovereign];
const variants = [
  '',
  'hue-rotate(-30deg)',
  'hue-rotate(46deg)',
  'saturate(.45)',
  'hue-rotate(-94deg)',
  'hue-rotate(145deg)',
];
const portraits = new Map<string, { sheet: string; cell: number; filter: string }>();
roles.forEach((ids, role) =>
  ids.forEach((id, variant) => {
    portraits.set(AVATARS[id], { sheet: sheets[Math.floor(role / 4)], cell: role % 4, filter: variants[variant] });
  }),
);
const bots = new Map(BOTS.map((bot) => [AVATARS[bot.id], bot.sprite]));

/** Always decorative. The caller supplies the visible character name.
 * Player photos, equipped cosmetics and other unrelated art stay untouched. */
export default function PortraitArt({ src, className }: { src: string; className: string }) {
  const art = portraits.get(src);
  if (!art) return <img src={bots.get(src) ?? src} alt="" className={className} />;
  const { sheet, cell, filter } = art;
  return (
    <span aria-hidden="true" className={`${styles.crop} ${className}`}>
      <img
        src={sheet}
        alt=""
        style={{
          width: sheet === sovereign ? '100%' : '200%',
          height: sheet === sovereign ? '100%' : '200%',
          left: cell % 2 ? '-100%' : '0',
          top: cell >= 2 ? '-100%' : '0',
          filter,
        }}
      />
    </span>
  );
}
