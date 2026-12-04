"""Draws the pigeon avatar layers as 64x64 pixel art (docs/progression.md section 5).

The base bust is a PixelLab pigeon (prompt in docs/art/sprite-list.md), saved as
game/scripts/avatar-base.png. Feather sets are colour swaps of it, so every body
has the same shape. Hats, eyes, neck and held items are drawn here on the same
grid, so any part sits on any body. Run from the repo root:

    python3 game/scripts/draw-avatar-parts.py

Writes game/src/assets/avatar/<part id without "avatar:">.png.
"""
import colorsys
from pathlib import Path
from PIL import Image

S = 64
HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'src' / 'assets' / 'avatar'
INK = (27, 26, 34, 255)
# The base is moved down and right on the canvas, so hats have room above the head.
SHIFT = (4, 8)


def hexc(h, a=255):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


def base():
    src = Image.open(HERE / 'avatar-base.png').convert('RGBA')
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    img.alpha_composite(src, SHIFT)
    return img


def is_eye(r, g, b):
    return r > 170 and 80 < g < 175 and b < 100


def recolour(img, fn):
    out = img.copy()
    for y in range(S):
        for x in range(S):
            r, g, b, a = img.getpixel((x, y))
            if a == 0 or is_eye(r, g, b):
                continue
            h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
            if l < 0.13:  # outline and pupil stay
                continue
            out.putpixel((x, y), fn(x, y, h, l, s) + (a,))
    return out


def ramp(stops, l):
    """Pick a colour from dark to light stops by lightness."""
    i = max(0, min(len(stops) - 1, int((l - 0.13) / 0.8 * len(stops))))
    return hexc(stops[i])[:3]


def slate(x, y, h, l, s):
    if s > 0.18:  # neck sheen: deeper
        r, g, b = colorsys.hls_to_rgb(h, l * 0.8, s * 0.9)
        return (round(r * 255), round(g * 255), round(b * 255))
    return ramp(['#2e3440', '#3c4452', '#4b5462', '#5b6472', '#6d7684', '#8590a0'], l * 0.92)


def pied(x, y, h, l, s):
    # White with grey patches on the wing side and a dark cap; the neck sheen stays.
    patch = (x - SHIFT[0] < 26 and y - SHIFT[1] > 34) or (y - SHIFT[1] < 12 and x - SHIFT[0] < 36)
    if s > 0.18 and not patch:
        return tuple(round(c * 255) for c in colorsys.hls_to_rgb(h, min(0.8, l * 1.15), s))
    if patch:
        return ramp(['#3e3a48', '#524c5e', '#6e6680', '#857c96', '#9a92aa'], l)
    return ramp(['#9c97a2', '#c4c0c8', '#dcd8de', '#ece8e1', '#f6f3ee', '#ffffff'], l)


def golden(x, y, h, l, s):
    return ramp(['#6a4410', '#8c5e16', '#b98a22', '#d9a93a', '#ebc463', '#f6e2a0'], l)


def layer():
    return Image.new('RGBA', (S, S), (0, 0, 0, 0))


def px(img, x, y, c):
    if 0 <= x < S and 0 <= y < S:
        img.putpixel((x, y), hexc(c) if isinstance(c, str) else c)


def rect(img, x0, y0, x1, y1, c):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            px(img, x, y, c)


