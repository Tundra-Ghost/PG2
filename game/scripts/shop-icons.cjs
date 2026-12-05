#!/usr/bin/env node
/**
 * Draws the Story run shop icons (docs/design/story-run-shop.md section 6):
 * 21 Boons, 24 Napkins and 15 House Rules, as 48x48 line icons in the game's
 * set style. Napkins sit on a napkin shape with a folded corner, so they never
 * look like cards. House Rules carry a padlock corner (enemy only).
 *
 *   node game/scripts/shop-icons.cjs
 *
 * Writes game/src/assets/modifier-icons/{boon,napkin,house}-<name>.svg.
 * Edit a glyph here and run it again; do not edit the SVG files by hand.
 */
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'src', 'assets', 'modifier-icons');
const HEAD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">';
const DOT = (x, y, r = 1.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
const THIN = d => `<path stroke-width="1.6" d="${d}"/>`;
/** A pawn, base on y = by, centred on x. */
const PAWN = (x = 24, by = 40, s = 1) =>
  `<circle cx="${x}" cy="${by - 25 * s}" r="${5 * s}"/><path d="M${x - 4 * s} ${by - 19 * s}Q${x} ${by - 17 * s} ${x + 4 * s} ${by - 19 * s}L${x + 7 * s} ${by - 4 * s}H${x - 7 * s}Z"/><path d="M${x - 10 * s} ${by}H${x + 10 * s}"/>`;

/* ---------------------------------------------------------------- Boons */
const BOONS = {
  // Board Boons: the board itself changes.
  'folding-leaf': `<path d="M6 12H32V36H6Z"/>${THIN('M14.7 12V36M23.3 12V36M6 20H32M6 28H32')}<path stroke-dasharray="3 3" d="M32 12H42V36H32"/><path d="M37 21V27M34 24H40"/>`,
  'both-leaves-out': `<path d="M14 12H34V36H14Z"/>${THIN('M20.7 12V36M27.3 12V36M14 20H34M14 28H34')}<path stroke-dasharray="3 3" d="M14 12H5V36H14M34 12H43V36H34"/>`,
  'long-table': `<path d="M14 5H34V43H14Z"/>${THIN('M14 13H34M14 35H34M24 5V13M24 35V43')}<path stroke-dasharray="2.5 3" d="M14 21H34M14 27H34"/><path d="M40 17V31M38 19L40 17L42 19M38 29L40 31L42 29"/>`,
  'picnic-blanket': `<path d="M24 8L42 24L24 40L6 24Z"/>${THIN('M15 16L33 32M33 16L15 32M10.5 20L28.5 36M19.5 12L37.5 28M28.5 12L10.5 28M37.5 20L19.5 36')}`,
  'breadcrumb-trail': `${DOT(9, 39, 3)}${DOT(17, 31, 2.6)}${DOT(22, 22, 2.3)}${DOT(30, 16, 2)}<path stroke-dasharray="1 4" d="M9 39Q14 33 17 31T22 22T30 16T40 8"/><path d="M36 6L42 8L38 13"/>`,
  'wet-paint': `<path d="M8 8H40V24H8Z"/><path d="M12 24V31A2.5 2.5 0 0 0 17 31V24M22 24V38A2.5 2.5 0 0 0 27 38V24M32 24V29A2.5 2.5 0 0 0 37 29V24"/>${THIN('M13 13H35M13 18H28')}`,
  // Piece Boons: the piece, plus what it gains.
  'training-wheels': `${PAWN(20, 34, 0.9)}<circle cx="11" cy="40" r="4"/><circle cx="29" cy="40" r="4"/><path d="M40 14V30M36 26L40 30L44 26"/>`,
  'pawn-helmet': `${PAWN(24, 42, 1)}<path d="M15 18A9 9 0 0 1 33 18Z"/><path d="M14 18H34"/>${THIN('M24 9V13')}`,
  'knight-school': `<path d="M4 16L24 8L44 16L24 24Z"/><path d="M12 19.5V29Q24 36 36 29V19.5"/><path d="M40 17.6V30"/>${DOT(40, 32, 2.2)}`,
  'bishops-umbrella': `<path d="M6 22A18 18 0 0 1 42 22Q38 19 33 22Q28.5 19 24 22Q19.5 19 15 22Q10 19 6 22Z"/><path d="M24 4V22M24 22V38A4 4 0 0 1 16 38"/>${THIN('M30 30L40 40M40 34V40H34')}`,
  'moving-day': `<path d="M8 20H34V42H8Z"/><path d="M8 20L13 13H39L34 20M34 42L39 35V13"/>${THIN('M17 26H25')}<path d="M40 6H26M30 2L26 6L30 10"/>`,
  'sticky-feet': `<path d="M16 8C9 8 8 17 9 23C10 29 14 31 17 29C20 27 22 22 21 16C20.4 11 19 8 16 8Z"/><path d="M32 16C26 16 25 24 26 29C27 34 30 36 33 34C36 32 38 28 37 23C36.4 19 35 16 32 16Z"/><path d="M6 38Q10 35 14 38T22 38T30 38T38 38T44 38"/>${THIN('M12 38V43M26 38V44M36 38V42')}`,
  'spare-pawn': `${PAWN(20, 42, 1)}<path d="M38 8V20M32 14H44"/>`,
  // Perks: the run itself.
  'bigger-tray': `<path d="M4 30H44L40 38H8Z"/><path d="M11 30V14H21V30M23 30V10H33V30"/><path d="M39 10V22M33 16H45" stroke-width="2.2"/>`,
  'loyalty-stamp-card': `<rect x="5" y="11" width="38" height="26" rx="3"/>${DOT(14, 20, 3)}${DOT(24, 20, 3)}${DOT(34, 20, 3)}<circle cx="14" cy="29.5" r="3"/><circle cx="24" cy="29.5" r="3"/><circle cx="34" cy="29.5" r="3"/>`,
  'second-helping': `<ellipse cx="24" cy="34" rx="19" ry="6"/><ellipse cx="24" cy="34" rx="11" ry="3"/><path d="M14 31Q14 22 20 22Q26 22 24 31M24 31Q24 18 31 18Q37 18 34 31"/>`,
  'lucky-crumb': `<path d="M14 26L24 20L34 25L33 36L21 39L13 34Z"/>${DOT(21, 30, 1.4)}${DOT(27, 33, 1.4)}${DOT(27, 26, 1.2)}<path d="M37 6V14M33 10H41"/>${THIN('M9 10L12 13M12 10L9 13')}`,
  'comfy-cushion': `<path d="M8 12Q24 8 40 12Q44 24 40 36Q24 40 8 36Q4 24 8 12Z"/>${DOT(24, 24, 2)}${THIN('M24 24L14 16M24 24L34 16M24 24L14 32M24 24L34 32')}`,
  'card-sleeve': `<rect x="15" y="6" width="20" height="28" rx="2.5"/><path d="M11 18H39V42H11Z"/>${THIN('M15 25H35M24 31V37M21 34H27')}`,
  'weather-vane': `<path d="M24 14V44M18 44H30"/><path d="M8 14H40M34 9L40 14L34 19M8 14L12 9M8 14L12 19"/>${DOT(24, 14, 2.6)}${THIN('M24 4V8M21 6L24 4L27 6')}`,
  'curse-jar': `<path d="M14 14H34V18Q40 22 40 30V38Q40 43 35 43H13Q8 43 8 38V30Q8 22 14 18Z"/><path d="M13 9H35V14H13Z"/>${THIN('M21 11.5H27')}<circle cx="24" cy="31" r="5.5"/>${THIN('M21.8 28.8L26.2 33.2M26.2 28.8L21.8 33.2')}`,
};

/* -------------------------------------------------------------- Napkins */
const NAPKINS = {
  'pep-talk': `<path d="M8 20H14L32 10V38L14 28H8Z"/><path d="M14 28L17 40H22L20 30"/><path d="M38 18Q42 24 38 30M42 14Q48 24 42 34"/>`,
  'shoelace-tie': `<path d="M24 24Q12 10 7 16Q3 22 9 27Q15 30 24 24Q36 10 41 16Q45 22 39 27Q33 30 24 24Z"/><path d="M24 24L16 42M24 24L32 42"/>${DOT(24, 24, 2.8)}`,
  'stage-whisper': `<path d="M6 10H32A4 4 0 0 1 36 14V26A4 4 0 0 1 32 30H18L10 37V30H6Z"/>${DOT(13, 20, 2)}${DOT(21, 20, 2)}${DOT(29, 20, 2)}<path d="M40 30L44 26M40 38L45 38"/>`,
  'umbrella': `<path d="M6 24A18 18 0 0 1 42 24Q38 21 33 24Q28.5 21 24 24Q19.5 21 15 24Q10 21 6 24Z"/><path d="M24 6V24M24 24V38A4 4 0 0 1 16 38"/>${THIN('M8 4L6 8M40 4L38 8M33 2L31 6')}`,
  'sidestep': `<path d="M18 40H30M20 40L22 26H26L28 40M24 26A5 5 0 1 0 24 16A5 5 0 1 0 24 26"/><path d="M4 12H14M8 8L4 12L8 16M44 12H34M40 8L44 12L40 16"/>`,
  'fog-lifter': `<path d="M12 36H36A8 8 0 0 0 34 20A10 10 0 0 0 15 22A7 7 0 0 0 12 36Z"/><path d="M24 30V4M18 10L24 4L30 10"/>${THIN('M6 42H20M28 42H42')}`,
  'pogo-stick': `<path d="M30 8V40M26 44H34"/><path d="M24 14H36"/>${THIN('M26 24L34 26L26 28L34 30L26 32L34 34')}<path stroke-dasharray="2 4" d="M6 40Q8 10 22 8"/>`,
  'quick-swap': `<path d="M10 20A15 15 0 0 1 38 16M38 8V16H30"/><path d="M38 28A15 15 0 0 1 10 32M10 40V32H18"/>${DOT(16, 24, 3)}<rect x="29" y="21" width="6" height="6" rx="1"/>`,
  'pocket-pawn': `<path d="M8 22H40V30Q40 44 24 44Q8 44 8 30Z"/>${THIN('M8 26H40')}<circle cx="24" cy="10" r="4.5"/><path d="M19 22L21 15H27L29 22"/>`,
  'fresh-ink': `<path d="M24 4L36 18L28 30H20L12 18Z"/><path d="M24 4V18"/><circle cx="24" cy="20" r="2.4"/><path d="M24 34Q19 40 24 44Q29 40 24 34Z"/>`,
  'tidy-up': `<path d="M30 4L22 24"/><path d="M14 22L30 28L26 42L8 36Z"/>${THIN('M12 38L17 27M17 40L21 29M22 41L25 30')}${DOT(38, 38, 1.6)}${DOT(42, 32, 1.3)}${DOT(36, 44, 1.2)}`,
  'double-espresso': `<path d="M8 22H32V34Q32 42 24 42H16Q8 42 8 34Z"/><path d="M32 25H36A4 4 0 0 1 36 33H32"/><path d="M14 8Q11 12 14 16M20 6Q17 11 20 16M26 8Q23 12 26 16"/>${THIN('M40 8V16M44 8V16')}`,
  'back-from-lunch': `<path d="M8 20H36V40H8Z"/><path d="M8 20L12 12H32L36 20"/>${THIN('M18 16H26')}<path d="M44 24A10 10 0 1 1 40 16M40 10V16H46"/>`,
  'promotion-slip': `<path d="M8 6H30L36 12V42H8Z"/><path d="M30 6V12H36"/><path d="M22 36V18M15 25L22 18L29 25"/>${DOT(40, 8, 1.6)}${THIN('M42 16L44 18M40 22L44 22')}`,
  'ration-card': `<path d="M38 6Q20 8 12 26L8 40"/><path d="M38 6Q36 24 18 30M30 10L22 22M34 14L26 26"/><path d="M38 30V42M32 36H44"/>`,
  'scout-note': `<path d="M4 24Q14 10 24 10Q34 10 44 24Q34 38 24 38Q14 38 4 24Z"/><circle cx="24" cy="24" r="7"/>${DOT(24, 24, 2.8)}`,
  'reroll-scribble': `<rect x="12" y="12" width="24" height="24" rx="4"/>${DOT(18, 18, 2)}${DOT(24, 24, 2)}${DOT(30, 30, 2)}<path d="M4 20A20 20 0 0 1 20 4M16 2L20 4L18 8M44 28A20 20 0 0 1 28 44M32 46L28 44L30 40"/>`,
  'coupon': `<path d="M4 12H44V20A4 4 0 0 0 44 28V36H4V28A4 4 0 0 0 4 20Z"/><path stroke-dasharray="2 3" d="M30 12V36"/>${THIN('M10 30L22 18')}<circle cx="11" cy="19" r="2"/><circle cx="21" cy="29" r="2"/>`,
  'fortune-cookie': `<path d="M6 30Q6 12 24 12Q42 12 42 30Q34 24 24 32Q14 24 6 30Z"/><path d="M24 32L26 44H40V38H28"/>${THIN('M31 41H37')}`,
  'spa-voucher': `<path d="M24 40C12 32 6 26 6 18A8 8 0 0 1 24 13A8 8 0 0 1 42 18C42 26 36 32 24 40Z"/><path d="M24 20V30M19 25H29"/>`,
  'shortcut-map': `<path d="M4 10L16 6L32 10L44 6V38L32 42L16 38L4 42Z"/>${THIN('M16 6V38M32 10V42')}<path stroke-dasharray="2 3" d="M8 34Q20 30 24 20"/><path d="M24 20L36 14M32 13L36 14L35 18"/>`,
  'trade-in': `<rect x="4" y="14" width="16" height="22" rx="2"/><rect x="28" y="14" width="16" height="22" rx="2"/><path d="M20 10H28M25 7L28 10L25 13M28 40H20M23 37L20 40L23 43"/>`,
  'eraser': `<path d="M8 30L26 12L40 26L22 44H12L8 40Z"/><path d="M17 21L31 35"/>${DOT(36, 42, 1.6)}${DOT(42, 38, 1.3)}${THIN('M4 44H18')}`,
  'rain-check': `<path d="M12 28H34A7 7 0 0 0 32 14A9 9 0 0 0 15 16A6 6 0 0 0 12 28Z"/>${THIN('M14 34L12 38M22 34L20 38')}<path d="M26 37L31 42L42 30"/>`,
};

/* ---------------------------------------------------------- House Rules */
const HOUSE = {
  'blanket-fort': `<path d="M4 42L24 12L44 42Z"/><path d="M24 42L18 30H30Z"/><path d="M24 12V4L32 7L24 10"/>${THIN('M12 30L16 34M36 30L32 34')}`,
  'crayon-wall': `<path d="M4 30H16V42H4ZM18 30H30V42H18ZM32 30H44V42H32Z"/><path d="M8 24L32 6L38 10L14 28L8 28Z"/>${THIN('M27 10L33 14')}`,
  'imaginary-friend': `<path d="M10 42V20A14 14 0 0 1 38 20V42L33 38L29 42L24 38L19 42L15 38Z"/>${DOT(19, 20, 2.4)}${DOT(29, 20, 2.4)}${THIN('M21 28Q24 31 27 28')}`,
  'stopwatch-freeze': `<circle cx="22" cy="27" r="15"/><path d="M18 6H26M22 6V12M34 13L37 10"/><path d="M22 27V18"/>${THIN('M40 33V45M34.8 36L45.2 42M34.8 42L45.2 36')}`,
  'second-guess': `<path d="M12 30A14 14 0 1 0 14 14"/><path d="M14 6V14H22"/>${THIN('M21 20Q21 15 26 15Q31 15 31 20Q31 24 26 26V29')}${DOT(26, 34, 1.8)}`,
  'overtime': `<path d="M8 4H32M8 44H32M11 4V10Q11 18 20 24Q11 30 11 38V44M29 4V10Q29 18 20 24Q29 30 29 38V44"/>${THIN('M15 38H25L20 32Z')}<path d="M39 24V36M33 30H45"/>`,
  'graft': `<path d="M24 44V18"/><path d="M24 26Q12 26 8 14Q20 12 24 22"/><path d="M24 20Q30 8 40 8Q40 22 24 24"/>${THIN('M14 44H34')}`,
  'moss-creep': `<path d="M4 38Q4 28 12 28Q14 20 22 22Q28 14 36 22Q44 22 44 32V38Z"/>${THIN('M12 33V38M20 30V38M28 29V38M36 31V38')}<path d="M10 16Q14 10 20 12M30 10Q34 6 38 10"/>`,
  'perennial': `<path d="M24 44V26"/><path d="M24 26Q16 22 16 14Q24 12 24 20Q24 12 32 14Q32 22 24 26Z"/><path d="M24 34Q18 34 14 30M24 38Q30 38 34 34"/>${THIN('M38 40A8 8 0 1 1 40 30M40 26V30H36')}`,
  'diplomatic-immunity': `<path d="M10 4L38 44M18 4L44 40"/><path d="M10 4H18M38 44L44 40"/><circle cx="20" cy="30" r="8"/>${THIN('M20 22V38M12 30H28')}`,
  'mirror-step': `<path d="M24 4V44" stroke-dasharray="3 3"/><path d="M6 30L16 20M16 28V20H8"/><path d="M42 30L32 20M32 28V20H40"/>${THIN('M20 8L28 16M20 16L28 24')}`,
  'point-of-order': `<path d="M10 18L22 6L30 14L18 26Z"/><path d="M24 20L40 36"/><path d="M6 42H26"/>${THIN('M8 38H24')}`,
  'murmuration-swap': `<path d="M6 14Q10 10 14 14Q18 10 22 14M26 34Q30 30 34 34Q38 30 42 34"/><path d="M12 22Q12 36 24 36M36 26Q36 12 24 12"/><path d="M20 33L24 36L20 39M28 9L24 12L28 15"/>`,
  'updraft': `<path d="M24 44V8M16 16L24 8L32 16"/><path d="M30 34Q40 34 44 24Q36 26 30 26M30 30Q38 30 42 22"/><path d="M18 34Q8 34 4 24Q12 26 18 26M18 30Q10 30 6 22"/>`,
  'no-tricks': `<path d="M10 10H34L38 14V38H10Z"/><path d="M34 10V14H38"/>${THIN('M16 20Q20 16 24 20T32 20')}<circle cx="24" cy="24" r="20"/><path d="M10 38L38 10"/>`,
};

/** The napkin shape: a square with its bottom right corner folded up. */
const NAPKIN_FRAME = '<path d="M9 5H39A4 4 0 0 1 43 9V31L31 43H9A4 4 0 0 1 5 39V9A4 4 0 0 1 9 5Z"/><path d="M43 31H34A3 3 0 0 0 31 34V43"/>';
/** The House Rule padlock corner: filled, so it reads at small sizes. */
const PADLOCK = '<path stroke-width="2.2" d="M37.5 9V6.5A3.5 3.5 0 0 1 44.5 6.5V9"/><rect x="35" y="9" width="12" height="9.5" rx="1.6" fill="currentColor" stroke="none"/>';

const icons = {};
// A plain napkin with a scribble: the Napkin button, the tray and the Album.
icons.napkin = `${NAPKIN_FRAME}<path stroke-width="2.2" d="M12 16Q16 12 20 16T28 16T36 16M12 24Q16 20 20 24T28 24M12 32H22"/>`;
for (const [k, g] of Object.entries(BOONS)) icons[`boon-${k}`] = g;
// Glyph at half size inside the napkin, with a thicker stroke so it draws at about 2.2.
for (const [k, g] of Object.entries(NAPKINS)) icons[`napkin-${k}`] = `${NAPKIN_FRAME}<g transform="translate(11 10) scale(0.5)" stroke-width="4.4">${g}</g>`;
// Glyph at 0.8 in the lower left, padlock in the top right corner.
for (const [k, g] of Object.entries(HOUSE)) icons[`house-${k}`] = `<g transform="translate(0 9) scale(0.8)" stroke-width="3">${g}</g>${PADLOCK}`;

if (require.main === module) {
  for (const [name, body] of Object.entries(icons)) fs.writeFileSync(path.join(OUT, `${name}.svg`), `${HEAD}${body}</svg>\n`);
  console.log(`Wrote ${Object.keys(icons).length} icons to ${path.relative(process.cwd(), OUT)}`);
}

module.exports = { icons, HEAD };
