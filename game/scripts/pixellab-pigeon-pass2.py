#!/usr/bin/env python3
"""
Pigeon Set second pass: drives the PixelLab API (docs/art/sprite-list.md, "Pigeon Set").

Makes:
- east idle, hop and capture for the twelve pieces (west is PixelLab's free Mirror of east),
- the blocked row for every piece, in its board direction (White south, Black north),
- the Chancellor (E004) and Royal Guard (E003), white and black, with the same rows,
- the E001 Pigeon (the existing `pigeon` character) animated south and north.

Then downloads each character's zip and writes raw 64x64 frames to
art/pieces/pigeon_pixel/<piece>/<state>/<dir>/<frame>.png and updates meta.json.

The API key is never stored: in the cloud sessions the proxy adds it. Elsewhere set
PIXELLAB_API_KEY. Progress is kept in art/pieces/pigeon_pixel/.pass2-jobs.json so a
rerun picks up where it stopped (that file is not committed).

Run from the repo root: python3 game/scripts/pixellab-pigeon-pass2.py [--only piece,piece]
"""
import io
import json
import os
import sys
import threading
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor

import requests
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, 'art/pieces/pigeon_pixel')
STATE_FILE = os.path.join(RAW, '.pass2-jobs.json')
API = 'https://api.pixellab.ai/v2'
HEAD = {'Authorization': f"Bearer {os.environ.get('PIXELLAB_API_KEY', 'proxy-injects-this')}"}
SEED = 7
LOCK = threading.Lock()

ACTIONS = {
    'idle': ('standing still, gentle breathing bob, blinks once', 4),
    'selected': ('straightens up proudly, chest puffed', 4),
    'hop': ('a small hop forward with wings half open, lands on both feet', 6),
    'capture': ('flaps wings once and lunges forward with a peck', 6),
    'hit': ('startled, feathers puff out, wobbles', 4),
    'blocked': ('tries to step, stuck in place, annoyed shuffle', 4),
}
SIDE_STATES = ['idle', 'hop', 'capture']
BOARD_STATES = ['idle', 'selected', 'hop', 'capture', 'hit', 'blocked']

CHANCELLOR = ('a stout grey pigeon wearing a stone tower hat with a small horse head carving rising from the top, '
              "a long black chancellor's robe with gold trim, a quill tucked behind one wing, half-moon spectacles, "
              'a rolled scroll, pink feet, full body')
GUARD = ('a sturdy silver grey pigeon wearing a tall bearskin guard hat and a red tunic with silver buttons, '
         'a small round silver shield with a crown emblem, stern unblinking eyes, rigid at attention, pink feet, full body')


def blackened(prompt: str) -> str:
    # The character sheet's Sides rule: dark charcoal body, dark red feet.
    return (prompt.replace('stout grey', 'stout dark charcoal')
            .replace('sturdy silver grey', 'sturdy dark charcoal')
            .replace('pink feet', 'dark red feet'))


NEW_PIECES = {
    'chancellor-white': CHANCELLOR,
    'chancellor-black': blackened(CHANCELLOR),
    'royal-guard-white': GUARD,
    'royal-guard-black': blackened(GUARD),
}
PIGEON_ID = '1ec04c09-c0d1-49fd-b2a8-0618b4fb1286'  # the existing `pigeon` character (README, 8 dirs)


def board_dir(piece: str) -> str:
    return 'north' if piece.endswith('-black') else 'south'


def load_state() -> dict:
    return json.load(open(STATE_FILE)) if os.path.exists(STATE_FILE) else {}


def save_state(st: dict) -> None:
    # Other threads add keys while this one writes: snapshot first, and retry if a key lands mid-copy.
    with LOCK:
        for _ in range(20):
            try:
                text = json.dumps(dict(st), indent=1)
                break
            except RuntimeError:
                time.sleep(0.05)
        with open(STATE_FILE, 'w') as f:
            f.write(text)


def call(method: str, path: str, **kw) -> dict:
    for attempt in range(6):
        r = requests.request(method, API + path, headers=HEAD, timeout=120, **kw)
        if r.status_code in (429, 500, 502, 503, 504):
            time.sleep(5 * (attempt + 1))
            continue
        if r.status_code >= 400:
            raise RuntimeError(f'{method} {path} -> {r.status_code}: {r.text[:400]}')
        return r.json() if r.content else {}
    raise RuntimeError(f'{method} {path}: gave up')


def wait_job(job_id: str) -> dict:
    while True:
        j = call('GET', f'/background-jobs/{job_id}')
        if j['status'] in ('completed', 'failed'):
            if j['status'] == 'failed':
                raise RuntimeError(f'job {job_id} failed: {json.dumps(j)[:400]}')
            return j
        time.sleep(6)


