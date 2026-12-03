"""Draws the Tower 2 (Clocktower) story avatars as 64x64 pixel art, front facing.

Same hand-drawn style as the Tower 1 cast: it reuses the canvas and helpers in
draw-story-avatars.py. Run from the repo root:

    python3 game/scripts/draw-tower2-avatars.py

Writes game/src/assets/characters/<id>/south.png for each character below.
The Carrier and the Clock Shop keeper are pigeons made with PixelLab (see
docs/art/sprite-list.md), not drawn here.
"""
import importlib.util
import math
from pathlib import Path

_spec = importlib.util.spec_from_file_location('avatars', Path(__file__).with_name('draw-story-avatars.py'))
A = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(A)
Canvas, SKIN, SKIN_DARK, SKIN_BROWN, OUT = A.Canvas, A.SKIN, A.SKIN_DARK, A.SKIN_BROWN, A.OUT
shadow, eyes, kid, mouth, smile, cheeks = A.shadow, A.eyes, A.kid, A.mouth, A.smile, A.cheeks

BRASS = '#d8a83a'
BRASS_DARK = '#9a6e22'
INK = '#2a1f2e'


def adult(c, *, coat, trousers, shoes='#1c1a22', skin=SKIN, hands=True, ox=0):
    """An adult body like Viktor's: legs, coat, arms. Head is drawn by `adult_head`."""
    c.rect(25 + ox, 46, 30 + ox, 59, trousers)
    c.rect(34 + ox, 46, 39 + ox, 59, trousers)
    c.rrect(23 + ox, 58, 30 + ox, 61, shoes)
    c.rrect(34 + ox, 58, 41 + ox, 61, shoes)
    c.rrect(20 + ox, 30, 44 + ox, 49, coat, r=4)
    c.rrect(15 + ox, 32, 21 + ox, 47, coat, r=2)
    c.rrect(43 + ox, 32, 49 + ox, 47, coat, r=2)
    if hands:
        c.rrect(15 + ox, 46, 21 + ox, 49, skin, r=2)
        c.rrect(43 + ox, 46, 49 + ox, 49, skin, r=2)


def adult_head(c, skin=SKIN, ox=0, cy=18):
    c.rect(29 + ox, cy + 9, 35 + ox, cy + 12, skin)
    c.ellipse(32 + ox, cy, 10, 11, skin)
    c.ellipse(21.5 + ox, cy + 1, 1.8, 2.5, skin)
    c.ellipse(42.5 + ox, cy + 1, 1.8, 2.5, skin)


def ring(c, cx, cy, r, col, step=15):
    for a in range(0, 360, step):
        c.put(round(cx + r * math.cos(math.radians(a))), round(cy + r * math.sin(math.radians(a))), col, flat=True)


# ---------------------------------------------------------------- characters

