"""Draws the pigeon avatar frames as 64x64 pixel art (docs/progression.md section 5).

A frame is the back layer of the avatar: a round badge with a pale backdrop and a
thick ring, so it reads at 24 px in chat and still has detail at 96 px in the
editor. The ring is round, so it fits square and round avatar holders alike.
Hats and the body sit on top of it. Run from the repo root:

    python3 game/scripts/draw-avatar-frames.py

Writes game/src/assets/avatar-frames/<frame id without "frame:">.png.
"""
import math
from pathlib import Path
from PIL import Image

S = 64
C = 31.5  # centre of the 64 grid
R_OUT = 31.6  # outer edge of the ring
R_IN = 25.6  # inner edge: a 6 px ring stays about 2 px wide at 24 px
HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'src' / 'assets' / 'avatar-frames'
INK = '#1b1a22'


def hexc(h, a=255):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


def polar(x, y):
    dx, dy = x - C, y - C
    # 0 at the top, going clockwise, in turns (0 to 1)
    return math.hypot(dx, dy), (math.atan2(dx, -dy) / (2 * math.pi)) % 1


def badge(backdrop, ring, edge=INK):
    """The round badge: backdrop inside, ring(x, y, r, turn, depth) on the band, a 1 px ink edge both sides."""
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    for y in range(S):
        for x in range(S):
            r, t = polar(x, y)
            if r > R_OUT:
                continue
            if r > R_OUT - 1 or (R_IN - 1 < r <= R_IN):
                img.putpixel((x, y), hexc(edge))
            elif r > R_IN:
                depth = (r - R_IN) / (R_OUT - 1 - R_IN)  # 0 inner, 1 outer
                img.putpixel((x, y), hexc(ring(x, y, r, t, depth)))
            else:
                img.putpixel((x, y), hexc(backdrop(x, y, r, t)) if callable(backdrop) else hexc(backdrop))
    return img


def lit(x, y, light, mid, dark):
    """Light from the top left, like the rest of the game."""
    k = (x - C) + (y - C)
    return light if k < -14 else dark if k > 14 else mid


def stamp(img, cx, cy, rows, colours):
    """Small pixel motif: rows of characters, '.' is clear, others index colours."""
    h, w = len(rows), len(rows[0])
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch != '.':
                img.putpixel((round(cx - w / 2 + i), round(cy - h / 2 + j)), hexc(colours[ch]))


def around(n, start=0.0, radius=None):
    radius = radius if radius is not None else (R_IN + R_OUT - 1) / 2
    for k in range(n):
        a = (start + k / n) * 2 * math.pi
        yield k, C + radius * math.sin(a), C - radius * math.cos(a)


# ---- achievement frames already in the catalog ---------------------------------

def bronze():
    return badge('#f1e2cc', lambda x, y, r, t, d: lit(x, y, '#e0a86a', '#b87a3e', '#7e4f22') if 0.25 < d < 0.75 else lit(x, y, '#c88b4e', '#9b6530', '#6a4119'))


def full_set():
    def ring(x, y, r, t, d):
        return '#f2ead8' if int(t * 24) % 2 == 0 else '#3a2818'
    return badge('#ece6d8', ring)


def fridge_magnet():
    colours = ['#d8433a', '#f0b02c', '#2f6fb8', '#3f9b4a']
    img = badge('#fbf8ef', lambda x, y, r, t, d: '#e9e6df' if d < 0.5 else '#d2cec6')
    # Four letter magnets on the ring: chunky blobs with a shine.
    blob = ['.aaaa.', 'aaaaaa', 'aaaaaa', 'aaaaaa', '.aaaa.']
    shine = ['......', '.b....', '......', '......', '......']
    for k, x, y in around(8, 1 / 16):
        stamp(img, x, y, blob, {'a': colours[k % 4]})
        stamp(img, x, y, shine, {'b': '#ffffff'})
    return img


def parchment_gold():
    def ring(x, y, r, t, d):
        if d > 0.7:
            return lit(x, y, '#f6d77a', '#d9a93a', '#a67a1c')
        return '#e8d9b4' if (x + y) % 5 else '#d8c79e'
    return badge('#f4ecd9', ring)


