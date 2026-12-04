# 7. Milestone plan

Sizes are for the cloud team working with the owner's reviews, not calendar promises.

| Size | Rough effort |
|---|---|
| S | Up to 1 week |
| M | 1 to 2 weeks |
| L | 2 to 4 weeks |
| XL | 4 to 8 weeks |

## 7.1 Before the switch (in PG2, now to the new year)

These help the port and do not change the web game's behaviour. Do them while the web game is still live.

| # | Task | Size | Owner |
|---|---|---|---|
| P1 | `export-vectors.ts` and the `recordVector` test helper in game-core (06, 6.2) | M | builder |
| P2 | `GET /api/version` on the server (1.8) | S | builder |
| P3 | Export save button and the "Pigeon Chess is moving" notice in the web game (6.5) | S | builder, graphic-artist |
| P4 | 8-direction piece sprites for the default pigeon set: idle, hop, capture, check (05) | L (art) | owner, animator |
| P5 | Fix the stale docs found while writing these (6 notes in 7.5) | S | rules-keeper |

## 7.2 The Godot build

| # | Milestone | Size | Depends on | Done when |
|---|---|---|---|---|
| M0 | **Repo and CI.** New repo, folder layout (1.3), pinned Godot, GUT, gdtoolkit lint, headless CI (6.4), Theme stub with fonts, empty autoloads | S | | CI is green on an empty project |
| M1 | **Core chess.** Types, `prng.gd`, board, move generation, validation, apply, end checks, position key, notation, clocks | M | M0, P1 | `prng`, `position_key`, `perft` and the 200 plain-game vectors pass |
| M2 | **3D board, first playable.** Board3D, camera rig, picking, tap and drag, highlights, placeholder billboards from the SVG icons, promotion picker, local two-player and the Egg and Chick bots | L | M1 | You can play a full game of chess on desktop and phone. Reduce Motion works. |
| M3 | **Hook pipeline and cards A and B.** Registry, hook runners with `asActor`, events with sides, move rules, blocked turns, takeover; then 40 cards | XL | M1 | Vectors for all A and B cards pass |
| M4 | **Cards E and C.** Fairy pieces and army swaps, then abilities and the ability bar | L | M3 | Vectors for all E and C cards pass |
| M5 | **Cards D and hidden information.** Fog, hidden pieces, disguises, `redact.gd`, fog on the board | L | M3 | Vectors for all D cards and `redact` vectors pass |
| M6 | **Pieces come alive.** PixelLab fetch script, SpriteFrames builder, 8-direction facing, animation states, overlays and badges, effects for the big events | M | M2, P4 | The pigeon set animates at any camera angle. Fallbacks logged. Contrast check passes. |
| M7 | **Game shell.** Router, Park menu, list menu, settings, profile, saves (`user://`), music manager and sfx, choose opponent, draft screen, match panels, result card, saved bot games, tutorial, Pigeon and Magnus bots | L | M2, M3 | A guest can play a full drafted bot game from the Park and back. Phone and desktop screenshots reviewed. |
| M8 | **Online.** Socket.IO client, auth, account screens, lobby, ranked and casual, online draft, clocks, chat, reports, friends and DMs, 2v1 | L | M5, M7, P2 | Integration job green. A web player and a Godot player can play each other. |
| M9 | **Progression.** Scrapbook, set builder, avatar editor, Mastery, Trinkets, flair, titles, Mythics, achievements and tracker, Modifier Vault, replays and share links, puzzles | L | M7 | `mastery`, `replay` vectors pass. Sync with the server works both ways. |
| M10 | **Story Tower 1.** Run, map, events, Roost, Perch, relics, loadout, Wren and the Pretend Rules, crayon map, dialogue, vs intro, server sync | L | M9 | Tower 1 `story_run` and `boss` vectors pass, and the server accepts a Godot-played run |
| M11 | **Story Towers 2 to 5.** Each tower's data, NPCs, map scene, boss (Archivist, Groundskeeper, Diplomat, Flock), Full Flock, credits | XL | M10 | All `story_run` and `boss` vectors pass. Every tower playable start to end. |
| M12 | **Launch.** Save import (file and same-origin web), web export at `pigeonchess.app`, desktop builds, performance pass on cheap phones, full contrast audit, playtests, credits | M | M8 to M11, P3 | The owner signs off. The web game points to the Godot build. |

