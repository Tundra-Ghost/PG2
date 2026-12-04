#!/usr/bin/env node
/**
 * Builds game/src/assets/sfx/*.mp3 from the Sonniss GDC 2026 bundle
 * (docs/audio/sonniss-picks.md). The raw bundle never goes in the repo: the
 * licence lets us ship sounds modified and built into the game, but not the
 * files as they come. Only the trimmed, levelled outputs are committed.
 *
 *   node game/scripts/build-sfx.mjs <bundle folder> [ffmpeg path]
 *
 * The bundle folder is searched recursively, so the unzipped "Bundle1" to
 * "Bundle5" folders can sit side by side under it. ffmpeg defaults to the one
 * on PATH. Each sound is cut to [start, start + dur], faded, mixed to mono,
 * levelled (peaks at most -1 dBFS, average near -18 dB plus `gain`) and saved
 * as a 44.1 kHz mono MP3 (MP3 rather than Ogg: Safari on older iPhones has no Vorbis).
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, mkdirSync, statSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../src/assets/sfx');

/**
 * Each sound: the output name, a unique part of the source file name, the cut
 * (seconds), fades, and a level offset in dB. `repeat` lays the cut down again
 * after that many seconds (castling: two pieces land).
 */
const SOUNDS = [
  // Board (Board Game: Sound Set Kit)
  { out: 'move', src: 'Piece Action Organic Connect Dots Fall Bounce 04', start: 0, dur: 0.22, fadeOut: 0.05 },
  { out: 'capture', src: 'Event Board Reset Organic Multiple Pieces Wood Small 02', start: 0, dur: 0.55, fadeOut: 0.2 },
  { out: 'castle', src: 'Piece Action Organic Connect Dots Fall Bounce 04', start: 0, dur: 0.22, fadeOut: 0.05, repeat: 0.13 },
  { out: 'click', src: 'UI Button Analog Vintage Double Click Neutral Dry Press 11', start: 0, dur: 0.17, fadeOut: 0.03, gain: -4 },
  // Draft hand (Casino Cards, Board Game kit)
  { out: 'card-deal', src: 'GAMECas_Dealing 3', start: 0.15, dur: 0.25, fadeIn: 0.01, fadeOut: 0.08, gain: -4 },
  { out: 'card-flip', src: 'Cards Dry Show Flip Toss Disgard Near 12', start: 0, dur: 0.17, fadeOut: 0.04, gain: -2 },
  // Rewards and results
  { out: 'achievement', src: 'Button Arp Twinkle', start: 0, dur: 1.34, fadeOut: 0.3, gain: -2 },
  { out: 'achievement-rare', src: 'SBmb_Music Box A 013', start: 0, dur: 1.5, fadeOut: 0.5 },
  { out: 'win', src: 'Cofetti Whoosh Pluck Spill', start: 0, dur: 1.5, fadeOut: 0.4 },
  { out: 'lose', src: 'Cartoon Confused Dizzy', start: 0, dur: 0.87, fadeOut: 0.15 },
  { out: 'draw', src: 'Interface Plucks Happy', start: 0, dur: 0.62, fadeOut: 0.15, gain: -3 },
  // Clock, paper
  { out: 'clock-tick', src: 'CLOCKTick_Crooked Antique Clock', start: 0, dur: 0.3, fadeOut: 0.1, gain: -6 },
  { out: 'page-turn', src: 'Encyclopedia Glossy Page Turn Muted', start: 0, dur: 0.32, fadeOut: 0.08, gain: -3 },
  // Modifier events: recorded versions of the sfx.ts recipes (same names)
  { out: 'mod-lava', src: 'Whoosh Fire Deep Growl Monster Saturated Crisp 03', start: 0.05, dur: 1.45, fadeOut: 0.4 },
  { out: 'mod-freeze', src: 'Skill Freeze Whoosh Break Impact Layered Movement Shatter 03', start: 0.05, dur: 1.25, fadeOut: 0.3 },
  { out: 'mod-storm', src: 'Texas Rain Thunder Initial Crash Boom Storm 01', start: 2.95, dur: 1.5, fadeIn: 0.05, fadeOut: 0.5 },
  { out: 'mod-rumble', src: 'Rattling Downer 3', start: 0.05, dur: 1.45, fadeOut: 0.45, gain: -2 },
  { out: 'mod-berserker', src: 'Action Deploy Units Sword Slice Special Move Layered Swish 04', start: 0.15, dur: 1.05, fadeOut: 0.3 },
  { out: 'mod-cannon', src: 'Explosion Small Blast Enemy Death Crunchy Boom Cartoon', start: 0, dur: 1.11, fadeOut: 0.3 },
  { out: 'mod-whoosh', src: 'Woosh Sweep Slide Infographics Basic', start: 0, dur: 0.25, fadeOut: 0.05, gain: -2 },
  { out: 'mod-squelch', src: 'Hit Blood Spill Splat Wood Impact Light Hit Squelch Small Thump 03', start: 0, dur: 0.33, fadeOut: 0.08, gain: -2 },
  { out: 'mod-splash', src: 'Impact Water Deep Submerge Bubble Drown Ship Hit 05', start: 0, dur: 1.2, fadeOut: 0.4 },
  { out: 'mod-whirr', src: 'Mechanism Counting Machine Interact Loose Container Short 01', start: 0, dur: 0.27, fadeOut: 0.05, gain: -2 },
  { out: 'mod-ability', src: 'Magic Light Spell Enchantment Potion Effect Tonal Bright 03', start: 0, dur: 1.5, fadeOut: 0.45, gain: -2 },
  { out: 'mod-reveal', src: 'Interface Pop High Short', start: 0, dur: 0.12, fadeOut: 0.04, gain: -6 },
  { out: 'mod-fog', src: 'magic, drone, tension, spellbound, evanescence-002', start: 0.65, dur: 1.4, fadeIn: 0.3, fadeOut: 0.5, gain: -2 },
  { out: 'mod-boing', src: 'Accept Boing Crunch', start: 0, dur: 0.78, fadeOut: 0.15 },
  { out: 'mod-dice', src: 'Wood Shaker Microphone Head Roll Table Alternate Grainy 05', start: 0.4, dur: 0.8, fadeIn: 0.03, fadeOut: 0.25, gain: -2 },
  { out: 'mod-coin', src: 'Ting Coins', start: 0, dur: 0.66, fadeOut: 0.15, gain: -3 },
  { out: 'mod-traitor', src: 'Bass Drop & Downer Fast 16', start: 0.05, dur: 1.45, fadeOut: 0.35, gain: -3 },
  { out: 'mod-gong', src: 'In Church Tower-3 Different Bell 02', start: 1.58, dur: 1.2, fadeOut: 0.4 },
  { out: 'mod-chime', src: 'UIMisc_Kalimba 3 Up', start: 0, dur: 0.55, fadeOut: 0.15, gain: -3 },
];

