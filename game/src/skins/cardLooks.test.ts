import { describe, expect, it } from 'vitest';
import { chessEngine, MODIFIER_IDS, stylesFor, type Color, type GameState } from '@pigeon-chess/game-core';
import { cardLooks, GOLD_LOOK, GOLD_MASTERY, CLOAK_LOOKS, LAVA_LOOKS, MINES_LOOKS, MINE_COLORS, PIGEON_HOP_LOOK, PIGEON_LOOKS, YEET_LOOKS } from './cardLooks';
import { previewLook } from '../components/Scrapbook/StylePreview';

function withCards(cards: [string, Color | null][]): GameState {
  const state = chessEngine.getInitialState();
  return { ...state, activeModifiers: cards.map(([id, sourceColor]) => ({ id, sourceColor })) as GameState['activeModifiers'] };
}

describe('cardLooks', () => {
  it('shows the drafter\'s Style on a shared card, for both players', () => {
    const state = withCards([[MODIFIER_IDS.floorIsLava, 'black'], [MODIFIER_IDS.minesweeper, 'white']]);
    const styles = {
      white: { [MODIFIER_IDS.floorIsLava]: 'style:lava_magma', [MODIFIER_IDS.minesweeper]: 'style:mines_flowers' },
      black: { [MODIFIER_IDS.floorIsLava]: 'style:lava_cold' },
    };
    for (const viewer of ['white', 'black'] as const) {
      expect(cardLooks(state, styles, viewer)).toMatchObject({ lava: 'cold', mines: 'flowers' });
    }
  });

  it('keys owner cards by their owner', () => {
    const state = withCards([[MODIFIER_IDS.yeet, 'white'], [MODIFIER_IDS.hatofulGambit, 'black']]);
    const styles = {
      white: { [MODIFIER_IDS.yeet]: 'style:yeet_barge', [MODIFIER_IDS.hatofulGambit]: 'style:hatoful_rock' },
      black: { [MODIFIER_IDS.yeet]: 'style:yeet_windup', [MODIFIER_IDS.hatofulGambit]: 'style:hatoful_wood' },
    };
    const looks = cardLooks(state, styles, 'black');
    expect(looks.yeet).toEqual({ white: 'barge' });
    expect(looks.pigeons).toEqual({ black: 'wood' });
  });

  it('draws a cloak Style only for its owner', () => {
    const state = withCards([[MODIFIER_IDS.invisibilityCloak, 'white']]);
    const styles = { white: { [MODIFIER_IDS.invisibilityCloak]: 'style:cloak_smoke' } };
    expect(cardLooks(state, styles, 'white').cloak).toBe('smoke');
    expect(cardLooks(state, styles, 'black').cloak).toBeUndefined();
    expect(cardLooks(state, styles, null).cloak).toBeUndefined();
  });

  it('turns a Style gold at Mastery 5 of the side whose Style shows', () => {
    const state = withCards([[MODIFIER_IDS.floorIsLava, 'black'], [MODIFIER_IDS.minesweeper, 'white'], [MODIFIER_IDS.yeet, 'white'], [MODIFIER_IDS.hatofulGambit, 'black'], [MODIFIER_IDS.invisibilityCloak, 'white']]);
    const styles = {
      white: { [MODIFIER_IDS.minesweeper]: 'style:mines_flowers', [MODIFIER_IDS.yeet]: 'style:yeet_barge', [MODIFIER_IDS.invisibilityCloak]: 'style:cloak_shimmer' },
      black: { [MODIFIER_IDS.floorIsLava]: 'style:lava_cold', [MODIFIER_IDS.hatofulGambit]: 'style:hatoful_wood' },
    };
    const mastery = {
      white: { [MODIFIER_IDS.minesweeper]: GOLD_MASTERY, [MODIFIER_IDS.yeet]: GOLD_MASTERY - 1, [MODIFIER_IDS.invisibilityCloak]: GOLD_MASTERY, [MODIFIER_IDS.floorIsLava]: GOLD_MASTERY },
      black: { [MODIFIER_IDS.floorIsLava]: GOLD_MASTERY - 1, [MODIFIER_IDS.hatofulGambit]: GOLD_MASTERY },
    };
    const looks = cardLooks(state, styles, 'white', mastery);
    // Lava shows black's Style, and black's Lava is not at Mastery 5 (white's level does not count).
    expect(looks.gold).toEqual({ mines: true, pigeons: { black: true }, cloak: true });
    // The cloak's gold, like its Style, is only for its owner.
    expect(cardLooks(state, styles, 'black', mastery).gold).toEqual({ mines: true, pigeons: { black: true } });
  });

  it('never turns gold without a Style, or without Mastery', () => {
    const state = withCards([[MODIFIER_IDS.floorIsLava, 'white']]);
    const top = { white: { [MODIFIER_IDS.floorIsLava]: 10 } };
    expect(cardLooks(state, { white: {} }, 'white', top).gold).toBeUndefined();
    expect(cardLooks(state, { white: { [MODIFIER_IDS.floorIsLava]: 'style:lava_magma' } }, 'white').gold).toBeUndefined();
    expect(cardLooks(state, { white: { [MODIFIER_IDS.floorIsLava]: 'style:lava_magma' } }, 'white', top).gold).toEqual({ lava: true });
  });

  it('keeps gold off cyan, teal and the no-Style yellow hop ring, on a dark edge', () => {
    expect(GOLD_LOOK.gold).not.toBe(PIGEON_HOP_LOOK.ring);
    const lum = (h: string) => {
      const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
    };
    const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
    expect(ratio(GOLD_LOOK.gold, GOLD_LOOK.edge)).toBeGreaterThanOrEqual(4.5);
    // Harbour squares: the dark edge carries the 3:1 against both.
    expect(ratio(GOLD_LOOK.edge, '#e3eaf3')).toBeGreaterThanOrEqual(3);
    expect(ratio(GOLD_LOOK.edge, '#7d9cc2')).toBeGreaterThanOrEqual(3);
  });

  it('shows nothing for cards not in play or with no Style', () => {
    const state = withCards([]);
    expect(cardLooks(state, { white: { [MODIFIER_IDS.floorIsLava]: 'style:lava_cold' } }, 'white')).toEqual({});
    expect(cardLooks(withCards([[MODIFIER_IDS.floorIsLava, 'white']]), undefined, 'white')).toEqual({});
  });

  it('has a board look and a preview for every launch Style', () => {
    const looks = { ...LAVA_LOOKS, ...MINES_LOOKS, ...YEET_LOOKS, ...CLOAK_LOOKS, ...PIGEON_LOOKS };
    for (const card of [MODIFIER_IDS.floorIsLava, MODIFIER_IDS.minesweeper, MODIFIER_IDS.yeet, MODIFIER_IDS.invisibilityCloak, MODIFIER_IDS.hatofulGambit]) {
      expect(stylesFor(card)).toHaveLength(2);
      expect(previewLook(card, null)).toBeTruthy();
      for (const style of stylesFor(card)) {
        const look = previewLook(card, style.id)!;
        expect(look).toBeTruthy();
        const name = look.split(':')[1]!;
        expect(Object.keys(looks)).toContain(name);
      }
    }
  });

  it('keeps cyan and teal for fog: no Style colour (or the base hop ring) is cyan or teal', () => {
    const hues: string[] = [];
    const walk = (value: unknown) => {
      if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) hues.push(value);
      else if (value && typeof value === 'object') Object.values(value).forEach(walk);
    };
    walk([LAVA_LOOKS, MINES_LOOKS, YEET_LOOKS, CLOAK_LOOKS, PIGEON_LOOKS, PIGEON_HOP_LOOK]);
    for (const color of hues) {
      const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255) as [number, number, number];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      if (max - min < 0.12) continue; // greys
      const d = max - min;
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      const hue = (h * 60 + 360) % 360;
      expect(hue < 160 || hue > 200, `${color} is cyan or teal`).toBe(true);
    }
  });

  it('keeps the base hop ring readable and off cyan and teal in protan, deutan and tritan vision', () => {
    // Machado et al. (2009) full-severity matrices, on linear RGB.
    const SIMS: Record<string, number[][]> = {
      protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
      deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
      tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
    };
    const linear = (color: string) => [1, 3, 5].map(i => {
      const c = parseInt(color.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    const see = (m: number[][], rgb: number[]) => m.map(row => Math.min(1, Math.max(0, row[0]! * rgb[0]! + row[1]! * rgb[1]! + row[2]! * rgb[2]!)));
    const luminance = ([r, g, b]: number[]) => 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    const gamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
    for (const [name, m] of Object.entries(SIMS)) {
      const ring = see(m, linear(PIGEON_HOP_LOOK.ring));
      const edge = see(m, linear(PIGEON_HOP_LOOK.edge));
      const contrast = (luminance(ring) + 0.05) / (luminance(edge) + 0.05);
      expect(contrast, `${name}: ring on its edge`).toBeGreaterThanOrEqual(4.5);
      const [r, g, b] = ring.map(gamma) as [number, number, number];
      const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
      if (d < 0.12) continue;
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      const hue = (h * 60 + 360) % 360;
      expect(hue < 160 || hue > 200, `${name}: ring reads as cyan or teal (${hue.toFixed(0)})`).toBe(true);
    }
  });

  it('keeps every Minesweeper clue number readable on its disc in each Style (flat and 3D badges)', () => {
    const luminance = (color: string) => {
      const [r, g, b] = [1, 3, 5].map(i => {
        const c = parseInt(color.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      }) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: string, b: string) => {
      const [x, y] = [luminance(a), luminance(b)];
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    };
    for (const [style, look] of Object.entries(MINES_LOOKS)) {
      for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
        const color = MINE_COLORS[n] ?? '#ffffff';
        expect(contrast(color, look.disc), `${style}: ${n} on its disc`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