def outline(img):
    """A dark outline round everything drawn on the layer."""
    src = img.copy()
    for y in range(S):
        for x in range(S):
            if src.getpixel((x, y))[3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < S and 0 <= ny < S and src.getpixel((nx, ny))[3] and src.getpixel((nx, ny))[:3] != INK[:3]:
                    img.putpixel((x, y), INK)
                    break
    return img


def dome(img, cx, top, half, bottom, c, light):
    """A rounded cap from `top` to `bottom`, `half` wide at the brim."""
    for y in range(top, bottom + 1):
        t = (y - top) / max(1, bottom - top)
        w = round(half * (0.55 + 0.45 * (1 - (1 - t) ** 2)))
        for x in range(cx - w, cx + w + 1):
            px(img, x, y, light if x < cx - w + 3 and y < bottom - 1 else c)


# Head geometry on the shifted canvas: crown at y 14, head 27..49 wide, eye at (36..38, 22..24).
HX, HTOP = 38, 11


def beanie(main='#2f6db3', brim='#1f5590', light='#4a8ad0', pompom=None):
    img = layer()
    dome(img, HX, HTOP - 7, 11, HTOP + 4, main, light)
    rect(img, HX - 12, HTOP + 4, HX + 11, HTOP + 7, brim)
    for x in range(HX - 11, HX + 11, 3):
        px(img, x, HTOP + 5, light)
    if pompom:
        rect(img, HX - 2, HTOP - 11, HX + 2, HTOP - 7, pompom)
        rect(img, HX - 3, HTOP - 10, HX + 3, HTOP - 8, pompom)
    return outline(img)


def graduation_cap():
    img = layer()
    rect(img, HX - 8, HTOP - 1, HX + 8, HTOP + 4, '#22252e')
    for i in range(7):  # the flat board, seen at a slant
        rect(img, HX - 14 + i, HTOP - 4 - i // 2, HX + 14 - i, HTOP - 4 - i // 2, '#2e3240' if i else '#3c4152')
    rect(img, HX - 1, HTOP - 8, HX + 1, HTOP - 7, '#e2b23c')
    for y in range(HTOP - 6, HTOP + 8):
        px(img, HX + 13, y, '#e2b23c')
    rect(img, HX + 12, HTOP + 8, HX + 14, HTOP + 10, '#e2b23c')
    return outline(img)


def odd_socks():
    """A sock worn as a hat: pink with white stripes, the toe flopping forward."""
    img = layer()
    dome(img, HX - 1, HTOP - 4, 11, HTOP + 5, '#e85d8a', '#f08aaa')
    rect(img, HX + 6, HTOP - 7, HX + 14, HTOP - 2, '#e85d8a')
    rect(img, HX + 12, HTOP - 4, HX + 16, HTOP + 1, '#e85d8a')
    for y in (HTOP - 1, HTOP + 3):
        for x in range(HX - 10, HX + 10):
            px(img, x, y, '#ffffff')
    rect(img, HX - 12, HTOP + 5, HX + 10, HTOP + 7, '#f3efe6')
    return outline(img)


def crown(main='#e2b23c', jewel='#f6e6b4', light='#f3d27a'):
    img = layer()
    rect(img, HX - 10, HTOP - 2, HX + 10, HTOP + 4, main)
    for i, x in enumerate((HX - 10, HX - 5, HX, HX + 5, HX + 10)):
        h = 8 if i == 2 else 6 if i in (1, 3) else 5
        rect(img, x - 1, HTOP - 2 - h, x + 1, HTOP - 2, main)
        px(img, x, HTOP - 3 - h, jewel)
    rect(img, HX - 10, HTOP - 2, HX - 8, HTOP + 3, light)
    for x in (HX - 5, HX, HX + 5):
        rect(img, x, HTOP + 1, x + 1, HTOP + 2, '#c8402f' if x == HX else jewel)
    return outline(img)


def suspicious_eyes():
    img = layer()
    rect(img, 34, 21, 40, 22, '#3b3846')  # heavy lid over the eye
    rect(img, 35, 23, 39, 23, '#5a5566')
    return img


def monocle():
    img = layer()
    ring = [(35, 19), (36, 19), (37, 19), (38, 19), (39, 20), (40, 21), (40, 22), (40, 23), (40, 24), (39, 25), (38, 26),
            (37, 26), (36, 26), (35, 26), (34, 25), (33, 24), (33, 23), (33, 22), (33, 21), (34, 20)]
    for x, y in ring:
        px(img, x, y, '#d9a93a')
    px(img, 34, 21, '#f6e2a0')
    for i, (x, y) in enumerate(((40, 27), (41, 29), (41, 31), (40, 33), (39, 35), (38, 37))):
        px(img, x, y, '#b8902a' if i % 2 else '#e2b23c')
    return img


def gold_chain():
    img = layer()
    pts = [(26, 39), (28, 41), (30, 42), (32, 43), (34, 44), (36, 44), (38, 44), (40, 43), (42, 42), (44, 40), (46, 38)]
    for i, (x, y) in enumerate(pts):
        c = '#f3d27a' if i % 2 else '#c8961e'
        rect(img, x, y, x + 1, y + 1, c)
    rect(img, 35, 45, 37, 48, '#e2b23c')  # a pendant
    px(img, 35, 45, '#fff1c2')
    return outline(img)


def cord(img, c, dark):
    """A cord round the neck, like the Gold Chain, meeting at the middle of the chest."""
    pts = [(26, 39), (28, 41), (30, 42), (32, 43), (34, 44), (36, 45), (38, 44), (40, 43), (42, 42), (44, 40), (46, 38)]
    for i, (x, y) in enumerate(pts):
        rect(img, x, y, x + 1, y, c)
        px(img, x, y + 1, dark if i % 2 else c)


def park_whistle():
    """The Coach's whistle: a silver pea whistle on her blue cord, mouthpiece to the right."""
    img = layer()
    cord(img, '#2f6fb8', '#1f5590')
    # the round barrel, low on the left
    for y in range(45, 57):
        for x in range(27, 40):
            d = (x - 33) ** 2 + (y - 51) ** 2
            if d <= 30:
                px(img, x, y, '#7c8594' if y - x > 21 else '#aab3c0' if y >= 53 else '#d4dae3')
    rect(img, 36, 46, 45, 50, '#d4dae3')  # the mouthpiece, off the top of the barrel
    rect(img, 36, 50, 45, 50, '#aab3c0')
    rect(img, 30, 47, 32, 48, '#ffffff')  # shine, light from the top left
    px(img, 29, 49, '#ffffff')
    rect(img, 37, 47, 43, 47, '#ffffff')
    rect(img, 32, 50, 35, 51, '#3b3846')  # the sound hole
    rect(img, 33, 44, 34, 45, '#7c8594')  # the ring the cord goes through
    return outline(img)


def tin_whistle():
    """A penny whistle: a long tin tube on a red string, hanging at a slant, finger holes down it."""
    img = layer()
    cord(img, '#c8402f', '#9a2a20')
    for i in range(14):
        x, y = 34 + i * 2 // 3, 45 + i
        for k in range(4):
            c = '#e9c13c' if i < 2 else ('#ffffff' if k == 0 else '#d4dae3' if k == 1 else '#aab3c0' if k == 2 else '#7c8594')
            px(img, x + k, y, c)
    for i in (6, 9, 12):  # finger holes
        px(img, 36 + i * 2 // 3, 45 + i, '#3b3846')
    px(img, 36, 47, '#3b3846')  # the mouth slot
    return outline(img)


def baguette(main='#d9a560', score='#8a5a26', light='#ecc27e', dark='#b07a3a'):
    """A baguette held across the chest, rising to the right, round at both ends."""
    img = layer()
    n = 24
    for i in range(n):
        x, y = 36 + i, 61 - (i * 2) // 3
        end = min(i, n - 1 - i)
        thick = 4 if end == 0 else 6 if end == 1 else 7
        for k in range(thick):
            yy = y - k - (7 - thick) // 2
            c = light if k >= thick - 2 else dark if k == 0 else main
            px(img, x, yy, c)
    for i in (5, 10, 15, 20):
        x, y = 36 + i, 61 - (i * 2) // 3
        px(img, x, y - 5, score)
        px(img, x + 1, y - 6, score)
        px(img, x - 1, y - 4, score)
    return outline(img)


def bottle_cap():
    img = layer()
    cx, cy = 54, 54
    for y in range(cy - 7, cy + 8):
        for x in range(cx - 7, cx + 8):
            d = (x - cx) ** 2 + (y - cy) ** 2
            if d <= 49:
                px(img, x, y, '#f3efe6' if d <= 12 else '#c8402f' if d <= 36 else '#9a2a20')
    for a in range(0, 360, 30):
        import math
        px(img, round(cx + 7.6 * math.cos(math.radians(a))), round(cy + 7.6 * math.sin(math.radians(a))), '#c8402f')
    px(img, cx - 2, cy - 2, '#ffffff')
    return outline(img)


def prism(x, y, h, l, s):
    """Prism Feathers (Mythic): pearly feathers with a soft rainbow running across the bird.
    No cyan or teal, which mean fog. The page adds a slow shimmer."""
    stops = ['#b08ae0', '#e08ac8', '#f0a878', '#e8d070', '#9ed870', '#b08ae0']
    t = ((x - SHIFT[0] - 10) + (y - SHIFT[1]) * 0.6) / 70 * (len(stops) - 1)
    i = max(0, min(len(stops) - 2, int(t)))
    a, b = hexc(stops[i]), hexc(stops[i + 1])
    k = t - i
    tint = [(a[c] * (1 - k) + b[c] * k) * 0.85 + 255 * 0.15 for c in range(3)]  # pearly: a little white
    light = 0.62 + l * 0.6  # keep the bird's own shading, lifted to a pearly sheen
    return tuple(max(0, min(255, round(tint[c] * light))) for c in range(3))


def halo():
    """The Halo (Mythic): a gold ring floating over the head, seen a little from the front."""
    img = layer()
    cx, cy, rx, ry = HX, HTOP - 7, 11, 3.2
    for y in range(S):
        for x in range(S):
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            inner = ((x - cx) / (rx - 2.4)) ** 2 + ((y - cy) / (ry - 1.6)) ** 2
            if d <= 1 and inner > 1:
                px(img, x, y, '#f6e2a0' if y < cy else '#e2b23c' if x < cx + 4 else '#c8961e')
    for x, y in ((cx - 7, cy - 2), (cx + 3, cy - 3)):
        px(img, x, y, '#ffffff')
    return outline(img)


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    b = base()
    parts = {
        'rock_dove': b,
        'slate': recolour(b, slate),
        'pied_feathers': recolour(b, pied),
        'golden_feathers': recolour(b, golden),
        'prism_feathers': recolour(b, prism),
        'halo': halo(),
        'beanie': beanie(),
        'winter_beanie': beanie('#c8402f', '#f3efe6', '#e06a58', pompom='#f3efe6'),
        'graduation_cap': graduation_cap(),
        'odd_socks': odd_socks(),
        'crumb_crown': crown(),
        'suspicious_eyes': suspicious_eyes(),
        'viktors_monocle': monocle(),
        'gold_chain': gold_chain(),
        'park_whistle': park_whistle(),
        'tin_whistle': tin_whistle(),
        'baguette': baguette(),
        'golden_baguette': baguette('#e9c13c', '#a0781a', '#f6e2a0', '#c8961e'),
        'bottle_cap': bottle_cap(),
    }
    for name, img in parts.items():
        img.save(OUT / f'{name}.png')
        print('wrote', OUT / f'{name}.png')


if __name__ == '__main__':
    build()