Total for M0 to M12: roughly 6 to 9 months of team time if done one after another. Many run side by side (7.3), so the calendar can be shorter.

## 7.3 What can run in parallel

```
M0 ─ M1 ─┬─ M2 ─────┬─ M6 ──────────────┐
         │          └─ M7 ─┬─ M8 ───────┤
         └─ M3 ─┬─ M4      ├─ M9 ─ M10 ─ M11 ─ M12
                └─ M5 ─────┘
```

- Rules (M3 to M5) and the board and shell (M2, M6, M7) are separate tracks. Two builders can split the cards by category, as the CLAUDE.md team rules already require (one card per builder, check open PRs first).
- Art (P4, then all other sprites) runs the whole time on the owner's track.
- The animator owns M6 and the motion parts of M7. The graphic artist owns the Park, the Theme, and the contrast audit.

## 7.4 Later (after launch)

| Item | Size | Notes |
|---|---|---|
| Admin and moderation screens in Godot | M | Until then, admins use the web admin page against the same server |
| Android and iOS store builds | L | Needs the owner's developer accounts and signing keys |
| Full 3D piece models | XL (art) | The `PieceView` interface (3.10) makes it a swap |
| Server validates with headless Godot | L | Would drop game-core from the server (1.2). Only once vectors have been stable for a while. |
| Extra modes (#255) | ? | On hold |
| Redemption Tree, Story replay grouping | M | Not built on the web either |

## 7.5 Doc fixes found while writing this

These docs in PG2 are out of date. They do not change the plan, but fix them so the Godot team is not misled:

1. `docs/story/tower-1.md` says "Nothing here is built yet". Tower 1 is built.
2. `docs/story/README.md` section 13 says Tower 5 is designed, not built. It is built, and section 11 says only Tower 1 runs can be checked; `verifyStoryRun` checks all five.
3. `docs/progression.md` section 10 says `POST /api/story/runs` is Tower 1 only. The server accepts Towers 1 to 5.
4. `packages/game-core/src/modifiers/data.ts` header says 40 modifiers, and section comments say some cards are not built. All 100 are built.
5. `docs/project-map.md` describes an early prototype (5 modifiers, client-authoritative). It is far out of date.
6. `game/src/music.ts` comments say tracks live in `sounds/music/<id>.mp3`; the code loads `sounds/<file>`.

## 7.6 Risks

| Risk | What we do |
|---|---|
| GDScript and TS rules drift | Vectors on every push, nightly sync check, paired PRs after the switch |
| 32-bit maths differences in the PRNG | Port with masks (2.7), test against 1000 outputs per seed first |
| Order differs (hook order, piece order, sort stability) | Keep `activeModifiers` an ordered Array. Keep `pieces` and `tiles` in TS insertion order (1.4). Match TS sort behaviour. Vectors check piece order. |
| Bot search too slow in GDScript | Time budget like the web, `WorkerThreadPool`, sliced search on the single-thread web export; profile M2 early |
| 3D board hard to read on phones | Flat view toggle, perspective with narrow FOV, big badges, playtests at phone size each milestone |
| Godot web export size and load time | Compatibility renderer, lazy-load screens and piece sets, check the build size in CI |
| Story runs rejected by the server | `story_run` vectors, and an integration test that syncs a Godot-played run to a local server |
| Licences (PixelLab trial, Sonniss, Suno) | Confirm each before launch (05) |