def full_deck():
    img = badge('#ece6f4', lambda x, y, r, t, d: lit(x, y, '#6b4aa8', '#4f3486', '#36225e'))
    cats = ['#e8a23a', '#c0392b', '#3a9de8', '#7c3ae8', '#3ae87c']
    card = ['ppppp', 'pwwwp', 'pwcwp', 'pcccp', 'pwcwp', 'pwwwp', 'ppppp']
    for k, x, y in around(8, 1 / 16):
        stamp(img, x, y, card, {'p': INK, 'w': '#faf7f0', 'c': cats[k % 5]})
    return img


def aurora():
    bands = ['#3fd07a', '#8be36a', '#c8f080', '#e888d8', '#b070f0', '#7b5ce0', '#4fbf8a']

    def ring(x, y, r, t, d):
        k = (t * len(bands) + d * 1.5) % len(bands)
        return bands[int(k)]

    def back(x, y, r, t):
        return '#eef4f6' if y > 22 else '#e6eef4'
    img = badge(back, ring, edge='#24203a')
    for _, x, y in around(6, 0.08, R_OUT - 2):
        img.putpixel((round(x), round(y)), hexc('#ffffff'))
    return img


# ---- Story Tower clears --------------------------------------------------------

def tower1():
    """Crayon Frame: Wren's scribbled ring in her crayons."""
    crayons = ['#e2574c', '#f2a93b', '#5b8fd8', '#57b05e', '#9b6ad0']

    def ring(x, y, r, t, d):
        wobble = math.sin(t * 2 * math.pi * 9) * 0.25 + d
        c = crayons[int(t * 10) % len(crayons)]
        return c if 0.12 < wobble < 0.9 else '#fbf3e4'
    return badge('#fdf7ea', ring, edge='#4a3a5c')


def tower2():
    """Clockwork Frame: a brass bezel with twelve hour marks."""
    def ring(x, y, r, t, d):
        tick = min(t * 12 % 1, 1 - t * 12 % 1) < 0.07
        if tick and d < 0.75:
            return '#2b1a0c'
        return lit(x, y, '#f0c96a', '#c8973a', '#8a6420')
    img = badge('#f6ecd6', ring)
    stamp(img, C, 2.5, ['.ii.', 'iggi', '.ii.'], {'i': INK, 'g': '#f0c96a'})  # the winding crown
    return img


def tower3():
    """Garden Frame: a mossy vine with leaves and small toadstools."""
    def ring(x, y, r, t, d):
        twist = math.sin(t * 2 * math.pi * 7) * 0.35 + 0.5
        return '#4f8a3a' if abs(d - twist) < 0.28 else '#2e5a2a'
    img = badge('#eef3e4', ring, edge='#1f2a1a')
    leaf = ['.ll', 'lld', 'ld.']
    shroom = ['..rrr..', '.rrwrr.', 'rwrrrwr', '..sss..', '..sss..']
    for k, x, y in around(12, 0.02):
        if k % 3 == 1:
            stamp(img, x, y, shroom, {'r': '#c8402f', 'w': '#fbf3e4', 's': '#efe2c4'})
        else:
            stamp(img, x, y, leaf, {'l': '#8cc864', 'd': '#5a9a3e'})
    return img


def tower4():
    """Mirror Frame: polished silver on violet slate, with a few glints."""
    def ring(x, y, r, t, d):
        if d > 0.6:
            return lit(x, y, '#f2f3f8', '#c4c8d6', '#8a90a6')
        return '#545a74' if int(t * 32) % 2 else '#5e6482'
    img = badge('#e6e8ef', ring, edge='#2a2c3c')
    for _, x, y in around(4, 0.125, R_OUT - 2.5):
        stamp(img, x, y, ['.w.', 'www', '.w.'], {'w': '#ffffff'})
    return img


def tower5():
    """Ink Frame: an ink-black ring with a murmuration of small birds flying round it."""
    img = badge('#f2ead8', lambda x, y, r, t, d: '#1c1830' if d < 0.85 else '#3b3460')
    bird = ['bb...bb', '..b.b..', '...b...']
    for _, x, y in around(9, 0.03):
        stamp(img, x, y, bird, {'b': '#f2ead8'})
    return img


# ---- Ranked and the Coach ------------------------------------------------------