def ignatius():
    """Ignatius Ledger, the Archivist: half-moon glasses, cardigan, ledger, Folio on his shoulder."""
    c = Canvas()
    shadow(c)
    card = '#6a5a7a'
    adult(c, coat=card, trousers='#3a3440', shoes='#2a1e1a')
    # shirt and dark green tie under the cardigan
    c.poly([(27, 30), (37, 30), (32, 38)], '#eee6d6')
    c.rect(31, 32, 32, 37, '#2e5a3a')
    # cardigan buttons and leather elbow patches
    for y in (39, 43, 47):
        c.put(32, y, '#c8b088', flat=True)
    c.rrect(15, 40, 20, 44, '#7a4a2a', r=1)
    c.rrect(44, 40, 49, 44, '#7a4a2a', r=1)
    # inky fingers
    for x in (16, 18, 20):
        c.put(x, 49, '#2a2a5a', flat=True)
    # the big ledger held open at the waist
    c.rrect(21, 44, 43, 52, '#5a2a22', r=1)
    c.rect(22, 44, 31, 50, '#f4ead0')
    c.rect(33, 44, 42, 50, '#f4ead0')
    c.rect(32, 44, 32, 51, '#3a1a14', flat=True)
    for y in (46, 48):
        c.rect(23, y, 30, y, '#8a8aa8', flat=True)
        c.rect(34, y, 41, y, '#8a8aa8', flat=True)
    adult_head(c)
    # thin white hair round the sides, bald on top
    hair = '#e4e4ea'
    c.rect(21, 13, 23, 20, hair)
    c.rect(41, 13, 43, 20, hair)
    c.ellipse(32, 9, 7, 2, hair, y_to=9)
    # fountain pen behind the right ear
    c.line(42, 10, 46, 17, '#1e2a4a')
    c.put(46, 18, BRASS, flat=True)
    # half-moon spectacles low on the nose, calm eyes above them
    c.line(26, 17, 30, 17, '#8a8a96', flat=True)
    c.line(34, 17, 38, 17, '#8a8a96', flat=True)
    c.rect(28, 18, 29, 19, INK, flat=True)
    c.rect(35, 18, 36, 19, INK, flat=True)
    for gx in (28, 36):
        c.rect(gx - 2, 21, gx + 2, 21, BRASS_DARK, flat=True)
        c.put(gx - 2, 20, BRASS_DARK, flat=True)
        c.put(gx + 2, 20, BRASS_DARK, flat=True)
        c.rect(gx - 1, 20, gx + 1, 20, '#dfe8f2', flat=True)
    c.rect(31, 20, 33, 20, BRASS_DARK, flat=True)
    c.put(32, 22, SKIN_DARK, flat=True)
    mouth(c, 25, 30, 34, '#7a3434')
    # Folio: a small grey pigeon on his left shoulder in a green eyeshade
    c.ellipse(15, 26, 5, 4, '#8a90a2')
    c.ellipse(13, 21, 3.5, 3.5, '#8a90a2')
    c.rect(9, 20, 10, 21, '#d89a5a')
    c.put(12, 21, INK, flat=True)
    c.rect(10, 17, 16, 18, '#3a9a5a')
    c.rect(9, 19, 17, 19, '#2e7a46')
    c.put(15, 25, '#5a8a7a', flat=True)
    c.rect(13, 30, 13, 31, '#d86a6a')
    c.rect(17, 30, 17, 31, '#d86a6a')
    return c


def penny():
    """Penny Farthing, 15: the bell-ringer's apprentice, always running late, coil of rope."""
    c = Canvas()
    shadow(c)
    kid(c, shirt='#c8743a', trousers='#3a4a6a', shoes='#5a3a2a', socks='#e8e0d0', head_cy=22, head_r=11)
    # cream shirt collar, braces
    c.poly([(28, 34), (36, 34), (32, 38)], '#f4ead8')
    c.rect(25, 35, 26, 51, '#5a3a2a')
    c.rect(38, 35, 39, 51, '#5a3a2a')
    # coil of bell rope over the left shoulder
    rope = '#d8b878'
    ring(c, 21, 41, 5, rope, step=12)
    ring(c, 21, 41, 4, '#b8944e', step=15)
    c.line(24, 34, 20, 46, rope, flat=True)
    # red hair in a flying ponytail, a bit messy
    hair = '#c0462a'
    c.ellipse(32, 15, 12, 7, hair, y_to=17)
    c.rect(20, 13, 22, 22, hair)
    c.rect(42, 13, 44, 20, hair)
    c.poly([(42, 10), (54, 6), (52, 12), (44, 15)], hair)
    c.poly([(27, 17), (30, 20), (33, 17)], hair)
    # out of breath: wide eyes, open mouth, red cheeks, a sweat drop
    eyes(c, 21, 27, 36)
    cheeks(c, 26)
    c.rect(31, 27, 33, 29, '#7a2a2a', flat=True)
    c.rect(46, 18, 46, 19, '#9ac8f0', flat=True)
    c.put(47, 20, '#9ac8f0', flat=True)
    return c


