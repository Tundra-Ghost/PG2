"""Draws the Tower 1 story avatars as 64x64 pixel art, front facing.

Hand-made to sit next to the PixelLab sprites (Egg, Chick, Pigeon): chunky
chibi bodies, a dark outline, light from the top left. Run from the repo root:

    python3 game/scripts/draw-story-avatars.py

Writes game/src/assets/characters/<id>/south.png for each character below.
"""
from pathlib import Path
from PIL import Image

S = 64
OUT = Path(__file__).resolve().parents[1] / 'src' / 'assets' / 'characters'
OUTLINE = (34, 24, 30)


def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(c, t, k):
    return tuple(round(a + (b - a) * k) for a, b in zip(c, t))


class Canvas:
    def __init__(self):
        self.px = [[None] * S for _ in range(S)]
        self.flat = set()  # pixels that skip shading (eyes, highlights)

    def put(self, x, y, c, flat=False):
        if 0 <= x < S and 0 <= y < S:
            self.px[y][x] = hexc(c) if isinstance(c, str) else c
            if flat:
                self.flat.add((x, y))
            else:
                self.flat.discard((x, y))

    def rect(self, x0, y0, x1, y1, c, flat=False):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.put(x, y, c, flat)

    def ellipse(self, cx, cy, rx, ry, c, y_from=-99, y_to=99, flat=False):
        for y in range(S):
            for x in range(S):
                if not (y_from <= y <= y_to):
                    continue
                if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1:
                    self.put(x, y, c, flat)

    def rrect(self, x0, y0, x1, y1, c, r=2):
        """Rectangle with clipped corners."""
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                dx = min(x - x0, x1 - x)
                dy = min(y - y0, y1 - y)
                if dx + dy >= r - 1 or (dx >= r or dy >= r):
                    if dx < r and dy < r and dx + dy < r - 1:
                        continue
                    self.put(x, y, c)

    def poly(self, pts, c):
        """Fill a polygon (even-odd)."""
        for y in range(S):
            for x in range(S):
                px, py = x + 0.5, y + 0.5
                inside = False
                j = len(pts) - 1
                for i in range(len(pts)):
                    xi, yi = pts[i]
                    xj, yj = pts[j]
                    if (yi > py) != (yj > py) and px < (xj - xi) * (py - yi) / (yj - yi) + xi:
                        inside = not inside
                    j = i
                if inside:
                    self.put(x, y, c)

    def line(self, x0, y0, x1, y1, c, flat=False):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(n + 1):
            self.put(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c, flat)

    def render(self):
        img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        src = self.px

        def at(x, y):
            return src[y][x] if 0 <= x < S and 0 <= y < S else None

        for y in range(S):
            for x in range(S):
                c = src[y][x]
                if c is None:
                    continue
                if (x, y) in self.flat:
                    img.putpixel((x, y), c + (255,))
                    continue
                # Light from the top left: rim light, core shadow, cast shadow.
                out = c
                if at(x + 1, y) is None or at(x, y + 1) is None or at(x + 1, y + 1) is None:
                    out = mix(c, (20, 16, 40), 0.30)
                elif at(x + 2, y) is None or at(x, y + 2) is None:
                    out = mix(c, (20, 16, 40), 0.14)
                elif at(x - 1, y) is None or at(x, y - 1) is None:
                    out = mix(c, (255, 250, 235), 0.22)
                above = at(x, y - 1)
                if above is not None and above != c and (x, y - 1) not in self.flat and sum(above) < sum(c):
                    out = mix(out, (20, 16, 40), 0.18)
                img.putpixel((x, y), out + (255,))
        # Dark outline round the silhouette.
        for y in range(S):
            for x in range(S):
                if src[y][x] is not None:
                    continue
                if any(at(x + dx, y + dy) is not None for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    img.putpixel((x, y), OUTLINE + (255,))
        return img


SKIN = '#f2c9a0'
SKIN_DARK = '#c98d62'
SKIN_BROWN = '#a86b45'


def shadow(c):
    """Soft ground shadow like Egg's."""
    for x in range(18, 47):
        c.put(x, 63, '#9aa3b8', flat=True)
    for x in range(22, 43):
        c.put(x, 62, '#9aa3b8', flat=True)


def eyes(c, y, lx, rx, big=True, color='#2a1f2e'):
    for ex in (lx, rx):
        c.rect(ex, y, ex + 1, y + (2 if big else 1), color, flat=True)
        c.put(ex, y, '#ffffff', flat=True)


def kid(c, *, skin=SKIN, shirt, trousers, shoes='#3a2c3a', head_cy=23, head_r=12, socks=None, legs=True):
    """A chibi child: big head, short body. Hair and items go on top."""
    if legs:
        c.rect(26, 50, 30, 58, trousers)
        c.rect(34, 50, 38, 58, trousers)
        if socks:
            c.rect(26, 56, 30, 58, socks)
            c.rect(34, 56, 38, 58, socks)
        c.rrect(24, 58, 30, 61, shoes)
        c.rrect(34, 58, 40, 61, shoes)
    c.rrect(22, 34, 42, 51, shirt, r=4)
    # arms
    c.rrect(17, 36, 22, 48, shirt, r=2)
    c.rrect(42, 36, 47, 48, shirt, r=2)
    c.rrect(17, 47, 22, 50, skin, r=2)
    c.rrect(42, 47, 47, 50, skin, r=2)
    c.rect(29, 32, 35, 35, skin)  # neck
    c.ellipse(32, head_cy, head_r, head_r - 0.5, skin)
    c.ellipse(19.5, head_cy + 2, 2, 2.5, skin)  # ears
    c.ellipse(44.5, head_cy + 2, 2, 2.5, skin)


def mouth(c, y, x0=30, x1=33, color='#8a3a3a'):
    c.rect(x0, y, x1, y, color, flat=True)


def smile(c, y, color='#8a3a3a'):
    c.put(29, y, color, flat=True)
    c.rect(30, y + 1, 33, y + 1, color, flat=True)
    c.put(34, y, color, flat=True)


def cheeks(c, y):
    for x in (24, 25, 38, 39):
        c.put(x, y, '#f0a0a0', flat=True)


# ---------------------------------------------------------------- characters

def viktor():
    """Viktor Crumb: stern grandmaster, black suit, grey hair, moustache."""
    c = Canvas()
    shadow(c)
    suit, suit_l = '#2b2f45', '#3c4260'
    # legs and shoes
    c.rect(25, 46, 30, 59, suit)
    c.rect(34, 46, 39, 59, suit)
    c.rrect(23, 58, 30, 61, '#1c1a22')
    c.rrect(34, 58, 41, 61, '#1c1a22')
    # coat
    c.rrect(20, 30, 44, 49, suit_l, r=4)
    c.rrect(15, 32, 21, 47, suit_l, r=2)
    c.rrect(43, 32, 49, 47, suit_l, r=2)
    c.rrect(15, 46, 21, 49, SKIN, r=2)
    c.rrect(43, 46, 49, 49, SKIN, r=2)
    # shirt V, tie
    c.poly([(27, 30), (37, 30), (32, 40)], '#eef1f8')
    c.rect(31, 32, 32, 39, '#8c2a2a')
    c.put(31, 32, '#a83a3a', flat=True)
    # lapels
    c.line(27, 30, 31, 39, suit, flat=True)
    c.line(37, 30, 33, 39, suit, flat=True)
    # gold pocket pawn pin
    c.rect(39, 34, 40, 35, '#e8b840', flat=True)
    c.put(39, 33, '#e8b840', flat=True)
    # head (adult, smaller)
    c.rect(29, 27, 35, 30, SKIN)
    c.ellipse(32, 18, 10, 11, SKIN)
    c.ellipse(21.5, 19, 1.8, 2.5, SKIN)
    c.ellipse(42.5, 19, 1.8, 2.5, SKIN)
    # swept grey hair with a widow's peak
    hair = '#8d93a6'
    c.ellipse(32, 12, 11, 6, hair, y_to=14)
    c.rect(21, 11, 23, 18, hair)
    c.rect(41, 11, 43, 18, hair)
    c.put(32, 15, hair)
    c.put(31, 15, hair)
    c.line(27, 9, 37, 9, '#b6bccb', flat=True)
    # stern brows, eyes, moustache
    c.line(26, 16, 30, 17, '#4a4552', flat=True)
    c.line(34, 17, 38, 16, '#4a4552', flat=True)
    c.rect(28, 19, 29, 20, '#2a1f2e', flat=True)
    c.rect(35, 19, 36, 20, '#2a1f2e', flat=True)
    c.put(32, 21, SKIN_DARK, flat=True)
    c.put(32, 22, SKIN_DARK, flat=True)
    c.rect(28, 24, 36, 25, '#6e7386', flat=True)
    c.put(27, 25, '#6e7386', flat=True)
    c.put(37, 25, '#6e7386', flat=True)
    mouth(c, 26, 31, 33, '#7a3434')
    return c


def wren():
    """Wren, 8: oversized blazer covered in bird badges, binoculars, crayon behind an ear."""
    c = Canvas()
    shadow(c)
    blazer = '#2f5fa8'
    kid(c, shirt=blazer, trousers='#3a3f58', shoes='#7a3a2a', socks='#f2d24a')
    # oversized sleeves that swallow the hands
    c.rrect(15, 36, 22, 50, blazer, r=2)
    c.rrect(42, 36, 49, 50, blazer, r=2)
    c.rect(17, 49, 20, 50, SKIN)
    c.rect(44, 49, 47, 50, SKIN)
    # shirt and bow tie
    c.poly([(28, 34), (36, 34), (32, 41)], '#f4f6fb')
    c.rect(30, 35, 34, 36, '#d8443a')
    c.put(32, 35, '#a8302a', flat=True)
    # bird badges
    for bx, by, col in ((24, 40, '#f2d24a'), (38, 42, '#e86a5a'), (25, 46, '#6ac08a'), (37, 47, '#f4f6fb')):
        c.rect(bx, by, bx + 2, by + 1, col, flat=True)
        c.put(bx + 3, by, '#e89a3a', flat=True)
    # binoculars on a strap
    c.line(26, 34, 29, 42, '#4a3a30', flat=True)
    c.line(38, 34, 35, 42, '#4a3a30', flat=True)
    c.rrect(27, 42, 31, 46, '#3a3a44', r=1)
    c.rrect(33, 42, 37, 46, '#3a3a44', r=1)
    c.put(29, 45, '#9ac8f0', flat=True)
    c.put(35, 45, '#9ac8f0', flat=True)
    # messy brown hair with a cowlick
    hair = '#7a4a2a'
    c.ellipse(32, 17, 13, 9, hair, y_to=18)
    c.rect(19, 15, 22, 24, hair)
    c.rect(42, 15, 45, 24, hair)
    c.poly([(31, 9), (35, 3), (36, 9)], hair)
    c.poly([(24, 11), (22, 6), (28, 9)], hair)
    for x in range(23, 42, 3):
        c.put(x, 18, hair)
        c.put(x + 1, 19, hair)
    # crayon behind the right ear
    c.line(44, 14, 49, 22, '#d8443a')
    c.line(45, 14, 50, 22, '#d8443a')
    c.put(50, 23, '#f2c9a0', flat=True)
    # big delighted eyes, open smile
    eyes(c, 22, 27, 36)
    cheeks(c, 27)
    c.rect(30, 27, 34, 28, '#7a2a2a', flat=True)
    c.rect(31, 28, 33, 28, '#e87a7a', flat=True)
    return c


def toby():
    """Toby, 6: striped jumper, holds a green toy dinosaur."""
    c = Canvas()
    shadow(c)
    kid(c, shirt='#e8a23a', trousers='#4a6fb0', shoes='#d8443a')
    for y in (38, 42, 46):
        c.rect(23, y, 41, y, '#f6e0a8')
    # short ginger hair
    hair = '#d0702a'
    c.ellipse(32, 16, 12.5, 7.5, hair, y_to=17)
    c.rect(20, 14, 22, 21, hair)
    c.rect(42, 14, 44, 21, hair)
    c.poly([(28, 18), (30, 21), (32, 18)], hair)
    eyes(c, 22, 27, 36)
    cheeks(c, 27)
    smile(c, 27)
    # dinosaur held up in the right hand
    dino = '#5aa84a'
    c.ellipse(49, 44, 6, 4, dino)
    c.rrect(51, 34, 55, 44, dino, r=2)
    c.ellipse(55, 34, 4, 3, dino)
    c.rect(45, 46, 47, 50, dino)
    c.rect(50, 47, 52, 50, dino)
    for y in (38, 41, 44):
        c.put(50, y, '#e8d24a', flat=True)
    c.put(56, 33, '#1a1a1a', flat=True)
    c.put(42, 44, dino)
    c.put(43, 45, dino)
    return c


def twins():
    """Priya and Pim, 7: two kids side by side in matching striped tops."""
    c = Canvas()
    shadow(c)
    for ox, hair, bow in ((-11, '#2a1c1c', '#e86a8a'), (11, '#2a1c1c', None)):
        top = '#3a8ac8'
        c.rect(27 + ox, 50, 30 + ox, 58, '#3a3f58')
        c.rect(34 + ox, 50, 37 + ox, 58, '#3a3f58')
        c.rrect(25 + ox, 58, 30 + ox, 61, '#f4f6fb')
        c.rrect(34 + ox, 58, 39 + ox, 61, '#f4f6fb')
        c.rrect(24 + ox, 36, 40 + ox, 51, top, r=3)
        for y in (40, 44, 48):
            c.rect(25 + ox, y, 39 + ox, y, '#f4f6fb')
        c.rect(29 + ox, 33, 35 + ox, 36, SKIN_BROWN)
        c.ellipse(32 + ox, 25, 10, 10, SKIN_BROWN)
        c.ellipse(32 + ox, 19, 10.5, 6, hair, y_to=20)
        c.rect(22 + ox, 18, 24 + ox, 26, hair)
        c.rect(40 + ox, 18, 42 + ox, 26, hair)
        if bow:
            c.rect(36 + ox, 13, 41 + ox, 16, bow)
            c.put(38 + ox, 14, mix(hexc(bow), (40, 10, 30), 0.4), flat=True)
            c.rect(21 + ox, 24, 23 + ox, 34, hair)
        c.rect(28 + ox, 24, 29 + ox, 26, '#1e1418', flat=True)
        c.rect(35 + ox, 24, 36 + ox, 26, '#1e1418', flat=True)
        c.put(28 + ox, 24, '#ffffff', flat=True)
        c.put(35 + ox, 24, '#ffffff', flat=True)
        smile(c, 29, '#5a1e1e')
    return c


def bartholomew():
    """Bartholomew Finch, 9: hall monitor sash, whistle, neat side parting, frown."""
    c = Canvas()
    shadow(c)
    kid(c, shirt='#f4f6fb', trousers='#2b2f45', shoes='#1c1a22', socks='#8a8298')
    # tank top
    c.rrect(23, 38, 41, 51, '#4a7a4a', r=3)
    c.poly([(27, 34), (37, 34), (32, 40)], '#f4f6fb')
    # sash across the chest
    c.poly([(22, 35), (26, 35), (42, 49), (42, 52), (38, 52), (22, 39)], '#f2a03a')
    c.rect(29, 41, 33, 44, '#f6d84a', flat=True)  # badge
    c.put(31, 42, '#c87a1a', flat=True)
    # whistle cord
    c.line(28, 34, 26, 40, '#d8443a', flat=True)
    c.rect(25, 40, 27, 42, '#b8c0cc')
    # neat hair, hard side parting
    hair = '#c8a050'
    c.ellipse(32, 16, 12.5, 7.5, hair, y_to=18)
    c.rect(20, 14, 22, 22, hair)
    c.rect(42, 14, 44, 20, hair)
    c.poly([(24, 18), (40, 13), (44, 18)], hair)
    c.line(27, 11, 26, 16, '#a07a38', flat=True)
    # stern brows, flat mouth
    c.line(26, 20, 29, 21, '#7a5a2a', flat=True)
    c.line(35, 21, 38, 20, '#7a5a2a', flat=True)
    eyes(c, 23, 27, 36, big=False)
    mouth(c, 28)
    return c


def daisy():
    """Daisy, 5: pigtails with daisies, pink dress, mid dance step."""
    c = Canvas()
    shadow(c)
    dress = '#e87aa8'
    kid(c, shirt=dress, trousers=SKIN, shoes='#e84a6a', socks='#f4f6fb', head_cy=24, head_r=11)
    c.poly([(19, 50), (45, 50), (41, 40), (23, 40)], dress)
    for x in range(21, 44, 4):
        c.put(x, 49, '#f4f6fb', flat=True)
    # yellow pigtails
    hair = '#f0c040'
    c.ellipse(32, 18, 11.5, 7.5, hair, y_to=19)
    c.ellipse(17, 24, 4, 6, hair)
    c.ellipse(47, 24, 4, 6, hair)
    c.rect(21, 17, 22, 24, hair)
    c.rect(42, 17, 43, 24, hair)
    # daisies in the hair
    for fx, fy in ((19, 15), (45, 15)):
        for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
            c.put(fx + dx, fy + dy, '#ffffff', flat=True)
        c.put(fx, fy, '#f0a020', flat=True)
    eyes(c, 23, 27, 36)
    cheeks(c, 27)
    smile(c, 27)
    return c


def oliver():
    """Oliver, 10: round glasses, sweater vest, holds his one chess book."""
    c = Canvas()
    shadow(c)
    kid(c, shirt='#7a5aa8', trousers='#5a4a3a', shoes='#3a2c2a')
    c.poly([(28, 34), (36, 34), (32, 39)], '#f4f6fb')
    # the book, held to the chest
    c.rrect(24, 40, 36, 50, '#2b5a8a', r=1)
    c.rect(25, 41, 35, 41, '#4a7ab0')
    c.rect(28, 44, 32, 46, '#f4f6fb', flat=True)  # a tiny knight on the cover
    c.put(29, 43, '#f4f6fb', flat=True)
    c.rect(36, 41, 36, 49, '#f4ead8')
    # dark curly hair
    hair = '#3a2620'
    c.ellipse(32, 16, 13, 8, hair, y_to=18)
    for x in range(21, 44, 3):
        c.ellipse(x, 11, 2, 2, hair)
    c.rect(20, 14, 22, 22, hair)
    c.rect(42, 14, 44, 22, hair)
    # round glasses
    for gx in (28, 36):
        c.ellipse(gx, 23.5, 3.5, 3.5, '#e6eef8', flat=True)
        c.ellipse(gx, 23.5, 2.5, 2.5, '#ffffff', flat=True)
        c.rect(gx - 1, 23, gx, 24, '#2a1f2e', flat=True)
    c.rect(31, 23, 33, 23, '#3a3a44', flat=True)
    for gx in (28, 36):
        for a in range(0, 360, 20):
            import math
            c.put(round(gx - 0.5 + 3.5 * math.cos(math.radians(a))), round(23 + 3.5 * math.sin(math.radians(a))), '#3a3a44', flat=True)
    mouth(c, 29, 30, 34)
    c.put(34, 28, '#8a3a3a', flat=True)
    return c


def coach_plover():
    """Coach Dorothy Plover: blue tracksuit, whistle, clipboard, grey bun."""
    c = Canvas()
    shadow(c)
    suit = '#2f6fb8'
    c.rect(25, 46, 30, 59, suit)
    c.rect(34, 46, 39, 59, suit)
    c.rect(29, 47, 29, 58, '#f4f6fb')
    c.rect(35, 47, 35, 58, '#f4f6fb')
    c.rrect(23, 58, 30, 61, '#f4f6fb')
    c.rrect(34, 58, 41, 61, '#f4f6fb')
    c.rrect(20, 30, 44, 49, suit, r=4)
    c.rrect(15, 32, 21, 47, suit, r=2)
    c.rrect(43, 32, 49, 47, suit, r=2)
    c.rect(21, 32, 21, 47, '#f4f6fb')
    c.rect(43, 32, 43, 47, '#f4f6fb')
    c.rect(32, 31, 32, 48, '#d8dde8', flat=True)  # zip
    c.rrect(15, 46, 21, 49, SKIN, r=2)
    # clipboard in the left hand
    c.rrect(9, 38, 19, 52, '#a8784a', r=1)
    c.rect(10, 40, 18, 51, '#f4f6fb')
    for y in (43, 46, 49):
        c.rect(11, y, 17, y, '#8a9ab8', flat=True)
    c.rect(12, 37, 16, 39, '#b8c0cc')
    c.rrect(43, 46, 49, 49, SKIN, r=2)
    # whistle on a cord
    c.line(28, 30, 31, 37, '#d8443a', flat=True)
    c.line(36, 30, 33, 37, '#d8443a', flat=True)
    c.rrect(30, 37, 34, 40, '#e8b840', r=1)
    # head
    c.rect(29, 27, 35, 30, SKIN)
    c.ellipse(32, 18, 10, 11, SKIN)
    c.ellipse(21.5, 19, 1.8, 2.5, SKIN)
    c.ellipse(42.5, 19, 1.8, 2.5, SKIN)
    hair = '#b8bccb'
    c.ellipse(32, 12, 11, 6, hair, y_to=14)
    c.ellipse(32, 5, 5, 4, hair)  # bun
    c.rect(21, 11, 23, 19, hair)
    c.rect(41, 11, 43, 19, hair)
    # kind eyes, small smile
    c.line(27, 19, 29, 18, '#2a1f2e', flat=True)
    c.line(35, 18, 37, 19, '#2a1f2e', flat=True)
    c.put(26, 23, '#f0a0a0', flat=True)
    c.put(38, 23, '#f0a0a0', flat=True)
    c.put(30, 24, '#8a3a3a', flat=True)
    c.rect(31, 25, 33, 25, '#8a3a3a', flat=True)
    c.put(34, 24, '#8a3a3a', flat=True)
    return c


def seller():
    """The market seller in the prologue: hooded coat, face in shadow, a lantern glow."""
    c = Canvas()
    shadow(c)
    coat = '#5a4a3a'
    c.poly([(18, 61), (46, 61), (42, 30), (22, 30)], coat)
    c.ellipse(32, 22, 13, 13, coat)
    c.ellipse(32, 24, 8, 8.5, '#2a2028', flat=True)
    c.rect(28, 23, 29, 24, '#f0d070', flat=True)
    c.rect(35, 23, 36, 24, '#f0d070', flat=True)
    c.rect(31, 30, 33, 46, '#4a3a2e', flat=True)
    # the boxed board held out
    c.rrect(22, 42, 42, 50, '#a8784a', r=1)
    for x in range(23, 42, 4):
        c.rect(x, 44, x + 1, 45, '#f4ead8', flat=True)
        c.rect(x + 2, 46, x + 3, 47, '#f4ead8', flat=True)
    return c


DRAW = {
    'viktor': viktor,
    'wren': wren,
    'toby': toby,
    'twins': twins,
    'bartholomew': bartholomew,
    'daisy': daisy,
    'oliver': oliver,
    'coach-plover': coach_plover,
    'seller': seller,
}

if __name__ == '__main__':
    for name, fn in DRAW.items():
        d = OUT / name
        d.mkdir(parents=True, exist_ok=True)
        fn().render().save(d / 'south.png')
        print('wrote', d / 'south.png')