const [bundle, ffmpeg = 'ffmpeg'] = process.argv.slice(2);
if (!bundle) {
  console.error('Usage: node game/scripts/build-sfx.mjs <bundle folder> [ffmpeg path]');
  process.exit(1);
}

function listAudio(dir, found = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) listAudio(path, found);
    else if (/\.(wav|flac|aiff?)$/i.test(name)) found.push(path);
  }
  return found;
}

const files = listAudio(bundle);
/** The one source file whose name contains `part` (a library can sit in two bundle folders). */
function find(part) {
  const names = [...new Set(files.map(f => basename(f)).filter(n => n.includes(part)))];
  if (names.length !== 1) throw new Error(`"${part}" matches ${names.length} files`);
  return files.find(f => basename(f) === names[0]);
}

/** Runs ffmpeg and returns its report (stderr). */
function run(args) {
  const res = spawnSync(ffmpeg, ['-hide_banner', '-nostdin', ...args], { encoding: 'utf8' });
  if (res.status !== 0) throw new Error(res.error?.message ?? res.stderr);
  return res.stderr;
}

mkdirSync(OUT, { recursive: true });
for (const s of SOUNDS) {
  const input = find(s.src);
  const fadeIn = s.fadeIn ?? 0.004;
  let chain = [
    `atrim=start=${s.start}:duration=${s.dur}`,
    'asetpts=PTS-STARTPTS',
    'aformat=channel_layouts=mono',
    'aresample=44100',
    `afade=t=in:d=${fadeIn}`,
    `afade=t=out:st=${Math.max(0, s.dur - s.fadeOut).toFixed(3)}:d=${s.fadeOut}`,
  ].join(',');
  if (s.repeat) chain += `,asplit[a][b];[b]adelay=${Math.round(s.repeat * 1000)}[d];[a][d]amix=inputs=2:normalize=0`;

  const report = run(['-i', input, '-filter_complex', `${chain},volumedetect`, '-f', 'null', '-']);
  const max = Number(/max_volume: (-?[\d.]+)/.exec(report)[1]);
  const mean = Number(/mean_volume: (-?[\d.]+)/.exec(report)[1]);
  // Peaks at most -1 dBFS; otherwise an average near -18 dB plus the sound's own offset.
  const gain = Math.min(-1 - max, -18 + (s.gain ?? 0) - mean);
  const out = join(OUT, `${s.out}.mp3`);
  run(['-y', '-i', input, '-filter_complex', `${chain},volume=${gain.toFixed(2)}dB`, '-vn', '-sn', '-dn', '-map_metadata', '-1',
    '-c:a', 'libmp3lame', '-q:a', '6', '-ac', '1', '-ar', '44100', out]);
  console.log(`${s.out.padEnd(17)} ${String(statSync(out).size).padStart(6)} B  ${gain >= 0 ? '+' : ''}${gain.toFixed(1)} dB  <- ${basename(input)}`);
}