def make_character(piece: str, prompt: str, st: dict) -> str:
    key = f'char:{piece}'
    if st.get(key, {}).get('id'):
        cid = st[key]['id']
        while call('GET', f'/characters/{cid}').get('status') != 'completed':
            time.sleep(8)
        return cid
    res = call('POST', '/create-character-v3', json={
        'description': prompt, 'name': piece, 'image_size': {'width': 64, 'height': 64},
        'view': 'low top-down', 'outline': 'single color black outline', 'detail': 'medium detail',
        'no_background': True, 'template_id': 'mannequin', 'seed': SEED,
    })
    job = res.get('background_job_id') or res.get('job_id')
    cid = res.get('character_id')
    st[key] = {'id': cid, 'prompt': prompt, 'job': job}
    save_state(st)
    if job:
        done = wait_job(job)
        cid = cid or (done.get('last_response') or {}).get('character_id')
    st[key] = {'id': cid, 'prompt': prompt, 'job': job}
    save_state(st)
    print('character', piece, cid, flush=True)
    return cid


def animate(piece: str, cid: str, state: str, dirs: list, st: dict, name: str) -> None:
    key = f'anim:{piece}:{name}'
    rec = st.get(key)
    if rec and rec.get('done'):
        return
    action, frames = ACTIONS[state]
    if not rec:
        res = call('POST', '/characters/animations', json={
            'character_id': cid, 'animation_name': name, 'action_description': action, 'mode': 'v3',
            'directions': dirs, 'frame_count': frames, 'seed': SEED, 'keep_first_frame': True,
        })
        rec = {'state': state, 'dirs': dirs, 'group': res.get('animation_group_id'),
               'jobs': res.get('background_job_ids', []), 'action': action, 'frames': frames}
        st[key] = rec
        save_state(st)
    for job in rec['jobs']:
        wait_job(job)
    if 'east' in dirs and not rec.get('mirrored'):
        call('POST', f"/characters/{cid}/animations/{rec['group']}/mirror", json={'source_direction': 'east'})
        rec['mirrored'] = True
    rec['done'] = True
    save_state(st)
    print('animated', piece, name, ','.join(dirs), flush=True)


def plan() -> list:
    """(piece, character id or None, state, directions, animation name)."""
    jobs = []
    for piece in sorted(os.listdir(RAW)):
        meta_path = os.path.join(RAW, piece, 'meta.json')
        if not os.path.exists(meta_path):
            continue
        cid = json.load(open(meta_path))['pixellab_character_id']
        for s in SIDE_STATES:
            jobs.append((piece, cid, s, ['east'], f'{s}-side'))
        jobs.append((piece, cid, 'blocked', [board_dir(piece)], 'blocked'))
    for piece in NEW_PIECES:
        for s in BOARD_STATES:
            jobs.append((piece, None, s, [board_dir(piece)], s))
        for s in SIDE_STATES:
            jobs.append((piece, None, s, ['east'], f'{s}-side'))
    for s in BOARD_STATES:
        jobs.append(('pigeon', PIGEON_ID, s, ['south', 'north'], f'piece-{s}'))
    for s in SIDE_STATES:
        jobs.append(('pigeon', PIGEON_ID, s, ['east'], f'piece-{s}-side'))
    return jobs


def crop_box(img: Image.Image, still: Image.Image) -> tuple:
    """Where the 64x64 character box sits on the bigger animation canvas: the offset where frame 0 matches the still."""
    if img.size == still.size:
        return (0, 0)
    pad = (img.width - still.width) // 2, (img.height - still.height) // 2
    best, best_off = None, pad
    sa = still.convert('RGBA').tobytes()
    for dx in range(img.width - still.width + 1):
        for dy in range(img.height - still.height + 1):
            c = img.crop((dx, dy, dx + still.width, dy + still.height)).convert('RGBA').tobytes()
            diff = sum(1 for i in range(3, len(c), 4) if (c[i] > 0) != (sa[i] > 0))
            if best is None or diff < best:
                best, best_off = diff, (dx, dy)
            if diff == 0:
                return best_off
    return best_off


