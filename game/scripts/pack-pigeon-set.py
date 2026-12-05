#!/usr/bin/env python3
"""
Packs the Pigeon Set's raw PixelLab frames into board sprite sheets.

In:  art/pieces/pigeon_pixel/<type>-<color>/<state>/<dir>/<frame>.png (64x64, as made)
Out: game/src/assets/pieces/sprites/<type>-<color>-<d>.png and .json (art direction 5.4)
     game/src/assets/pieces/sprites/<type>-<color>.png (frame 0 at 128x128, for menus)

The home facing (White south, Black north) also makes the menu still. The other
facing is packed too when its raw rows exist, so the board can turn each army to
face the other (the side at the bottom faces north, the side at the top south).
Each frame goes into a 128x128 cell at 2x nearest-neighbour. One row per state:
0 idle, 1 selected, 2 move, 3 capture, 4 hit, 5 blocked, 6 check (kings),
7 move east, 8 move west, 9 capture east, 10 capture west (the sideways rows the web
board plays when a piece moves sideways). East and west idle stay in the raw frames
for the Godot port.
The E001 Pigeon has one raw folder (`pigeon`) for both sides: White uses its south
frames and Black its north frames, with the Black rim.
Black pieces get a 1 px light rim (2 px in the sheet) so they read on dark squares,
matching the Black side rule: dark body, light outline.

Run from the repo root: python3 game/scripts/pack-pigeon-set.py
"""
import json
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, 'art/pieces/pigeon_pixel')
OUT = os.path.join(ROOT, 'game/src/assets/pieces/sprites')
CELL = 128
SCALE = 2
RIM = (236, 228, 212, 255)  # Full Pigeon Set's Black outline, #ece4d4

# State: (row, raw frames to use, fps, loops). Raw frame 0 is the still pose.
STATES = {
    'idle': (0, [0, 1, 2, 3], 6, True),
    'selected': (1, [2, 3, 4, 3], 8, True),
    'move': (2, [1, 2, 3, 4, 5, 6], 24, False),
    'capture': (3, [1, 2, 3, 4, 5, 6], 20, False),
    'hit': (4, [1, 2, 3, 4], 16, False),
    'blocked': (5, [1, 2, 3, 4], 8, True),
    'check': (6, [1, 2, 3, 4], 8, True),
    'move-e': (7, [1, 2, 3, 4, 5, 6], 24, False),
    'move-w': (8, [1, 2, 3, 4, 5, 6], 24, False),
    'capture-e': (9, [1, 2, 3, 4, 5, 6], 20, False),
    'capture-w': (10, [1, 2, 3, 4, 5, 6], 20, False),
}
# The raw folder and direction for each state (the move row was made as a hop).
# None: the piece's board direction.
RAW_STATE = {
    'move': ('hop', None), 'move-e': ('hop', 'east'), 'move-w': ('hop', 'west'),
    'capture-e': ('capture', 'east'), 'capture-w': ('capture', 'west'),
}
# Raw folder name -> game piece type, where they differ.
TYPE = {'royal-guard': 'royal_guard'}


def rimmed(im: Image.Image) -> Image.Image:
    """Adds a 1 px light ring around the opaque pixels."""
    a = im.getchannel('A').point(lambda v: 255 if v > 0 else 0)
    ring = Image.new('L', im.size, 0)
    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        ring.paste(255, (0, 0), a.transform(im.size, Image.AFFINE, (1, 0, dx, 0, 1, dy)))
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    out.paste(Image.new('RGBA', im.size, RIM), (0, 0), ring)
    out.alpha_composite(im)
    return out


def frame(piece: str, state: str, direction: str, index: int, black: bool) -> Image.Image:
    im = Image.open(os.path.join(RAW, piece, state, direction, f'{index:03d}.png')).convert('RGBA')
    if black:
        im = rimmed(im)
    return im.resize((im.width * SCALE, im.height * SCALE), Image.NEAREST)


def raw_of(state: str, direction: str) -> tuple:
    folder, d = RAW_STATE.get(state, (state, None))
    return folder, d or direction


def pack(piece: str, color: str, direction: str, still: bool = True) -> None:
    black = color == 'black'
    present = {s: v for s, v in STATES.items()
               if os.path.isdir(os.path.join(RAW, piece, *raw_of(s, direction)))}
    d = direction[0]
    base = piece if piece == 'pigeon' else piece[: -len(color) - 1]
    out = f'{TYPE.get(base, base)}-{color}'
    rows = max(v[0] for v in present.values()) + 1
    cols = max(len(v[1]) for v in present.values())
    sheet = Image.new('RGBA', (cols * CELL, rows * CELL), (0, 0, 0, 0))
    states = {}
    for state, (row, picks, fps, loop) in present.items():
        rects = []
        for col, index in enumerate(picks):
            folder, frame_dir = raw_of(state, direction)
            im = frame(piece, folder, frame_dir, index, black)
            x, y = col * CELL, row * CELL
            sheet.alpha_composite(im, (x + (CELL - im.width) // 2, y + (CELL - im.height) // 2))
            rects.append({'x': x, 'y': y, 'w': CELL, 'h': CELL})
        states[state] = {'row': row, 'fps': fps, 'loop': loop, 'frames': rects}
    name = f'{out}-{d}'
    sheet.save(os.path.join(OUT, f'{name}.png'), optimize=True)
    with open(os.path.join(OUT, f'{name}.json'), 'w') as f:
        json.dump({
            'image': f'{name}.png',
            'frameSize': CELL,
            'scale': SCALE,
            'direction': direction,
            'fps': 12,
            'states': states,
            'source': f'art/pieces/pigeon_pixel/{piece}',
        }, f, indent=1)
        f.write('\n')
    if still:
        frame(piece, 'idle', direction, 0, black).save(os.path.join(OUT, f'{out}.png'), optimize=True)
    print(name, sheet.size, ', '.join(states))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for piece in sorted(os.listdir(RAW)):
        if not os.path.isdir(os.path.join(RAW, piece)):
            continue
        colors = ['white', 'black'] if piece == 'pigeon' else ['black' if piece.endswith('-black') else 'white']
        for color in colors:
            home, other = ('north', 'south') if color == 'black' else ('south', 'north')
            pack(piece, color, home)
            # The other facing (pass 3), for the side at the other end of the board.
            if os.path.isdir(os.path.join(RAW, piece, 'idle', other)):
                pack(piece, color, other, still=False)
