#!/usr/bin/env python3
"""
Story start screen: the pictures for Towers 3, 4 and 5 (TowerCard.tsx).

Towers 1 and 2 use the park's bell tower and clocktower. These three were made to sit
beside them: PixelLab pixflux, 64x160 (the clocktower's frame), transparent background,
side view, black outline, detailed shading. The picks were the seeds below, kept as
generated (no repaint), saved as lossless WebP in game/src/assets/story/.

Run: python3 game/scripts/pixellab-story-towers.py
The PixelLab key comes from PIXELLAB_API_KEY, as in the other PixelLab scripts.
"""
import base64
import io
import json
import os
import urllib.request

from PIL import Image

API = 'https://api.pixellab.ai/v1'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'assets', 'story')

TOWERS = [
    ('tower3-palmhouse', 42,
     'a tall narrow victorian glass greenhouse tower, white iron frame holding many pale green glass panes, '
     'a round glass dome on top, green ivy climbing it, big red and orange mushrooms growing at its stone base, '
     'front view, whole tower visible, pixel art game landmark sprite'),
    ('tower4-mirror', 72,
     'a tall narrow ornate palace tower whose walls are tall rectangular mirror panels in gold frames, the mirrors '
     'are silver-blue with bright white diagonal shine streaks, cream stone trim between them, pointed gold roof '
     'with a small red pennant flag, arched door at the base, front view, whole tower visible, pixel art game landmark sprite'),
    ('tower5-sanctum', 82,
     'a tall narrow gothic cathedral bell tower, warm grey stone, a round stained glass rose window, pointed dark '
     'slate spire with a golden pigeon weathervane, three small grey pigeons perched on its stone ledges, arched '
     'wooden door, front view, whole tower visible, pixel art game landmark sprite'),
]


def generate(description: str, seed: int) -> Image.Image:
    body = {
        'description': description, 'image_size': {'width': 64, 'height': 160}, 'no_background': True,
        'view': 'side', 'direction': 'south', 'outline': 'single color black outline',
        'shading': 'detailed shading', 'detail': 'highly detailed', 'seed': seed,
    }
    req = urllib.request.Request(f'{API}/generate-image-pixflux', data=json.dumps(body).encode(), headers={
        'Authorization': f"Bearer {os.environ.get('PIXELLAB_API_KEY', 'proxy-injects-this')}", 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as res:
        data = json.load(res)['image']['base64']
    return Image.open(io.BytesIO(base64.b64decode(data.split(',', 1)[-1]))).convert('RGBA')


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    for name, seed, description in TOWERS:
        generate(description, seed).save(os.path.join(OUT, f'{name}.webp'), 'WEBP', lossless=True)
        print('saved', name)


if __name__ == '__main__':
    main()
