#!/usr/bin/env python3
"""
Pigeon Set third pass: the armies face each other (docs/art/sprite-list.md, "Pigeon Set").

The board draws the side at the bottom facing north and the side at the top facing
south, whichever colour that is. Pass 1 and 2 made White south and Black north only,
so this makes the other facing for every piece but the E001 Pigeon (which has both):
White north and Black south, for idle, selected, hop, capture, hit and blocked, plus
check for the Kings. Same settings as pass 2 (seed 7, v3, keep the first frame).

Progress is kept in art/pieces/pigeon_pixel/.pass3-jobs.json (not committed).
Run from the repo root: python3 game/scripts/pixellab-pigeon-pass3.py [--only piece,piece]
"""
import importlib.util
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('pass2', os.path.join(HERE, 'pixellab-pigeon-pass2.py'))
p2 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(p2)

p2.STATE_FILE = os.path.join(p2.RAW, '.pass3-jobs.json')
p2.ACTIONS['check'] = ('feathers puffed up in alarm, looks left and right nervously', 4)


def other_dir(piece: str) -> str:
    return 'south' if piece.endswith('-black') else 'north'


def plan() -> list:
    jobs = []
    for piece in sorted(os.listdir(p2.RAW)):
        meta_path = os.path.join(p2.RAW, piece, 'meta.json')
        if piece == 'pigeon' or not os.path.exists(meta_path):
            continue
        cid = json.load(open(meta_path))['pixellab_character_id']
        d = other_dir(piece)
        states = p2.BOARD_STATES + (['check'] if piece.startswith('king-') else [])
        for s in states:
            jobs.append((piece, cid, s, [d], f'{s}-{d}'))
    return jobs


def main() -> None:
    only = set(sys.argv[sys.argv.index('--only') + 1].split(',')) if '--only' in sys.argv else None
    st = p2.load_state()
    print('balance before', p2.call('GET', '/balance'), flush=True)
    jobs = [j for j in plan() if only is None or j[0] in only]
    print(len(jobs), 'animations', flush=True)

    def run(job):
        piece, cid, state, dirs, name = job
        try:
            p2.animate(piece, cid, state, dirs, st, name)
        except Exception as e:  # a rerun retries it
            print('FAILED', piece, name, e, flush=True)

    with ThreadPoolExecutor(max_workers=10) as pool:
        list(pool.map(run, jobs))
    for piece in sorted({j[0] for j in jobs}):
        p2.export(piece, jobs[[j[0] for j in jobs].index(piece)][1], st)
    print('balance after', p2.call('GET', '/balance'), flush=True)


if __name__ == '__main__':
    main()