def tick_and_tock():
    """Mr. Tick (tall, thin) and Mr. Tock (short, round): two clock-winders who disagree."""
    c = Canvas()
    shadow(c)
    # Mr. Tick on the left: tall, thin, grey overalls, long key
    ox = -11
    c.rect(27 + ox, 46, 29 + ox, 59, '#4a5a72')
    c.rect(33 + ox, 46, 35 + ox, 59, '#4a5a72')
    c.rrect(26 + ox, 58, 30 + ox, 61, '#2a2226')
    c.rrect(33 + ox, 58, 37 + ox, 61, '#2a2226')
    c.rrect(25 + ox, 28, 38 + ox, 48, '#5a6c88', r=3)
    c.rrect(22 + ox, 30, 25 + ox, 45, '#5a6c88', r=1)
    c.rrect(38 + ox, 30, 41 + ox, 45, '#5a6c88', r=1)
    c.rect(22 + ox, 45, 25 + ox, 47, SKIN)
    c.rect(38 + ox, 45, 41 + ox, 47, SKIN)
    c.rect(28 + ox, 30, 35 + ox, 30, '#f0ece2')
    c.rect(29 + ox, 24, 34 + ox, 28, SKIN)
    c.ellipse(31.5 + ox, 18, 6.5, 8, SKIN)
    c.rect(24 + ox, 9, 39 + ox, 10, '#2a2a34')  # flat cap brim
    c.ellipse(31.5 + ox, 9, 7, 3, '#3a3a48', y_to=9)
    c.line(28 + ox, 16, 30 + ox, 17, INK, flat=True)
    c.line(33 + ox, 17, 35 + ox, 16, INK, flat=True)
    c.put(29 + ox, 18, INK, flat=True)
    c.put(34 + ox, 18, INK, flat=True)
    c.rect(28 + ox, 22, 35 + ox, 22, '#e4e4ea', flat=True)  # thin moustache
    mouth(c, 24, 30 + ox, 33 + ox, '#7a3434')
    # long brass winding key held up in his right hand
    c.rect(21 + ox, 36, 21 + ox, 46, BRASS)
    ring(c, 21 + ox, 33, 2.4, BRASS, step=30)
    c.rect(20 + ox, 46, 22 + ox, 47, BRASS_DARK)
    # Mr. Tock on the right: short, round, brown overalls, pocket watch
    ox = 11
    c.rect(26 + ox, 52, 30 + ox, 59, '#5a3a2a')
    c.rect(34 + ox, 52, 38 + ox, 59, '#5a3a2a')
    c.rrect(24 + ox, 58, 30 + ox, 61, '#2a2226')
    c.rrect(34 + ox, 58, 40 + ox, 61, '#2a2226')
    c.ellipse(32 + ox, 44, 11, 10, '#8a5a3a')
    c.rect(28 + ox, 36, 36 + ox, 36, '#f0ece2')
    c.rrect(19 + ox, 39, 23 + ox, 49, '#8a5a3a', r=1)
    c.rrect(41 + ox, 39, 45 + ox, 49, '#8a5a3a', r=1)
    c.rect(19 + ox, 48, 23 + ox, 50, SKIN)
    c.rect(41 + ox, 48, 45 + ox, 50, SKIN)
    c.ellipse(32 + ox, 27, 9, 8.5, SKIN)
    c.ellipse(32 + ox, 21, 9, 4, '#e4e4ea', y_to=21)  # white hair round a bald top
    c.ellipse(32 + ox, 20, 6, 2, SKIN, y_to=20)
    c.line(27 + ox, 25, 29 + ox, 24, INK, flat=True)
    c.line(35 + ox, 24, 37 + ox, 25, INK, flat=True)
    c.put(28 + ox, 27, INK, flat=True)
    c.put(36 + ox, 27, INK, flat=True)
    c.rect(28 + ox, 31, 36 + ox, 32, '#e4e4ea', flat=True)  # bushy moustache
    # pocket watch on a chain
    c.line(26 + ox, 42, 30 + ox, 46, BRASS_DARK, flat=True)
    c.ellipse(32 + ox, 47, 2.6, 2.6, BRASS)
    c.put(32 + ox, 47, '#f4ead8', flat=True)
    return c