def ladder():
    """Climber's Frame (1400 ELO): steel blue with ladder rungs."""
    def ring(x, y, r, t, d):
        if d < 0.2 or d > 0.8:
            return '#cfd9e8'
        return '#cfd9e8' if int(t * 28) % 2 == 0 and 0.2 <= d <= 0.8 and min(t * 28 % 1, 1 - t * 28 % 1) < 0.22 else '#2f5f9e'
    return badge('#eaf0f8', ring, edge='#14233a')


def city():
    """City Master Frame (1600 ELO): night navy with a gold rim and stars."""
    def ring(x, y, r, t, d):
        if d > 0.72:
            return lit(x, y, '#f6d77a', '#d9a93a', '#a67a1c')
        return '#13284a'
    img = badge('#e8eef8', ring, edge='#0b1426')
    for k, x, y in around(10, 0.05, (R_IN + R_OUT - 2) / 2 - 0.5):
        stamp(img, x, y, ['.s.', 'sws', '.s.'] if k % 2 == 0 else ['w'], {'s': '#f0c040', 'w': '#fff4c8'})
    return img


def graduate():
    """Graduate Frame (Coach): a blue ring wrapped in a laurel wreath."""
    img = badge('#eef3fa', lambda x, y, r, t, d: lit(x, y, '#4a8ad0', '#2f6db3', '#1f5590'))
    leaf = ['..gg', '.ggd', 'ggd.', 'gd..']
    for k, x, y in around(14, 0.0, R_IN + 2.5):
        if 0.4 < k / 16 < 0.6:  # the wreath opens at the bottom
            continue
        stamp(img, x, y, leaf if x < C else [row[::-1] for row in leaf], {'g': '#6fb25a', 'd': '#3f7f36'})
    stamp(img, C, R_OUT * 2 - 3, ['yyy', 'yry', 'yyy'], {'y': '#f0c040', 'r': '#c8402f'})  # the ribbon knot
    return img


def breadcrumb_bloom():
    """Breadcrumb Bloom (Mythic): a toasted crust ring, and a small cloud of crumbs
    rising on a stalk at the upper left, clear of the pigeon's head."""
    def ring(x, y, r, t, d):
        if d > 0.7:
            return lit(x, y, '#e8b878', '#c88a48', '#8a5420')  # crust
        return '#f4dcae' if (x * 7 + y * 3) % 5 else '#d8a868'  # crumb with toasted flecks
    img = badge('#f8eedc', ring, edge='#3a2410')
    crumb = {'c': '#dca462', 'd': '#8a5420', 'l': '#fbe8c4', 'i': '#3a2410'}
    cloud = [
        '....iiiiiiii....',
        '..iillccccllii..',
        '.ilccccdccccclli',
        'ilccdccccccdccci',
        'icccccccdcccccdi',
        'iccdccccccccdcci',
        '.icccdccccdccci.',
        '..iiccccccccii..',
        '....iiicciii....',
        '......icdi......',
        '......icci......',
        '......idci......',
        '.....iccdci.....',
        '...iiccccccii...',
        '..iccdcccdccci..',
        '..iiiiiiiiiiii..',
    ]
    stamp(img, 15, 15, cloud, crumb)
    for x, y in ((6, 9), (22, 4), (12, 3)):
        img.putpixel((x, y), hexc('#d8a868'))  # loose crumbs drifting up
    return img


FRAMES = {
    'bronze': bronze, 'full_set': full_set, 'fridge_magnet': fridge_magnet, 'parchment_gold': parchment_gold,
    'full_deck': full_deck, 'aurora': aurora,
    'tower1': tower1, 'tower2': tower2, 'tower3': tower3, 'tower4': tower4, 'tower5': tower5,
    'ladder': ladder, 'city': city, 'graduate': graduate,
    'breadcrumb_bloom': breadcrumb_bloom,
}


def plain():
    """The default frame for a player with none: a pale sky badge in a plain slate ring.
    Not an item, so it lives with the Park art, not in avatar-frames."""
    return badge('#e6eef7', lambda x, y, r, t, d: lit(x, y, '#9db3cc', '#6f87a3', '#4b6079') if 0.25 < d < 0.75 else lit(x, y, '#7f97b2', '#5a7290', '#3d506a'))


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, draw in FRAMES.items():
        img = draw()
        img.save(OUT / f'{name}.png')
        print('wrote', OUT / f'{name}.png')
    park = OUT.parent / 'park' / 'default-frame.png'
    plain().save(park)
    print('wrote', park)


if __name__ == '__main__':
    build()
