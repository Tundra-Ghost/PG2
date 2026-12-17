import marble from '../../assets/boards/marble.webp';
import wood from '../../assets/boards/wood.webp';
import { districts } from './ArenaDistrict';
import { RAIL } from './ArenaProjection';
import type { Battle, Fighter } from './types';

type Paint = CanvasRenderingContext2D;
export const districtLight = districts.map((d) => d.accent);
export const pieceGlyph = { king: '♚', queen: '♛', bishop: '♝', rook: '♜', pawn: '♟', knight: '♞' };
const WHITE = '#fff4d3';
const GOLD = '#f0bd69';
export type FloorOptions = {
  battle: Battle;
  selected: number | null;
  legal: number[];
  coordinates: boolean;
  contrast: boolean;
  flat: boolean;
  ppu?: number;
};

function disc(c: Paint, x: number, y: number, r: number, fill: string | CanvasGradient) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

function line(c: Paint, x: number, y: number, w: number, h: number, stroke: string, thickness: number) {
  c.lineWidth = thickness;
  c.strokeStyle = stroke;
  c.strokeRect(x, y, w, h);
}

function lettering(c: Paint, str: string, x: number, y: number, size: number, color = WHITE) {
  c.fillStyle = color;
  c.font = 'bold ' + size * 100 + 'px Georgia,serif';
  c.save();
  c.translate(x, y);
  c.scale(0.01, 0.01);
  c.fillText(str, 0, 0);
  c.restore();
}

function frame(
  c: Paint,
  w: number,
  h: number,
  grain: HTMLImageElement,
  accent: string,
  coordinates: boolean,
  d: number,
) {
  const width = w + RAIL * 2,
    height = h + RAIL * 2;
  c.fillStyle = districts[d].casing;
  c.fillRect(-RAIL, -RAIL, width, height);
  if (grain.naturalWidth > 0) {
    c.globalAlpha = [0, 7, 8].includes(d) ? 0.63 : 0.21;
    c.drawImage(grain, -RAIL, -RAIL, width, height);
    c.globalAlpha = 1;
  }
  const gleam = c.createLinearGradient(0, 0, w, h);
  for (const [i, color] of ['#30112040', '#ffdb8a27', '#22192d4d', '#4b29468c', '#120a184d'].entries())
    gleam.addColorStop(i / 4, color);
  c.fillStyle = gleam;
  c.fillRect(-RAIL, -RAIL, width, height);
  for (const inset of [0.025, 0.065, RAIL - 0.02]) {
    const d = inset - RAIL;
    line(c, d, d, w - 2 * d, h - 2 * d, inset < 0.06 ? GOLD : '#b3753e', inset < 0.06 ? 0.018 : 0.012);
  }
  for (const x of [-RAIL / 2, w + RAIL / 2]) {
    for (const y of [-RAIL / 2, h + RAIL / 2]) {
      c.save();
      c.translate(x, y);
      c.rotate(Math.PI / 4);
      c.fillStyle = accent;
      c.fillRect(-0.051, -0.051, 0.102, 0.102);
      line(c, -0.08, -0.08, 0.16, 0.16, GOLD, 0.016);
      c.restore();
    }
    if (coordinates) for (let i = 0; i < h; i++) lettering(c, String(h - i), x, i + 0.52, 0.238);
  }
  for (const y of [-RAIL / 2, h + RAIL / 2]) {
    for (let i = 0; i < w; i++) {
      if (coordinates) lettering(c, String.fromCharCode(97 + i), i + 0.5, y, 0.227);
      if (i > 0) disc(c, i, y, 0.016, GOLD);
    }
  }
}