def agatha():
    """Agatha Overdue: head librarian, grey bun, cat-eye glasses, finger to her lips, date stamp."""
    c = Canvas()
    shadow(c)
    card = '#8a3a5a'
    adult(c, coat=card, trousers='#3a3440', shoes='#2a1e1a')
    # long tweed skirt over the legs
    c.poly([(21, 46), (43, 46), (44, 58), (20, 58)], '#7a6a52')
    c.poly([(27, 30), (37, 30), (32, 36)], '#f4ead8')
    # beads on a chain for the glasses
    for x in range(26, 39, 2):
        c.put(x, 34 + abs(32 - x) // 3, BRASS, flat=True)
    # left hand up to the lips: shh
    c.rrect(26, 26, 29, 33, SKIN, r=1)
    c.rect(27, 22, 28, 26, SKIN)
    # date stamp in the right hand
    c.rect(44, 41, 48, 45, '#3a2a22')
    c.rect(43, 46, 49, 48, '#5a5a6a')
    adult_head(c)
    hair = '#a8aab8'
    c.ellipse(32, 12, 11, 6, hair, y_to=14)
    c.ellipse(32, 4, 5, 4, hair)
    c.rect(21, 11, 23, 18, hair)
    c.rect(41, 11, 43, 18, hair)
    c.rect(27, 4, 37, 4, '#5a2a3a', flat=True)  # hair ribbon
    # cat-eye glasses with pointed corners
    for gx in (28, 36):
        c.rect(gx - 3, 17, gx + 2, 20, '#2a1f2e', flat=True)
        c.rect(gx - 2, 18, gx + 1, 19, '#e6eef8', flat=True)
        c.put(gx - 1, 18, INK, flat=True)
        c.put(gx, 19, INK, flat=True)
    c.put(24, 16, '#2a1f2e', flat=True)
    c.put(39, 16, '#2a1f2e', flat=True)
    c.rect(31, 18, 32, 18, '#2a1f2e', flat=True)
    c.rect(30, 24, 33, 24, '#a84a5a', flat=True)
    # the finger over her lips sits on top
    c.rect(27, 22, 28, 25, SKIN)
    return c


def barnaby():
    """Barnaby Snooze: night watchman, asleep on his feet, cap down, lantern, a big Z."""
    c = Canvas()
    shadow(c)
    coat = '#2e3a5a'
    adult(c, coat=coat, trousers='#22283a')
    for y in (34, 39, 44):
        c.put(31, y, BRASS, flat=True)
        c.put(34, y, BRASS, flat=True)
    c.rect(20, 43, 44, 44, '#3a2a22')  # belt
    c.rect(30, 43, 33, 44, BRASS, flat=True)
    # lantern in the right hand
    c.rect(45, 49, 47, 49, '#2a2226')
    c.rrect(43, 50, 49, 57, '#3a3a44', r=1)
    c.rect(44, 51, 48, 56, '#f4c858', flat=True)
    c.rect(46, 51, 46, 56, '#3a3a44', flat=True)
    adult_head(c, cy=19)
    # stubble and a round red nose
    for x in range(25, 40, 2):
        c.put(x, 26, '#b89a88', flat=True)
        c.put(x + 1, 27, '#b89a88', flat=True)
    c.rect(31, 21, 33, 22, '#e08a7a')
    # peaked watchman's cap pulled low
    c.ellipse(32, 11, 12, 5, coat, y_to=13)
    c.rect(20, 13, 44, 15, '#1a1e2a')
    c.rect(30, 9, 34, 11, BRASS, flat=True)
    # closed sleeping eyes and an open snore
    c.line(26, 18, 29, 19, INK, flat=True)
    c.line(35, 19, 38, 18, INK, flat=True)
    c.ellipse(32, 25, 1.6, 1.4, '#6a2a2a', flat=True)
    # Z Z
    for zx, zy, s in ((47, 10, 4), (52, 3, 5)):
        c.rect(zx, zy, zx + s, zy, '#3a5a9a', flat=True)
        c.line(zx + s, zy, zx, zy + s, '#3a5a9a', flat=True)
        c.rect(zx, zy + s, zx + s, zy + s, '#3a5a9a', flat=True)
    return c


def hindsight():
    """Dr. Wendell Hindsight: historian, tweed, bow tie, rolled timeline, looking back over his glasses."""
    c = Canvas()
    shadow(c)
    tweed = '#7a6242'
    adult(c, coat=tweed, trousers='#4a4036', shoes='#3a2618')
    for y in range(32, 48, 3):
        for x in range(21 + (y % 2), 44, 4):
            c.put(x, y, '#6a5236')
    c.poly([(27, 30), (37, 30), (32, 37)], '#f4ead8')
    c.rect(29, 31, 35, 33, '#b8402a')  # bow tie
    c.rect(31, 31, 33, 33, '#8a2a1e', flat=True)
    # a rolled scroll timeline in the left hand, flapping open
    c.rrect(8, 40, 20, 46, '#f0e2c0', r=1)
    c.rect(8, 39, 9, 47, '#c8a870')
    for x in (11, 14, 17):
        c.rect(x, 42, x, 44, '#6a4a3a', flat=True)
    c.rect(10, 43, 19, 43, '#6a4a3a', flat=True)
    adult_head(c)
    # big white side whiskers, bald dome
    hair = '#eceaf2'
    c.rect(20, 12, 23, 24, hair)
    c.rect(41, 12, 44, 24, hair)
    c.ellipse(32, 8, 5, 1.6, hair)
    # glasses pushed up on the forehead, eyes rolled back knowingly
    for gx in (28, 36):
        ring(c, gx, 11, 2.5, '#5a5a6a', step=30)
    c.rect(30, 11, 33, 11, '#5a5a6a', flat=True)
    c.line(26, 16, 30, 16, '#8a8a96', flat=True)
    c.line(34, 16, 38, 16, '#8a8a96', flat=True)
    c.rect(27, 18, 28, 19, INK, flat=True)
    c.rect(34, 18, 35, 19, INK, flat=True)
    c.put(27, 18, '#ffffff', flat=True)
    c.put(34, 18, '#ffffff', flat=True)
    c.put(32, 21, SKIN_DARK, flat=True)
    c.rect(29, 24, 35, 24, '#7a3434', flat=True)
    c.put(35, 23, '#7a3434', flat=True)
    return c


def horologe():
    """Madame Horologe: master clockmaker, black dress, loupe headband, brass gear brooch."""
    c = Canvas()
    shadow(c)
    dress = '#2a2438'
    adult(c, coat=dress, trousers=dress, shoes='#1a1420')
    c.poly([(20, 44), (44, 44), (46, 59), (18, 59)], dress)
    c.rect(20, 50, 44, 50, '#4a3a5a')
    # high lace collar
    c.rect(28, 29, 36, 31, '#ece4f2')
    # brass gear brooch
    c.ellipse(32, 36, 3, 3, BRASS)
    for dx, dy in ((0, -4), (0, 4), (-4, 0), (4, 0)):
        c.put(32 + dx, 36 + dy, BRASS)
    c.put(32, 36, BRASS_DARK, flat=True)
    # tweezers in the right hand
    c.line(46, 49, 48, 55, '#b8c0cc', flat=True)
    c.line(47, 49, 49, 55, '#b8c0cc', flat=True)
    adult_head(c, skin=SKIN_BROWN)
    hair = '#1e1418'
    c.ellipse(32, 12, 11, 6, hair, y_to=14)
    c.ellipse(32, 4, 6, 4, hair)
    c.rect(21, 11, 23, 17, hair)
    c.rect(41, 11, 43, 17, hair)
    c.line(28, 3, 37, 7, BRASS, flat=True)  # hair pin
    # loupe on a headband over the right eye
    c.rect(21, 12, 43, 12, '#5a4a3a', flat=True)
    c.ellipse(36, 18, 3.6, 3.6, BRASS)
    c.ellipse(36, 18, 2.4, 2.4, '#bfe0f0', flat=True)
    c.rect(36, 18, 37, 19, INK, flat=True)
    c.put(35, 17, '#ffffff', flat=True)
    # sharp left eye, narrow brow, tight mouth
    c.line(26, 15, 30, 16, '#1e1418', flat=True)
    c.rect(28, 18, 29, 19, INK, flat=True)
    c.rect(30, 24, 34, 24, '#6a2a3a', flat=True)
    return c


def bertrand():
    """"Blitz" Bertrand: park hustler, flat cap, checked jacket, chess clock under one arm, jittery."""
    c = Canvas()
    shadow(c)
    jacket = '#4a7a5a'
    adult(c, coat=jacket, trousers='#2e2a34', shoes='#e8e4f0')
    for y in range(32, 49, 4):
        c.rect(21, y, 43, y, '#3a5e46')
    for x in range(23, 44, 4):
        c.rect(x, 31, x, 48, '#3a5e46')
    c.poly([(27, 30), (37, 30), (32, 38)], '#e8c84a')  # yellow tee
    # chess clock under the left arm
    c.rrect(10, 38, 22, 45, '#7a4a2a', r=1)
    c.ellipse(13.5, 41.5, 2, 2, '#f4ead8')
    c.ellipse(18.5, 41.5, 2, 2, '#f4ead8')
    c.rect(13, 36, 14, 37, '#d84a3a')
    c.rect(18, 36, 19, 37, '#d84a3a')
    adult_head(c)
    # stubble
    for x in range(25, 40, 2):
        c.put(x, 25, '#b89a88', flat=True)
        c.put(x + 1, 27, '#b89a88', flat=True)
    # flat cap, a bit to one side
    cap = '#5a5a66'
    c.ellipse(33, 11, 12, 5, cap, y_to=12)
    c.rect(21, 12, 44, 13, '#3a3a44')
    c.rect(40, 13, 46, 14, '#3a3a44')
    c.rect(21, 14, 23, 19, '#4a3020')
    c.rect(41, 14, 43, 18, '#4a3020')
    # darting eyes, a cocky grin
    c.line(26, 16, 29, 16, '#4a3020', flat=True)
    c.line(35, 15, 38, 16, '#4a3020', flat=True)
    c.rect(28, 18, 29, 19, INK, flat=True)
    c.rect(37, 18, 38, 19, INK, flat=True)
    c.put(29, 18, '#ffffff', flat=True)
    c.put(38, 18, '#ffffff', flat=True)
    c.put(32, 21, SKIN_DARK, flat=True)
    c.put(29, 23, '#7a3434', flat=True)
    c.rect(30, 24, 34, 24, '#7a3434', flat=True)
    c.rect(31, 24, 33, 24, '#ffffff', flat=True)
    c.put(35, 23, '#7a3434', flat=True)
    # jitter lines
    c.line(48, 16, 50, 15, '#3a5a9a', flat=True)
    c.line(48, 20, 51, 20, '#3a5a9a', flat=True)
    c.line(14, 15, 12, 14, '#3a5a9a', flat=True)
    return c


DRAW = {
    'ignatius': ignatius,
    'penny': penny,
    'tick-and-tock': tick_and_tock,
    'agatha': agatha,
    'barnaby': barnaby,
    'hindsight': hindsight,
    'horologe': horologe,
    'bertrand': bertrand,
}

if __name__ == '__main__':
    for name, fn in DRAW.items():
        d = OUT / name
        d.mkdir(parents=True, exist_ok=True)
        fn().render().save(d / 'south.png')
        print('wrote', d / 'south.png')
