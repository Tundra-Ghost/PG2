"""Draws the Tower 4 (the Palace) story avatars as 64x64 pixel art, front facing.

Same hand-drawn style as the Tower 1 to 3 casts: it reuses the canvas and
helpers in draw-story-avatars.py and draw-tower2-avatars.py. Run from the repo root:

    python3 game/scripts/draw-tower4-avatars.py

Writes game/src/assets/characters/<id>/south.png for each character below.
Viktor's Reflection is Viktor's avatar, mirrored and silvered.
Envoy, the Pigeon Ambassador and the Cloakroom attendant are made with PixelLab (see docs/art/sprite-list.md).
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


def diplomat(mask=None, trim=None):
    """The Diplomat: a silver mask over the whole face, long dark coat, a sash of many colours, white gloves, a pen in each hand, a slight bow."""
    SILVER, GOLD_TRIM = mask or globals()['SILVER'], trim or '#e8b84a'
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
        c.put(x, 15 + (1 if x in (23, 24, 40, 41) else 0), GOLD_TRIM, flat=True)
    c.line(22, 25, 27, 30, GOLD_TRIM, flat=True)
    c.line(42, 25, 37, 30, GOLD_TRIM, flat=True)
    c.rect(28, 30, 36, 30, GOLD_TRIM, flat=True)
    c.rect(24, 16, 40, 16, '#f4f6fa', flat=True)
    for ex in (26, 35):
        c.rect(ex, 20, ex + 3, 20, INK, flat=True)
        c.rect(ex + 1, 21, ex + 2, 21, INK, flat=True)
    c.rect(31, 22, 32, 25, SILVER_DARK, flat=True)
    # a high dark collar meets the mask, so no skin shows
    c.rect(28, 31, 36, 32, '#232838')
    return c


GOLD = '#e8b84a'
GOLD_DARK = '#a8782a'


def footman():
    """The Footman: powdered wig, red livery with gold trim, a tall staff, mouth open to announce."""
    c = Canvas()
    shadow(c)
    coat = '#a8323a'
    adult(c, coat=coat, trousers='#f2ece0', shoes='#1c1a22', hands=False)
    c.rect(25, 52, 30, 56, '#f4f0e8')
    c.rect(34, 52, 39, 56, '#f4f0e8')
    # gold trim down the front and on the cuffs
    c.rect(31, 31, 33, 49, GOLD)
    for y in (35, 39, 43):
        c.put(32, y, GOLD_DARK, flat=True)
    c.rect(15, 44, 21, 45, GOLD)
    c.rect(43, 44, 49, 45, GOLD)
    c.poly([(28, 29), (36, 29), (32, 34)], '#f8f6f0')  # cravat
    c.rrect(15, 46, 21, 49, GLOVE, r=2)
    c.rrect(43, 46, 49, 49, GLOVE, r=2)
    # the announcing staff, gold knob
    c.rect(51, 14, 52, 60, '#5a3a22')
    c.ellipse(51.5, 13, 2.6, 2.6, GOLD)
    c.rect(48, 44, 50, 47, GLOVE)
    adult_head(c)
    # powdered wig with side rolls and a black bow at the back
    wig = '#eeeef2'
    c.ellipse(32, 11, 11, 6, wig, y_to=14)
    c.ellipse(21, 18, 2.6, 2.6, wig)
    c.ellipse(21, 23, 2.6, 2.6, wig)
    c.ellipse(43, 18, 2.6, 2.6, wig)
    c.ellipse(43, 23, 2.6, 2.6, wig)
    # raised brows, eyes front, mouth wide open
    c.line(26, 15, 29, 14, '#8a8a9a', flat=True)
    c.line(35, 14, 38, 15, '#8a8a9a', flat=True)
    c.rect(27, 17, 28, 18, INK, flat=True)
    c.rect(36, 17, 37, 18, INK, flat=True)
    c.rect(30, 22, 34, 25, '#6a2a2a', flat=True)
    c.rect(31, 22, 33, 22, '#ffffff', flat=True)
    # sound lines
    for i, y in enumerate((18, 22, 26)):
        c.put(8 + i % 2, y, '#5a6a9a', flat=True)
        c.put(7 + i % 2, y, '#5a6a9a', flat=True)
    return c


def lorgnette():
    """Lady Lorgnette: violet gown, tall hair with a feather, opera glasses on a stick held to her eyes."""
    c = Canvas()
    shadow(c)
    gown = '#7a4a9a'
    adult(c, coat=gown, trousers=gown, shoes='#3a2440')
    c.poly([(19, 42), (45, 42), (48, 59), (16, 59)], gown)
    c.rect(18, 52, 46, 52, '#9a6aba')
    c.rect(26, 29, 38, 31, '#f4e8f4')  # lace neckline
    for x in range(27, 38, 2):
        c.put(x, 32, '#f4e8f4', flat=True)
    # pearl choker
    for x in range(29, 36, 2):
        c.put(x, 28, '#ffffff', flat=True)
    adult_head(c, cy=19)
    # tall piled hair and an ostrich feather
    hair = '#b8642a'
    c.ellipse(32, 9, 9, 7, hair)
    c.ellipse(32, 14, 11, 4, hair, y_to=15)
    c.rect(21, 14, 23, 20, hair)
    c.rect(41, 14, 43, 20, hair)
    c.line(38, 6, 45, 0, '#f4f0f8')
    c.line(39, 6, 46, 1, '#e0d8ec')
    c.line(40, 7, 47, 2, '#f4f0f8')
    # opera glasses held up on a stick by the right hand
    c.rect(44, 22, 45, 44, GOLD_DARK)
    c.ellipse(28, 19, 3.2, 3.2, GOLD)
    c.ellipse(36, 19, 3.2, 3.2, GOLD)
    c.rect(31, 18, 33, 19, GOLD)
    c.ellipse(28, 19, 2, 2, '#bfe0f0', flat=True)
    c.ellipse(36, 19, 2, 2, '#bfe0f0', flat=True)
    c.rect(28, 19, 28, 19, INK, flat=True)
    c.rect(36, 19, 36, 19, INK, flat=True)
    c.line(39, 20, 44, 22, GOLD_DARK, flat=True)
    # a knowing smile and rouge
    c.put(29, 25, '#a83a5a', flat=True)
    c.rect(30, 26, 34, 26, '#a83a5a', flat=True)
    c.put(35, 25, '#a83a5a', flat=True)
    for x in (24, 25, 39, 40):
        c.put(x, 23, '#f0a0a0', flat=True)
    return c


def _twin(c, ox, flip):
    """One Reflet: slim navy suit, curled moustache, centre parting. flip mirrors the curl and the cane."""
    suit = '#2a3a5a'
    cx = 20 + ox
    c.rect(cx - 5, 44, cx - 2, 59, '#1e2a44')
    c.rect(cx + 2, 44, cx + 5, 59, '#1e2a44')
    c.rrect(cx - 7, 58, cx - 2, 61, '#141822')
    c.rrect(cx + 2, 58, cx + 7, 61, '#141822')
    c.rrect(cx - 8, 30, cx + 8, 47, suit, r=3)
    c.rrect(cx - 11, 32, cx - 7, 45, suit, r=2)
    c.rrect(cx + 7, 32, cx + 11, 45, suit, r=2)
    c.rrect(cx - 11, 44, cx - 7, 47, SKIN, r=2)
    c.rrect(cx + 7, 44, cx + 11, 47, SKIN, r=2)
    c.poly([(cx - 3, 30), (cx + 3, 30), (cx, 35)], '#f4f2ec')
    c.rect(cx - 1, 31, cx + 1, 32, '#c8463a')  # bow tie
    c.rect(cx - 2, 27, cx + 2, 30, SKIN)
    c.ellipse(cx, 20, 8, 8.5, SKIN)
    hair = '#2a1e1a'
    c.ellipse(cx, 13, 8.5, 4.5, hair, y_to=15)
    c.put(cx, 13, SKIN, flat=True)
    c.put(cx, 14, SKIN, flat=True)
    c.rect(cx - 4, 19, cx - 3, 20, INK, flat=True)
    c.rect(cx + 3, 19, cx + 4, 20, INK, flat=True)
    # the moustache curls up on the outer side only, so the pair mirror
    c.rect(cx - 3, 23, cx + 3, 23, hair, flat=True)
    side = 1 if flip else -1
    c.put(cx + 4 * side, 22, hair, flat=True)
    c.put(cx + 5 * side, 21, hair, flat=True)
    c.put(cx - 4 * side, 24, hair, flat=True)


def reflets():
    """Monsieur and Monsieur Reflet: identical twins standing mirror-image, each pointing at the other."""
    c = Canvas()
    shadow(c)
    _twin(c, 0, False)
    _twin(c, 24, True)
    # a thin silver mirror line between them
    for y in range(8, 60, 3):
        c.put(32, y, '#c8ccd8', flat=True)
    return c


def fumee():
    """Count Fumée: a top hat, a high-collared cape, a monocle, and a puff of violet smoke at his feet."""
    c = Canvas()
    shadow(c)
    cape = '#3a3448'
    adult(c, coat='#4a4258', trousers='#2a2634', shoes='#161420')
    c.poly([(14, 30), (50, 30), (52, 54), (12, 54)], cape)
    c.poly([(18, 22), (24, 30), (16, 32)], '#5a3a6a')
    c.poly([(46, 22), (40, 30), (48, 32)], '#5a3a6a')
    c.rect(30, 30, 34, 50, '#f2f0ea')
    c.rect(31, 31, 33, 32, '#2a2634')
    adult_head(c, skin='#e8d0c0')
    # top hat
    hat = '#1e1a26'
    c.rect(24, 1, 40, 10, hat)
    c.rect(24, 8, 40, 9, '#6a3a8a')
    c.rect(19, 10, 45, 12, hat)
    # thin moustache, monocle on the right eye, a sly look
    c.line(26, 16, 29, 15, INK, flat=True)
    c.rect(27, 18, 29, 18, INK, flat=True)
    for a, b in ((36, 15), (39, 15), (35, 16), (40, 16), (35, 19), (40, 19), (36, 20), (39, 20), (35, 17), (35, 18), (40, 17), (40, 18)):
        c.put(a, b, GOLD, flat=True)
    c.rect(37, 17, 38, 18, INK, flat=True)
    c.line(40, 20, 42, 28, GOLD_DARK, flat=True)
    c.line(28, 23, 31, 22, '#3a2a2a', flat=True)
    c.line(33, 22, 36, 23, '#3a2a2a', flat=True)
    c.rect(30, 25, 34, 25, '#7a3a4a', flat=True)
    # smoke puffs round the feet
    smoke = '#b8a8d0'
    for x, y, r in ((14, 57, 4.5), (22, 59, 4), (42, 59, 4), (50, 57, 4.5), (8, 52, 3), (56, 52, 3)):
        c.ellipse(x, y, r, r * 0.8, smoke)
    return c


def jester():
    """The Jester: a three-pointed cap with bells, a diamond motley tunic, a big honest grin."""
    c = Canvas()
    shadow(c)
    red, blue = '#c83a3a', '#2f62b0'
    adult(c, coat=red, trousers=blue, shoes='#e8b84a')
    c.rect(34, 46, 39, 59, red)
    for y in range(31, 49, 6):
        for x in range(21, 44, 6):
            col = blue if ((x // 6) + (y // 6)) % 2 else '#e8b84a'
            c.poly([(x + 3, y), (x + 6, y + 3), (x + 3, y + 6), (x, y + 3)], col)
    c.rrect(15, 32, 21, 47, blue, r=2)
    # ruff collar
    for x in range(24, 41, 3):
        c.ellipse(x + 1, 30, 2, 1.6, '#f4f2ec')
    # curled shoe tips
    c.put(22, 57, '#e8b84a')
    c.put(42, 57, '#e8b84a')
    adult_head(c, cy=19)
    # cap: three floppy points with gold bells
    c.ellipse(32, 12, 11, 4, red, y_to=13)
    c.poly([(21, 12), (10, 2), (27, 9)], blue)
    c.poly([(28, 10), (32, -2), (36, 10)], red)
    c.poly([(37, 9), (54, 2), (43, 12)], blue)
    c.rect(21, 13, 43, 14, '#e8b84a')
    for x, y in ((9, 2), (32, 0), (55, 2)):
        c.ellipse(x + 0.5, y + 1, 2, 2, GOLD)
    # laughing: closed curved eyes, a big open grin, a rosy nose
    for ex in (26, 35):
        c.put(ex, 19, INK, flat=True)
        c.rect(ex + 1, 18, ex + 2, 18, INK, flat=True)
        c.put(ex + 3, 19, INK, flat=True)
    c.rect(28, 23, 36, 23, '#6a2a2a', flat=True)
    c.rect(29, 24, 35, 25, '#6a2a2a', flat=True)
    c.rect(29, 24, 35, 24, '#ffffff', flat=True)
    c.ellipse(32, 21, 1.4, 1.2, '#e87a7a', flat=True)
    return c


def vex():
    """Madame Vex: a dark green gown, a black bob, half-closed eyes, a fan of cards held face in."""
    c = Canvas()
    shadow(c)
    gown = '#1f5a4a'
    adult(c, coat=gown, trousers=gown, shoes='#121a18')
    c.poly([(20, 44), (44, 44), (46, 59), (18, 59)], gown)
    c.rect(19, 50, 45, 50, '#2f7a64')
    c.poly([(27, 29), (37, 29), (32, 35)], '#f0d8c0')
    c.ellipse(32, 33, 1.5, 1.5, '#c83a4a')  # ruby pendant
    # a fan of cards in the right hand, backs out, so nobody sees the hand
    for i, (x, y) in enumerate(((42, 36), (45, 35), (48, 36), (51, 38))):
        c.rect(x, y, x + 5, y + 8, '#f4f0e8')
        c.rect(x + 1, y + 1, x + 4, y + 7, '#a8323a')
        c.put(x + 2, y + 3, '#f4f0e8', flat=True)
        c.put(x + 3, y + 5, '#f4f0e8', flat=True)
    adult_head(c)
    hair = '#121014'
    c.ellipse(32, 13, 12, 7, hair, y_to=16)
    c.rect(20, 13, 24, 26, hair)
    c.rect(40, 13, 44, 26, hair)
    c.rect(24, 13, 40, 14, hair)
    c.rect(25, 15, 31, 15, hair)  # straight fringe
    # heavy lids, red lips, a beauty mark
    for ex in (27, 35):
        c.rect(ex - 1, 18, ex + 2, 18, INK, flat=True)
        c.rect(ex, 19, ex + 1, 19, '#3a5a4a', flat=True)
    c.rect(30, 24, 34, 24, '#b02a3a', flat=True)
    c.rect(31, 25, 33, 25, '#b02a3a', flat=True)
    c.put(37, 22, INK, flat=True)
    return c


def nobody():
    """"Nobody": a very nice long coat, collar up, a wide hat, and no face under it at all."""
    c = Canvas()
    shadow(c)
    coat = '#6a5a4a'
    adult(c, coat=coat, trousers='#2a2a30', shoes='#16161a', hands=False)
    c.poly([(18, 40), (46, 40), (48, 59), (16, 59)], coat)
    c.line(32, 32, 32, 59, '#4a3e34')
    for y in (36, 42, 48):
        c.put(30, y, '#c8b890', flat=True)
        c.put(34, y, '#c8b890', flat=True)
    c.rect(18, 40, 46, 41, '#4a3e34')  # belt
    c.rect(30, 39, 34, 42, '#8a7a5a')
    # gloved hands in the pockets
    c.rect(21, 44, 24, 45, '#2a2026')
    c.rect(40, 44, 43, 45, '#2a2026')
    # collar turned right up round a face in deep shadow
    c.ellipse(32, 19, 10, 10, '#16141c')
    c.poly([(20, 32), (22, 18), (28, 30)], coat)
    c.poly([(44, 32), (42, 18), (36, 30)], coat)
    # a wide brimmed hat
    hat = '#2a2430'
    c.ellipse(32, 9, 9, 6, hat)
    c.rect(14, 12, 50, 14, hat)
    c.rect(23, 11, 41, 11, '#5a4a6a')
    return c


def reflection():
    """Viktor's Reflection: Viktor's own avatar, mirrored and cooled to glass silver and violet."""
    from PIL import Image
    src = Image.open(OUT / 'viktor' / 'south.png').convert('RGBA').transpose(Image.FLIP_LEFT_RIGHT)
    out = Image.new('RGBA', src.size, (0, 0, 0, 0))
    for y in range(src.height):
        for x in range(src.width):
            r, g, b, a = src.getpixel((x, y))
            if a == 0:
                continue
            lum = 0.3 * r + 0.59 * g + 0.11 * b
            # silver glass: mostly grey, pulled toward a cool violet
            t = (round(lum * 0.78 + 34), round(lum * 0.80 + 36), round(lum * 0.82 + 58))
            out.putpixel((x, y), tuple(min(255, v) for v in t) + (a,))
    # two glints of glass across the figure
    for i in range(10):
        for x0 in (14, 46):
            x, y = x0 + i, 52 - i * 2
            if 0 <= y < 64 and out.getpixel((x, y))[3]:
                out.putpixel((x, y), (244, 246, 252, 255))
    return out


def diplomat_gold():
    """The Diplomat after the Final Offer is refused: the silver mask is off, and under it another mask, gold, trimmed in silver."""
    return diplomat(mask='#e8c060', trim='#f4f6fa')


DRAW = {
    'diplomat': diplomat,
    'diplomat-gold': diplomat_gold,
    'footman': footman,
    'lorgnette': lorgnette,
    'reflets': reflets,
    'fumee': fumee,
    'jester': jester,
    'vex': vex,
    'nobody': nobody,
    'reflection': reflection,
}

if __name__ == '__main__':
    for name, fn in DRAW.items():
        d = OUT / name
        d.mkdir(parents=True, exist_ok=True)
        img = fn()
        (img.render() if hasattr(img, 'render') else img).save(d / 'south.png')
        print('wrote', d / 'south.png')