function stone(
  c: Paint,
  x: number,
  y: number,
  w: number,
  h: number,
  atlas: HTMLImageElement,
  light: boolean,
  accent: string,
  contrast: boolean,
  d: number,
) {
  c.fillStyle = contrast ? (light ? '#fff0cc' : '#100f18') : light ? districts[d].ivory : districts[d].ebony;
  c.fillRect(x, y, 1.001, 1.001);
  if (!contrast && atlas.naturalWidth) {
    const half = atlas.naturalWidth / 2,
      stride = atlas.naturalHeight / 2;
    const sx = (light ? 0 : half) + ((x * 67 + y * 211) % Math.max(1, Math.floor(half * 0.55)));
    const sy = (x * 149 + y * 31) % Math.max(1, Math.floor(stride * 0.55));
    c.globalAlpha = light ? 0.39 : 0.52;
    c.drawImage(atlas, sx, sy, half * 0.44, stride * 0.44, x, y, 1, 1);
    c.globalAlpha = 1;
  }
  const distance = Math.hypot((x + 0.5) / w - 0.43, (y + 0.5) / h - 0.4);
  if (!contrast) {
    c.fillStyle = 'rgba(20,9,24,' + Math.max(0, distance * 0.37 - 0.04) + ')';
    c.fillRect(x, y, 1, 1);
    c.fillStyle = accent + (light ? '0d' : '12');
    c.fillRect(x, y, 1, 1);
  }
  line(c, x + 0.006, y + 0.006, 0.988, 0.988, '#13071796', 0.012);
  line(c, x + 0.016, y + 0.016, 0.968, 0.968, light ? '#fff2d9a8' : '#c0a38050', 0.009);
}

function terrain(c: Paint, type: string) {
  if (type === 'portal') {
    disc(c, 0, 0, 0.4, '#1f0448');
    disc(c, 0, 0, 0.38, '#cb70ff');
    disc(c, 0, 0, 0.33, '#471062');
    for (let i = 0; i < 3; i++) {
      c.rotate((Math.PI * 2) / 3);
      c.strokeStyle = '#ffd9ff';
      c.lineWidth = 0.022;
      c.beginPath();
      c.arc(0.085, 0, 0.196, 0.22, Math.PI * 1.4);
      c.stroke();
    }
  } else if (type === 'grate') {
    disc(c, 0, 0, 0.39, '#151625');
    disc(c, 0, 0, 0.34, '#706e76');
    disc(c, 0, 0, 0.31, '#181520');
    c.save();
    c.rotate(0.8);
    c.fillStyle = '#9399ac';
    for (let i = -2; i <= 2; i++) {
      const y = Math.sqrt(0.1 - (i * 0.11) ** 2);
      c.fillRect(0.11 * i - 0.021, -y, 0.042, 2 * y);
    }
    c.restore();
  } else if (type === 'wall') {
    c.fillStyle = '#100d16';
    c.fillRect(-0.45, -0.45, 0.9, 0.9);
    c.fillStyle = '#8d8290';
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 2; i++) c.fillRect(-0.4 + i * 0.41, -0.4 + j * 0.27, 0.38, 0.23);
  } else if (type === 'cup' || type === 'grave' || type === 'wind') {
    disc(c, 0, 0, 0.31, '#191129cc');
    lettering(c, type === 'cup' ? '?' : type === 'grave' ? '✝' : '»', 0, 0.025, 0.52);
  }
}