def export(piece: str, cid: str, st: dict) -> None:
    """Downloads the character zip and writes the new rows as raw frames."""
    z = zipfile.ZipFile(io.BytesIO(requests.get(f'{API}/characters/{cid}/zip', headers=HEAD, timeout=300).content))
    md = json.loads(z.read('metadata.json'))
    folder = md['states'][0]['frames']
    out = os.path.join(RAW, piece)
    os.makedirs(os.path.join(out, 'rotations'), exist_ok=True)
    for d, p in folder['rotations'].items():
        with open(os.path.join(out, 'rotations', f'{d}.png'), 'wb') as f:
            f.write(z.read(p))
    meta_path = os.path.join(out, 'meta.json')
    meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {
        'set': 'pigeon_pixel', 'id': piece, 'pixellab_character_id': cid,
        'prompt': st.get(f'char:{piece}', {}).get('prompt') or NEW_PIECES.get(piece, ''), 'seed': SEED, 'size': [64, 64],
        'view': 'low top-down', 'tool': 'POST /v2/create-character-v3',
        'outline': 'single color black outline', 'detail': 'medium detail', 'states': {},
    }
    if piece == 'pigeon':
        meta['note'] = 'The E001 Pigeon piece is the existing `pigeon` character (game/src/assets/characters/pigeon). Both sides use it; White faces south, Black north.'
    meta.setdefault('directions', {})
    for key, rec in st.items():
        if not key.startswith(f'anim:{piece}:') or not rec.get('done'):
            continue
        name = key.split(':', 2)[2]
        state = rec['state']
        dirs = rec['dirs'] + (['west'] if 'east' in rec['dirs'] else [])
        anims = folder['animations'].get(name) or {}
        for d in dirs:
            files = anims.get(d)
            if not files:
                print('missing in zip:', piece, name, d)
                continue
            # West is east mirrored, so its frame 0 matches the mirrored east still, not the west rotation.
            rot = folder['rotations']['east' if d == 'west' else d]
            still = Image.open(io.BytesIO(z.read(rot))).convert('RGBA')
            if d == 'west':
                still = ImageOps.mirror(still)
            first = Image.open(io.BytesIO(z.read(files[0]))).convert('RGBA')
            dx, dy = crop_box(first, still)
            target = os.path.join(out, state, d)
            os.makedirs(target, exist_ok=True)
            for i, fp in enumerate(files):
                im = Image.open(io.BytesIO(z.read(fp))).convert('RGBA')
                im.crop((dx, dy, dx + 64, dy + 64)).save(os.path.join(target, f'{i:03d}.png'), optimize=True)
            entry = {
                'dir': d, 'frames': len(files), 'action': rec['action'], 'seed': SEED, 'frame_count': rec['frames'],
                'mode': 'v3', 'tool': 'POST /v2/characters/animations', 'keep_first_frame': True,
                'pixellab_jobs': rec['jobs'], 'animation_group_id': rec['group'], 'canvas': first.width, 'offset': [dx, dy],
            }
            if d == 'west':
                entry.update({'tool': 'POST /v2/characters/{id}/animations/{group}/mirror', 'mirrored_from': 'east', 'pixellab_jobs': []})
            if d == board_dir(piece):
                meta['states'][state] = entry
            meta['directions'].setdefault(d, {})[state] = entry
    with open(meta_path, 'w') as f:
        json.dump(meta, f, indent=1)
        f.write('\n')
    print('exported', piece, flush=True)


def main() -> None:
    only = None
    if '--only' in sys.argv:
        only = set(sys.argv[sys.argv.index('--only') + 1].split(','))
    st = load_state()
    print('balance before', call('GET', '/balance').get('credits'), flush=True)
    jobs = [j for j in plan() if only is None or j[0] in only]
    chars = {}
    char_lock = threading.Lock()

    def character(piece):
        # One creation per new piece, shared by its animation jobs.
        with char_lock:
            ev = chars.get(piece)
            if ev is None:
                ev = chars[piece] = {'event': threading.Event(), 'owner': True}
                owner = True
            else:
                owner = False
        if owner:
            try:
                ev['id'] = make_character(piece, NEW_PIECES[piece], st)
            finally:
                ev['event'].set()
        ev['event'].wait()
        return ev.get('id')

    def run(job):
        piece, cid, state, dirs, name = job
        try:
            cid = cid or character(piece)
            animate(piece, cid, state, dirs, st, name)
        except Exception as e:  # one failed job leaves the rest running; a rerun retries it
            print('FAILED', piece, name, e, flush=True)

    with ThreadPoolExecutor(max_workers=10) as pool:
        list(pool.map(run, jobs))
    pieces = sorted({j[0] for j in jobs})
    for piece in pieces:
        cid = PIGEON_ID if piece == 'pigeon' else (st.get(f'char:{piece}', {}).get('id') or json.load(open(os.path.join(RAW, piece, 'meta.json')))['pixellab_character_id'])
        export(piece, cid, st)
    print('balance after', call('GET', '/balance').get('credits'), flush=True)


if __name__ == '__main__':
    main()
