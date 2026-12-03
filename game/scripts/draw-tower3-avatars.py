"""Draws the Tower 3 (the Old Palm House) story avatars as 64x64 pixel art, front facing.

Same hand-drawn style as the Tower 1 and 2 casts: it reuses the canvas and
helpers in draw-story-avatars.py and draw-tower2-avatars.py. Run from the repo root:

    python3 game/scripts/draw-tower3-avatars.py

Writes game/src/assets/characters/<id>/south.png for each character below.
Basil and the Potting Shed keeper are pigeons made with PixelLab (see
docs/art/sprite-list.md), not drawn here.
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
Canvas, SKIN, SKIN_DARK, SKIN_BROWN, OUT = A.Canvas, A.SKIN, A.SKIN_DARK, A.SKIN_BROWN, A.OUT
shadow, eyes, kid, mouth, smile, cheeks = A.shadow, A.eyes, A.kid, A.mouth, A.smile, A.cheeks
adult, adult_head, ring = T2.adult, T2.adult_head, T2.ring

INK = '#2a1f2e'
SOIL = '#5a3a22'
LEAF = '#4f9a3a'
LEAF_DARK = '#2f6a2a'
PEARL = '#f4f0ea'


def soft_eyes(c, y, lx=27, rx=36):
    """Kind, half-closed eyes: a lid line over a small dark eye."""
    for ex in (lx, rx):
        c.rect(ex - 1, y - 1, ex + 2, y - 1, '#6a5a5a', flat=True)
        c.rect(ex, y, ex + 1, y, INK, flat=True)


def hazel():
    """Hazel Moss, the Groundskeeper: apron over a black velvet gown, pearls, secateurs, Basil in his pot."""
    c = Canvas()
    shadow(c)
    gown = '#241c2e'
    adult(c, coat=gown, trousers=gown, shoes='#2f5a2a', hands=False)
    # long gown to the boots, then green wellingtons
    c.poly([(20, 44), (44, 44), (46, 55), (18, 55)], gown)
    c.rrect(22, 53, 30, 61, '#3a6a32', r=2)
    c.rrect(34, 53, 42, 61, '#3a6a32', r=2)
    c.rect(22, 53, 30, 54, '#4f8a42')
    c.rect(34, 53, 42, 54, '#4f8a42')
    # canvas gardening apron with a pocket
    apron = '#8a7a52'
    c.rect(24, 34, 40, 52, apron)
    c.rect(26, 31, 38, 34, apron)
    c.rect(27, 44, 37, 49, '#76683f')
    c.line(27, 44, 37, 44, '#5e5232', flat=True)
    # a trowel handle in the pocket
    c.rect(35, 41, 36, 44, '#8a5a32')
    # soil on the gloves (gardening gloves, not bare hands)
    glove = '#b89a6a'
    c.rrect(15, 46, 21, 49, glove, r=2)
    c.rrect(43, 46, 49, 49, glove, r=2)
    for x, y in ((16, 48), (19, 47), (45, 48), (47, 49)):
        c.put(x, y, SOIL, flat=True)
    # Basil in his flowerpot, held at her side
    pot = '#c0643a'
    c.poly([(42, 40), (54, 40), (52, 52), (44, 52)], pot)
    c.rect(41, 38, 55, 40, '#d27a4a')
    c.rect(42, 37, 54, 37, SOIL)
    c.ellipse(48, 34, 5, 4.5, '#8a92a8')       # Basil's body
    c.ellipse(48, 29, 3.2, 3, '#7a84a0')       # head
    c.rect(46, 32, 50, 33, '#4a8a7a', flat=True)  # green neck sheen
    c.put(47, 29, INK, flat=True)
    c.put(49, 29, INK, flat=True)
    c.rect(48, 30, 48, 31, '#e08a3a', flat=True)  # beak
    # secateurs on a red ribbon
    c.line(27, 31, 31, 37, '#a8323a', flat=True)
    c.line(37, 31, 33, 37, '#a8323a', flat=True)
    c.rect(31, 37, 33, 39, '#c8ccd4', flat=True)
    c.put(31, 40, '#c8ccd4', flat=True)
    c.put(33, 40, '#c8ccd4', flat=True)
    c.rect(30, 41, 30, 42, '#a8323a', flat=True)
    c.rect(34, 41, 34, 42, '#a8323a', flat=True)
    adult_head(c)
    # pearls at the collar, drawn over the neck
    for x in range(24, 39, 3):
        y = 30 + (1 if 26 < x < 36 else 0)
        c.rect(x, y, x + 1, y, PEARL, flat=True)
        c.rect(x, y + 1, x + 1, y + 1, '#b8b0a8', flat=True)
    # silver hair in a loose bun with a sprig in it
    hair = '#c8ccd8'
    c.ellipse(32, 12, 11, 6, hair, y_to=14)
    c.ellipse(32, 5, 5, 4, hair)
    c.rect(21, 11, 23, 20, hair)
    c.rect(41, 11, 43, 20, hair)
    c.line(36, 3, 39, 0, LEAF, flat=True)
    c.put(40, 1, LEAF, flat=True)
    # calm, kind face: soft eyes, small smile, rosy cheeks
    soft_eyes(c, 18)
    smile(c, 23, '#9a4a4a')
    cheeks(c, 21)
    return c


def rowan():
    """Rowan Thistle, 12: junior gardener, bucket hat, dungarees, watering can."""
    c = Canvas()
    shadow(c)
    kid(c, shirt='#e8d8a8', trousers='#3a6a8a', shoes='#4a3a2a', head_cy=23, head_r=11)
    # dungarees bib and straps
    c.rect(25, 40, 39, 51, '#3a6a8a')
    c.rect(25, 34, 26, 40, '#3a6a8a')
    c.rect(38, 34, 39, 40, '#3a6a8a')
    c.put(26, 40, '#e8c84a', flat=True)
    c.put(38, 40, '#e8c84a', flat=True)
    # muddy knees
    c.rect(27, 53, 29, 54, SOIL)
    c.rect(35, 54, 37, 55, SOIL)
    # watering can in the right hand, a few drops
    can = '#5aa05a'
    c.rrect(43, 44, 53, 53, can, r=2)
    c.line(53, 46, 59, 41, can)
    c.line(53, 47, 59, 42, can)
    c.rect(58, 40, 60, 42, '#3a7a3a')
    c.line(45, 43, 51, 43, '#3a7a3a', flat=True)
    for x, y in ((60, 45), (59, 48), (61, 50)):
        c.put(x, y, '#7ac0f0', flat=True)
    # brown hair under a floppy green bucket hat
    c.rect(21, 18, 23, 24, '#6a4022')
    c.rect(41, 18, 43, 24, '#6a4022')
    hat = '#6a9a4a'
    c.ellipse(32, 15, 10, 6, hat, y_to=16)
    c.rect(18, 15, 46, 17, '#5a8a3e')
    # freckles, wide eyes, an earnest little smile
    eyes(c, 21, 27, 36)
    for x, y in ((25, 25), (27, 26), (38, 25), (40, 26)):
        c.put(x, y, '#c8865a', flat=True)
    smile(c, 27)
    return c


def committee():
    """The Allotment Committee: three retirees in one big armchair, one with a gavel."""
    c = Canvas()
    shadow(c)
    chair = '#5a7a4a'
    # big armchair
    c.rrect(6, 24, 58, 44, chair, r=4)
    c.rrect(3, 34, 12, 56, '#4a6a3e', r=2)
    c.rrect(52, 34, 61, 56, '#4a6a3e', r=2)
    c.rect(10, 44, 54, 56, '#6a8a56')
    c.rect(10, 57, 13, 60, '#4a3020')
    c.rect(51, 57, 54, 60, '#4a3020')
    # three bodies squeezed in
    for cx, col in ((19, '#8a5a6a'), (32, '#6a6a8a'), (45, '#9a7a4a')):
        c.rrect(cx - 6, 38, cx + 6, 52, col, r=3)
    # three heads
    heads = ((19, '#f2c9a0'), (32, '#c98d62'), (45, '#f2c9a0'))
    for cx, skin in heads:
        c.ellipse(cx, 31, 6, 6.5, skin)
    # left: white curls; middle: bald with glasses; right: grey bun
    c.ellipse(19, 26, 6.5, 3.5, '#eeeef4', y_to=27)
    c.rect(13, 26, 14, 31, '#eeeef4')
    c.rect(24, 26, 25, 31, '#eeeef4')
    c.ellipse(45, 26, 6.5, 3.5, '#a8aab8', y_to=27)
    c.ellipse(45, 21, 3, 2.5, '#a8aab8')
    for gx in (29, 34):
        c.rect(gx, 30, gx + 2, 32, INK, flat=True)
        c.put(gx + 1, 31, '#e6eef8', flat=True)
    c.put(32, 31, INK, flat=True)
    for cx in (19, 45):
        c.put(cx - 2, 31, INK, flat=True)
        c.put(cx + 2, 31, INK, flat=True)
    for cx in (19, 32, 45):
        c.rect(cx - 1, 35, cx + 1, 35, '#8a3a3a', flat=True)
    # the chair's gavel, raised
    c.rect(4, 14, 9, 17, '#7a4a2a')
    c.line(7, 18, 11, 38, '#7a4a2a')
    # a hand up to vote
    c.rrect(55, 16, 58, 22, SKIN, r=1)
    c.rect(56, 23, 57, 34, '#9a7a4a')
    return c


def petunia():
    """Petunia Pottage: floral dress, sun hat, the prize marrow in her arms."""
    c = Canvas()
    shadow(c)
    dress = '#d87a9a'
    adult(c, coat=dress, trousers='#5a4a52', shoes='#6a3a2a')
    c.poly([(19, 44), (45, 44), (46, 58), (18, 58)], dress)
    for x, y in ((22, 47), (30, 52), (38, 48), (42, 55), (25, 56), (34, 45)):
        c.put(x, y, '#fff0f4', flat=True)
        c.put(x + 1, y, '#f8d84a', flat=True)
    # the prize marrow, huge, striped, with a red rosette
    m = '#4f8a3a'
    c.ellipse(32, 42, 15, 6, m)
    for x in range(19, 46, 4):
        c.line(x, 38, x + 1, 46, '#3a6a2a')
    c.ellipse(46, 41, 2, 2, '#8a7a4a')
    c.ellipse(24, 40, 3, 3, '#d83a3a')
    c.put(24, 40, '#f8d84a', flat=True)
    c.rect(23, 43, 23, 46, '#d83a3a', flat=True)
    c.rect(25, 43, 25, 46, '#d83a3a', flat=True)
    # hands under it
    c.rrect(15, 42, 20, 46, SKIN, r=2)
    c.rrect(44, 44, 49, 48, SKIN, r=2)
    adult_head(c)
    hair = '#b87a3a'
    c.rect(21, 13, 23, 22, hair)
    c.rect(41, 13, 43, 22, hair)
    # wide straw sun hat with a ribbon
    c.ellipse(32, 10, 10, 6, '#e8c87a', y_to=12)
    c.rect(15, 11, 49, 13, '#d8b86a')
    c.rect(22, 9, 42, 10, '#d87a9a')
    # proud: raised brows, closed happy eyes, big smile
    for ex in (27, 36):
        c.put(ex, 18, INK, flat=True)
        c.put(ex + 1, 17, INK, flat=True)
        c.put(ex + 2, 18, INK, flat=True)
    smile(c, 23)
    cheeks(c, 21)
    return c


def ferdinand():
    """Ferdinand Fungus: forager, bobble hat, waxed jacket, a basket of mushrooms, chewing."""
    c = Canvas()
    shadow(c)
    jacket = '#6a5a32'
    adult(c, coat=jacket, trousers='#3e4a3a', shoes='#3a2a1a')
    c.rect(31, 31, 32, 48, '#4e4224')
    for y in (36, 41, 46):
        c.put(30, y, '#c8a85a', flat=True)
    # wicker basket of mushrooms on the left arm
    c.rrect(6, 42, 20, 52, '#b8884a', r=2)
    for y in range(44, 52, 2):
        c.line(7, y, 19, y, '#9a6e3a')
    c.line(7, 42, 13, 34, '#9a6e3a')
    c.line(19, 42, 13, 34, '#9a6e3a')
    for cx, col in ((9, '#c84a3a'), (13, '#e8d8b8'), (17, '#a8743a')):
        c.ellipse(cx, 41, 2.5, 1.8, col)
        c.rect(cx, 42, cx, 43, '#f4ead8')
    c.put(9, 40, '#ffffff', flat=True)
    # a mushroom in the right hand, a bite out of it
    c.ellipse(47, 42, 3, 2, '#e8d8b8')
    c.put(49, 41, None)  # a bite out of it
    c.put(50, 42, None)
    c.rect(47, 44, 47, 46, '#f4ead8')
    adult_head(c)
    # big bushy beard
    beard = '#8a5a32'
    c.ellipse(32, 25, 9, 6, beard, y_from=21)
    c.rect(23, 19, 25, 24, beard)
    c.rect(39, 19, 41, 24, beard)
    c.rect(30, 24, 34, 25, '#5a2a22', flat=True)  # chewing mouth
    # red bobble hat
    hat = '#b8423a'
    c.ellipse(32, 11, 11, 7, hat, y_to=14)
    c.rect(21, 12, 43, 14, '#e8d8c8')
    c.ellipse(32, 3, 3, 3, '#e8d8c8')
    eyes(c, 17, 27, 36, big=False)
    c.line(26, 15, 29, 15, beard, flat=True)
    c.line(35, 15, 38, 15, beard, flat=True)
    return c


def barry():
    """Barry the Beekeeper: full white bee suit, veiled hat, a smoker puffing."""
    c = Canvas()
    shadow(c)
    suit = '#f0eee4'
    adult(c, coat=suit, trousers=suit, shoes='#5a5a5a', hands=False)
    c.rrect(15, 46, 21, 49, '#e8c84a', r=2)  # yellow gloves
    c.rrect(43, 46, 49, 49, '#e8c84a', r=2)
    c.rect(31, 31, 32, 48, '#d0cec4')
    c.rect(20, 41, 44, 41, '#d0cec4')
    # bee smoker in the left hand, with a puff
    c.rrect(8, 38, 15, 49, '#b8bcc4', r=1)
    c.rect(9, 35, 14, 37, '#9aa0aa')
    c.rect(11, 33, 12, 34, '#9aa0aa')
    for cx, cy, r in ((10, 29, 2.2), (7, 25, 2.6), (11, 21, 2)):
        c.ellipse(cx, cy, r, r, '#d8dce4', flat=True)
    # round head under a wide hat and a dark mesh veil
    adult_head(c, skin='#f2c9a0')
    veil = '#4a4e5a'
    c.ellipse(32, 19, 12, 12, veil, y_from=11)
    for y in range(12, 31, 2):
        for x in range(21, 44, 2):
            c.put(x + (y // 2) % 2, y, '#5e6270', flat=True)
    c.rect(26, 18, 27, 19, '#f2c9a0', flat=True)  # eyes just showing through
    c.rect(36, 18, 37, 19, '#f2c9a0', flat=True)
    hat = '#f4f2ea'
    c.ellipse(32, 9, 8, 5, hat, y_to=11)
    c.rect(17, 10, 47, 12, '#e0ded4')
    # a bee
    c.rect(52, 14, 54, 15, '#e8c84a', flat=True)
    c.put(53, 14, INK, flat=True)
    c.put(53, 13, '#e6eef8', flat=True)
    return c


def lichen():
    """Dr. Lichen: botanist, lab coat, hair in a green-grey bun, a specimen jar with a fern."""
    c = Canvas()
    shadow(c)
    coat = '#f4f6f0'
    adult(c, coat=coat, trousers='#4a5a4a', shoes='#3a2e2a', skin=SKIN_BROWN)
    c.poly([(27, 30), (37, 30), (32, 40)], '#5a8a6a')  # green blouse
    c.rect(31, 40, 32, 48, '#d8dcd4')
    c.rect(36, 36, 39, 39, '#dfe4da')  # pocket with pens
    c.rect(37, 34, 37, 36, '#3a6aa8', flat=True)
    c.rect(38, 34, 38, 36, '#c84a3a', flat=True)
    # specimen jar with a fern frond
    c.rrect(8, 36, 17, 49, '#bfe0e4', r=2)
    c.rect(8, 34, 17, 36, '#8a7a5a')
    c.line(12, 47, 12, 39, LEAF_DARK, flat=True)
    for y in range(40, 47, 2):
        c.put(11, y, LEAF, flat=True)
        c.put(13, y + 1, LEAF, flat=True)
    c.put(10, 38, '#ffffff', flat=True)
    adult_head(c, skin=SKIN_BROWN)
    hair = '#7a8a72'
    c.ellipse(32, 12, 11, 6, hair, y_to=14)
    c.ellipse(32, 4, 5, 4, hair)
    c.rect(21, 11, 23, 17, hair)
    c.rect(41, 11, 43, 17, hair)
    c.line(29, 2, 36, 6, '#5a3a22', flat=True)  # pencil through the bun
    # big round glasses, slow sleepy look
    for gx in (28, 36):
        T2.ring(c, gx, 18.5, 3.2, INK, step=20)
        c.rect(gx - 1, 18, gx, 19, INK, flat=True)
    c.rect(31, 18, 33, 18, INK, flat=True)
    mouth(c, 24, 30, 33, '#6a2a2a')
    return c


def mortimer():
    """Mortimer Mole: mole-catcher, flat cap, moleskin waistcoat, muddy spade, round dark glasses."""
    c = Canvas()
    shadow(c)
    adult(c, coat='#7a6a5a', trousers='#4a3e34', shoes='#2a2018')
    c.rect(24, 31, 40, 48, '#3e3632')  # moleskin waistcoat
    c.rect(31, 31, 32, 48, '#7a6a5a')
    for y in (35, 40, 45):
        c.put(30, y, '#c8a85a', flat=True)
    # mud
    for x, y in ((22, 52), (26, 56), (37, 54), (41, 50), (18, 44)):
        c.rect(x, y, x + 1, y, SOIL, flat=True)
    # spade over the right shoulder
    c.line(52, 12, 46, 46, '#8a5a32')
    c.line(53, 12, 47, 46, '#8a5a32')
    c.rect(49, 6, 56, 13, '#9aa0aa')
    c.rect(49, 11, 56, 13, SOIL)
    c.rect(50, 4, 55, 5, '#6a4a2a')
    adult_head(c)
    # big grey moustache
    c.rect(27, 22, 37, 23, '#8a8a8a')
    c.put(26, 23, '#8a8a8a')
    c.put(38, 23, '#8a8a8a')
    # round dark glasses (he has never seen a mole)
    for gx in (28, 36):
        c.ellipse(gx + 0.5, 18.5, 2.6, 2.4, '#1e1e26', flat=True)
        c.put(gx - 1, 17, '#8a92a8', flat=True)
    c.rect(31, 18, 33, 18, INK, flat=True)
    cap = '#5a4e3e'
    c.ellipse(32, 11, 12, 5, cap, y_to=12)
    c.rect(21, 12, 44, 13, '#433a2e')
    c.rect(21, 14, 23, 18, '#8a8a8a')
    c.rect(41, 14, 43, 18, '#8a8a8a')
    return c


def spore():
    """Professor Mycelia Spore: mycologist, wild hair, mushroom brooch, a toadstool held up, spores drifting."""
    c = Canvas()
    shadow(c)
    robe = '#5a3a5a'
    adult(c, coat=robe, trousers=robe, shoes='#2a1e24')
    c.poly([(20, 44), (44, 44), (46, 59), (18, 59)], robe)
    # mycelium threads embroidered on the hem
    for x in range(20, 45, 3):
        c.line(x, 58, x + 2, 54, '#d8c8e0', flat=True)
    c.poly([(27, 30), (37, 30), (32, 36)], '#e8dcc8')
    # mushroom brooch
    c.ellipse(36, 37, 2.5, 1.6, '#c84a3a')
    c.rect(36, 38, 36, 39, '#f4ead8')
    # holding a red toadstool up in the right hand
    c.rect(46, 30, 47, 45, '#f4ead8')
    c.ellipse(46.5, 29, 5, 3.4, '#d83a3a', y_to=30)
    for x, y in ((44, 27), (48, 28), (46, 26)):
        c.put(x, y, '#ffffff', flat=True)
    # drifting spores
    for x, y in ((53, 22), (56, 17), (51, 14), (58, 25), (10, 20), (7, 27)):
        c.put(x, y, '#c8b8e0', flat=True)
    adult_head(c, skin=SKIN)
    # wild white hair standing out in tufts
    hair = '#ece8f2'
    c.ellipse(32, 11, 13, 7, hair, y_to=14)
    for x0, y0, x1, y1 in ((20, 10, 15, 5), (44, 10, 49, 5), (26, 6, 24, 1), (38, 6, 41, 1), (32, 5, 32, 0)):
        c.line(x0, y0, x1, y1, hair)
        c.line(x0 + 1, y0, x1 + 1, y1, hair)
    c.rect(19, 12, 22, 22, hair)
    c.rect(42, 12, 45, 22, hair)
    # intense wide eyes, a knowing smile
    eyes(c, 17, 27, 36)
    c.line(26, 15, 29, 14, INK, flat=True)
    c.line(35, 14, 38, 15, INK, flat=True)
    c.put(30, 23, '#6a2a3a', flat=True)
    c.rect(31, 24, 34, 24, '#6a2a3a', flat=True)
    return c


DRAW = {
    'hazel': hazel,
    'rowan': rowan,
    'allotment-committee': committee,
    'petunia': petunia,
    'ferdinand': ferdinand,
    'barry': barry,
    'lichen': lichen,
    'mortimer': mortimer,
    'spore': spore,
}

if __name__ == '__main__':
    for name, fn in DRAW.items():
        d = OUT / name
        d.mkdir(parents=True, exist_ok=True)
        fn().render().save(d / 'south.png')
        print('wrote', d / 'south.png')