function loaf(c: Paint) {
  c.save();
  c.rotate(-0.61);
  const shine = c.createLinearGradient(0, -0.2, 0, 0.2);
  shine.addColorStop(0, '#fff5aa');
  shine.addColorStop(0.7, '#ffb039');
  shine.addColorStop(1, '#9e480e');
  c.fillStyle = shine;
  c.beginPath();
  c.ellipse(0, 0, 0.35, 0.197, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#592001';
  c.lineWidth = 0.035;
  c.stroke();
  for (const i of [-1, 0, 1]) {
    c.beginPath();
    c.moveTo(i * 0.135 - 0.027, -0.14);
    c.quadraticCurveTo(i * 0.135 + 0.047, -0.088, i * 0.135 + 0.037, 0.053);
    c.stroke();
  }
  c.restore();
}

function piece2d(c: Paint, u: Fighter) {
  c.save();
  c.scale(0.01, 0.01);
  const glyph = u.hidden ? '?' : pieceGlyph[u.kind] + '\uFE0E';
  c.font = '85px "DejaVu Sans","Segoe UI Symbol","Noto Sans Symbols 2",serif';
  c.fillStyle = u.enemy ? '#1c1128' : '#fff4cd';
  c.strokeStyle = u.enemy ? '#ebbf7b' : '#321c13';
  c.lineWidth = 5;
  c.strokeText(glyph, 0, 4);
  c.fillText(glyph, 0, 4);
  c.restore();
}

function ring(c: Paint, color: string, width: number, r: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.stroke();
}

/** Draw marks in tile space so the same tactical information survives WebGL failure. */
function fissure(c: Paint, edge: number, seed: number) {
  c.save();
  c.rotate((edge * Math.PI) / 2);
  const x = Math.sin(seed * 19) * 0.23;
  c.beginPath();
  c.moveTo(x - 0.117, -0.506);
  c.lineTo(x - 0.037, -0.426);
  c.lineTo(x + 0.068, -0.475);
  c.lineTo(x + 0.121, -0.508);
  c.fillStyle = '#0b0813';
  c.fill();
  const depth = 0.067 * ((seed % 4) + 1);
  c.beginPath();
  c.moveTo(x - 0.037, -0.452);
  c.lineTo(x + 0.073, -0.39);
  c.lineTo(x + 0.018, -0.31);
  c.lineTo(x + 0.125, -0.287 + depth);
  c.moveTo(x + 0.018, -0.31);
  c.lineTo(x - 0.124, -0.235);
  c.lineWidth = 0.041;
  c.strokeStyle = '#0d0917bd';
  c.stroke();
  c.translate(0.016, 0.006);
  c.lineWidth = 0.012;
  c.strokeStyle = '#ffbf83a6';
  c.stroke();
  c.restore();
}

export const hazardMark: Record<string, string> = {
  roots: '♧',
  flood: '≈',
  rewind: '◷',
  abandoned: '♟',
  squirrel: '!',
  tax: '$',
  sweep: '»',
  wind: '»',
  train: '»',
  arc: 'ϟ',
  hex: '✧',
};
function mark(c: Paint, at: number, unit: Fighter | undefined, options: FloorOptions) {
  const { battle: b, selected, legal, flat } = options;
  if (b.targets.includes(at)) {
    c.fillStyle = '#f9af1e72';
    c.fillRect(-0.49, -0.49, 0.98, 0.98);
    c.save();
    c.rotate(Math.PI / 4);
    line(c, -0.316, -0.316, 0.632, 0.632, '#571d04', 0.072);
    line(c, -0.316, -0.316, 0.632, 0.632, '#ffde67', 0.041);
    c.restore();
  }
  if (b.terrain[at]) terrain(c, b.terrain[at]);
  if (b.delayed?.includes(at) && !b.danger.includes(at)) {
    line(c, -0.442, -0.442, 0.884, 0.884, '#284566', 0.067);
    line(c, -0.442, -0.442, 0.884, 0.884, '#85e8ff', 0.034);
    disc(c, 0.31, -0.291, 0.129, '#08203f');
    lettering(c, '◷', 0.31, -0.288, 0.216, '#8eefff');
  }
  if (b.danger.includes(at)) {
    c.fillStyle = '#ec113266';
    c.fillRect(-0.49, -0.49, 0.98, 0.98);
    line(c, -0.466, -0.465, 0.932, 0.931, '#eb2847', 0.05);
    c.fillStyle = '#ffb455';
    for (const side of [-1, 1])
      for (let i = -3; i <= 3; i++) {
        const dx = i * 0.117;
        c.beginPath();
        c.moveTo(dx - 0.043, side * 0.49);
        c.lineTo(dx + 0.018, side * 0.39);
        c.lineTo(dx + 0.065, side * 0.39);
        c.lineTo(dx, side * 0.49);
        c.fill();
      }
    if (!unit) {
      disc(c, 0, 0, 0.195, '#6b0010');
      lettering(c, hazardMark[b.hazard ?? ''] ?? '!', 0, 0.013, 0.354);
    }
  }
  if (b.ban?.[0] === selected && b.ban[1] === at) {
    line(c, -0.436, -0.436, 0.872, 0.872, '#bf72ff', 0.059);
    c.save();
    c.rotate(0.73);
    c.fillStyle = '#be74fa';
    c.fillRect(-0.51, -0.041, 1.02, 0.082);
    c.restore();
  }
  const last = b.fx.find((f) => f.type === 'move');
  if (last && (last.from === at || last.at === at)) {
    c.fillStyle = '#eda92f45';
    c.fillRect(-0.47, -0.47, 0.94, 0.94);
    line(c, -0.47, -0.47, 0.94, 0.94, '#ffd484', 0.036);
  }
  if (unit) {
    c.save();
    c.translate(0.065, 0.032);
    c.scale(1.25, 0.94);
    const shade = c.createRadialGradient(0, 0, 0.18, 0, 0, 0.46);
    shade.addColorStop(0, '#140415cf');
    shade.addColorStop(1, '#10031400');
    disc(c, 0, 0, 0.46, shade);
    c.restore();
    if (unit.boss && !unit.hidden) {
      ring(c, '#ff5d51', 0.054, 0.415);
      if (b.bossPhase === 2) ring(c, '#ffcf54', 0.032, 0.459);
    }
    if (unit.shield) ring(c, '#79e7ff', 0.047, 0.39);
    if (unit.temp) ring(c, '#e785ff', 0.043, 0.36);
  }
  if (selected === at) {
    c.fillStyle = '#ffbf3e84';
    c.fillRect(-0.49, -0.49, 0.98, 0.98);
    line(c, -0.455, -0.455, 0.91, 0.91, '#371608', 0.086);
    line(c, -0.455, -0.455, 0.91, 0.91, '#fff4ae', 0.055);
  }
  if (legal.includes(at)) {
    const color = unit?.enemy ? '#ff5151' : '#69ffdd';
    c.fillStyle = color + '49';
    c.fillRect(-0.485, -0.485, 0.97, 0.97);
    if (unit || b.bread.includes(at) || b.danger.includes(at) || b.targets.includes(at)) {
      line(c, -0.422, -0.422, 0.844, 0.844, '#0d0a1e', 0.096);
      line(c, -0.422, -0.422, 0.844, 0.844, color, 0.06);
    } else {
      disc(c, 0, 0, 0.139, '#071f27');
      disc(c, 0, 0, 0.106, color);
      disc(c, 0, 0, 0.041, '#fff');
    }
  }
  if (flat && unit) {
    piece2d(c, unit);
    if (b.charged && unit.kind === 'pawn' && !unit.hidden) {
      c.fillStyle = '#ff2710';
      c.fillRect(-0.224, 0.09, 0.448, 0.079);
      line(c, -0.224, 0.09, 0.448, 0.079, '#ffa148', 0.011);
    }
  }
  if (b.bread.includes(at)) {
    c.save();
    if (unit || b.danger.includes(at)) {
      c.translate(-0.26, 0.24);
      c.scale(0.68, 0.68);
    }
    loaf(c);
    c.restore();
  }
  if (unit?.evo && !unit.hidden && flat) {
    disc(c, -0.3, -0.31, 0.14, '#7a2a94');
    lettering(c, unit.mutation ? '✹' : '✦', -0.3, -0.3, 0.25, unit.mutation ? '#fff369' : WHITE);
  }
}

/** One canvas texture for the entire tabletop, rendered only on state changes. */
export function makeFloor(invalidate: () => void) {
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d')!;
  const atlas = new Image(),
    grain = new Image();
  atlas.onload = grain.onload = invalidate;
  atlas.src = marble;
  grain.src = wood;
  function paint(options: FloorOptions) {
    const { battle: b, coordinates, contrast } = options;
    const { w, h } = b;
    const ppu = options.ppu ?? 152;
    canvas.width = Math.round((w + RAIL * 2) * ppu);
    canvas.height = Math.round((h + RAIL * 2) * ppu);
    c.scale(canvas.width / (w + RAIL * 2), canvas.height / (h + RAIL * 2));
    c.translate(RAIL, RAIL);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const d = b.spec.district;
    const accent = b.storm || b.bossPhase === 2 ? '#ff2650' : districtLight[d];
    frame(c, w, h, grain, accent, coordinates, d);
    for (let at = 0; at < w * h; at++) {
      const x = at % w,
        y = Math.floor(at / w);
      if (b.holes.includes(at)) {
        c.clearRect(x, y, 1, 1);
        continue;
      }
      stone(c, x, y, w, h, atlas, (x + y) % 2 === 0, accent, contrast, d);
      c.save();
      c.translate(x + 0.5, y + 0.5);
      if (!contrast) {
        const neighbours = [at - w, x + 1 < w ? at + 1 : -1, at + w, x > 0 ? at - 1 : -1];
        neighbours.forEach((i, edge) => {
          if (b.holes.includes(i)) fissure(c, edge, at + edge);
        });
        if (b.storm?.startsWith('Fault') && b.danger.includes(at))
          for (let j = 0; j < 4; j++) fissure(c, j, at + j);
      }
      mark(
        c,
        at,
        b.units.find((u) => u.at === at),
        options,
      );
      c.restore();
    }
  }
  return {
    canvas,
    paint,
    dispose() {
      atlas.onload = grain.onload = null;
      canvas.width = canvas.height = 0;
    },
  };
}
