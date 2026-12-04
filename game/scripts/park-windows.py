# Park night lights (art direction 15.4). Run from the repo root:
#   python3 game/scripts/park-windows.py
# Makes park-back-windows.webp (lit panes on the near houses) and skyline-windows.webp
# (a few lit dots on the far roofs). Both are transparent overlays, shown only at night.
import random
from PIL import Image

PARK = 'game/src/assets/park/'
WARM = [(255, 214, 140, 255), (255, 196, 112, 255), (255, 232, 170, 255)]


def lit_panes(src, out, seed):
    """Finds the window rectangles (wall on all four sides) and lights about 40% of them."""
    from PIL import Image
    im = Image.open(PARK + src).convert('RGBA'); w, h = im.size; px = im.load()
    def lum(c): return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
    def pane(x, y):
        r, g, b, a = px[x, y]
        return a > 200 and b >= r and g <= b + 10 and lum((r, g, b)) < 190
    def wall(x, y):
        if not (0 <= x < w and 0 <= y < h): return False
        r, g, b, a = px[x, y]
        green = g > r + 15 and g > b + 15
        return a > 200 and not green and lum((r, g, b)) >= 110 and not pane(x, y)
    seen = set(); comps = []
    for y in range(h):
        for x in range(w):
            if (x, y) in seen or not pane(x, y): continue
            stack = [(x, y)]; seen.add((x, y)); comp = []
            while stack:
                cx, cy = stack.pop(); comp.append((cx, cy))
                for nx, ny in ((cx+1, cy), (cx-1, cy), (cx, cy+1), (cx, cy-1)):
                    if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in seen and pane(nx, ny):
                        seen.add((nx, ny)); stack.append((nx, ny))
            xs = [p[0] for p in comp]; ys = [p[1] for p in comp]
            x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
            mx, my = (x0 + x1) // 2, (y0 + y1) // 2
            boxed = all(any(wall(*q) for q in qs) for qs in (
                [(x0 - 1, my), (x0 - 2, my)], [(x1 + 1, my), (x1 + 2, my)],
                [(mx, y0 - 1), (mx, y0 - 2)], [(mx, y1 + 1), (mx, y1 + 2)]))
            if 6 <= len(comp) <= 120 and 2 <= x1 - x0 <= 12 and 3 <= y1 - y0 <= 11 and boxed:
                comps.append(comp)
    rng = random.Random(seed)
    o = Image.new('RGBA', (w, h), (0, 0, 0, 0)); op = o.load(); lit = 0
    for comp in comps:
        if rng.random() > 0.42: continue
        lit += 1
        warm = rng.choice([(255, 214, 140, 255), (255, 196, 112, 255), (255, 232, 170, 255)])
        # The panes light up; the dark frame stays.
        for x, y in comp:
            if lum(px[x, y]) >= 70: op[x, y] = warm
    o.save(PARK + out, 'WEBP', lossless=True)
    print(src, 'windows', len(comps), 'lit', lit)


def roof_dots(src, out, seed, count=34):
    """The far skyline has no windows drawn: a few lit dots on the dark roofs."""
    im = Image.open(PARK + src).convert('RGBA'); w, h = im.size; px = im.load()
    o = Image.new('RGBA', (w, h), (0, 0, 0, 0)); op = o.load(); rng = random.Random(seed); n = 0
    def dark(x, y):
        r, g, b, a = px[x, y]
        return a > 240 and 0.3 * r + 0.59 * g + 0.11 * b < 70
    for _ in range(5000):
        if n >= count: break
        x = rng.randrange(2, w - 3); y = rng.randrange(int(h * 0.74), h - 3)
        if all(dark(x + dx, y + dy) for dx in (-1, 0, 1, 2) for dy in (-1, 0, 1, 2)):
            c = rng.choice(WARM)
            op[x, y] = c
            if rng.random() < 0.5: op[x + 1, y] = c
            n += 1
    o.save(PARK + out, 'WEBP', lossless=True)
    print(src, 'dots', n)


lit_panes('park-back.webp', 'park-back-windows.webp', 7)
roof_dots('skyline.webp', 'skyline-windows.webp', 11)
