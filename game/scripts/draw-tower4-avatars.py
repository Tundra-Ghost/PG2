"""Draws the Tower 4 (the Palace) story avatars as 64x64 pixel art, front facing.

Same hand-drawn style as the Tower 1 to 3 casts: it reuses the canvas and
helpers in draw-story-avatars.py and draw-tower2-avatars.py. Run from the repo root:

    python3 game/scripts/draw-tower4-avatars.py

Writes game/src/assets/characters/<id>/south.png for each character below.
Envoy, the Diplomat's pigeon, is made with PixelLab (see docs/art/sprite-list.md).
"""
import importlib.util
from pathlib import Path


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(file))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


A = _load('avatars', 'draw-story-avatars.py')
T2 = _load('tower2', 'draw-tower2-avatars.py')
Canvas, SKIN, OUT, shadow = A.Canvas, A.SKIN, A.OUT, A.shadow
adult, adult_head = T2.adult, T2.adult_head

INK = '#2a1f2e'
SILVER = '#d8dce6'
SILVER_DARK = '#8a90a0'
GLOVE = '#f4f2ec'


def diplomat():
    """The Diplomat: a silver mask over the whole face, long dark coat, a sash of many colours, white gloves, a pen in each hand, a slight bow."""
    c = Canvas()
    shadow(c)
    coat = '#232838'
    adult(c, coat=coat, trousers='#1a1e2a', shoes='#121420', hands=False)
    # long coat tails to the shins
    c.poly([(20, 44), (44, 44), (46, 56), (18, 56)], coat)
    c.line(32, 44, 32, 56, '#161a26')
    # white shirt and cravat at the collar
    c.poly([(27, 30), (37, 30), (32, 37)], '#f2f0ea')
    c.rect(31, 32, 33, 35, '#e6e2d8')
    # the sash of many colours, shoulder to hip
    stripes = ['#c8463a', '#e8b84a', '#4a9a5a', '#3a6aa8', '#8a4aa0']
    for i in range(17):
        x, y = 22 + i, 31 + i
        for k, col in enumerate(stripes):
            c.put(x, y + k - 2, col)
            c.put(x + 1, y + k - 2, col)
    # white gloves on the table line, a pen in each
    c.rrect(14, 46, 21, 50, GLOVE, r=2)
    c.rrect(43, 46, 50, 50, GLOVE, r=2)
    for d in (0, 1):
        c.line(11 + d, 42, 17 + d, 49, '#1a1a1a', flat=True)
        c.line(53 - d, 42, 47 - d, 49, '#1a1a1a', flat=True)
    c.rect(11, 41, 12, 42, SILVER, flat=True)
    c.rect(52, 41, 53, 42, SILVER, flat=True)
    # head bowed a little (drawn 2px lower)
    adult_head(c, cy=20)
    hair = '#1e1a22'
    c.ellipse(32, 14, 11, 6, hair, y_to=16)
    c.rect(21, 13, 23, 21, hair)
    c.rect(41, 13, 43, 21, hair)
    # a silver mask over the whole face, chin included, gold trim at the edge
    c.ellipse(32, 22, 10, 8.5, SILVER)
    c.rect(23, 19, 41, 25, SILVER)
    for x in range(23, 42):
        c.put(x, 15 + (1 if x in (23, 24, 40, 41) else 0), '#e8b84a', flat=True)
    c.line(22, 25, 27, 30, '#e8b84a', flat=True)
    c.line(42, 25, 37, 30, '#e8b84a', flat=True)
    c.rect(28, 30, 36, 30, '#e8b84a', flat=True)
    c.rect(24, 16, 40, 16, '#f4f6fa', flat=True)
    for ex in (26, 35):
        c.rect(ex, 20, ex + 3, 20, INK, flat=True)
        c.rect(ex + 1, 21, ex + 2, 21, INK, flat=True)
    c.rect(31, 22, 32, 25, SILVER_DARK, flat=True)
    # a high dark collar meets the mask, so no skin shows
    c.rect(28, 31, 36, 32, '#232838')
    return c


DRAW = {'diplomat': diplomat}

if __name__ == '__main__':
    for name, fn in DRAW.items():
        d = OUT / name
        d.mkdir(parents=True, exist_ok=True)
        fn().render().save(d / 'south.png')
        print('wrote', d / 'south.png')
