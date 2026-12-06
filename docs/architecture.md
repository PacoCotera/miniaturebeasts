# Architecture

How the code under `src/` is divided, who may import whom, and what one key press does. Every claim names the file that shows it; `tools/check-imports.mjs` and `tools/check-structure.mjs` fail the gate when the layer table below is broken.

## The layers

Each folder of `src/` is one layer. The files directly in `src/` (`main.mjs` and the `main-*.mjs` it is split into) are the composition root, the layer `main`.

| Layer | Owns | May import |
| --- | --- | --- |
| `data` | Constants, codes, limits and word tables: plain numbers and strings, no behaviour (`data/codes.mjs`, `data/save-limits.mjs`, `data/effects.mjs`) | nothing |
| `state` | The one game record and the setters that change it (`state/game.mjs`); the save's load and write (`state/restore.mjs`) | `data` |
| `rules` | What a press does: whole-number functions that read and write the record through `state/` (`rules/press.mjs`); the seeded dice (`rules/dice.mjs`) | `data`, `state` |
| `store` | Reads of the baked files into the shapes the rules read: places, realm, art packs (`store/set.mjs`, `store/pack.mjs`); the save record and its bytes (`store/save/`) | `data`, `state` |
| `convert` | The one-way converter of an old save file into the save record; browser only, never ported (`convert/convert.mjs`) | `data`, `state`, `store` |
| `lvgl` | The binding of JS calls to LVGL's C calls in WebAssembly (`lvgl/lv.mjs`) | nothing |
| `render` | The world view: one indexed picture written from the baked place by our own blitter (`render/world.mjs`) | `data`, `state`, `lvgl` |
| `ui` | The screens laid out on LVGL: bars, boxes, menus (`ui/screen.mjs`) | `data`, `state`, `render`, `lvgl` |
| `input` | Key codes to actions, and the key timings (`input/keys.mjs`, `input/pan.mjs`) | `data` |
| `sound` | The event-to-sound queue (`sound/sound.mjs`) | `data` |
| `platform` | Everything the browser gives the game: canvas, keys, clock, fetch, storage, audio (`platform/browser.mjs`); the only code that touches the page | `lvgl` (the adapter of the old Station files reads `data` as well) |
| `land` | The land maker, the port of the reference's baker; run by `tools/` only, no layer imports it, `main` included (`docs/land-maker-port.md`) | `data`, and `rules/dice.mjs` |
| `main` | Boot, the frame loop, the save; the one place that sees every layer | every layer but `land` |

The table is `MAY` in `tools/check-imports.mjs`. A layer never imports one that is not on its row, so `rules` cannot reach `render` or `platform`, and `state` cannot reach `rules`. The rule that matters most for the port to C: `data`, `state`, `rules` and `store` run in node with no page and no LVGL. The page, clock, storage and timers belong to `platform/` alone; `tools/check-browser.mjs` counts every read of them outside it (the few left are in `main*.mjs`) and fails when the count rises.

## What `main` does

`main.mjs` holds the page's clock, the one record of the game and what is open, and hands each job to a sibling named for it: `main-keys.mjs` (a press by screen), `main-screen.mjs` (which screen is up), `main-fx.mjs` (effects and sounds), `main-load.mjs` and `main-land.mjs` (files), `main-boot.mjs` (the screens outside the game), `main-page.mjs` and `main-dock.mjs` (the Station's side), `main-faces.mjs` (the Probe screen and her page). What a press means is decided in `rules/`; `main` calls it and carries the result to the view.

## The data flow of one press

1. `platform/browser.mjs` turns a browser key or a pad button into a small key code.
2. `input/keys.mjs` turns the code into an action (`ACT_*` of `data/codes.mjs`).
3. `main.mjs` takes the action; `main-keys.mjs` hands it to whichever screen is open.
4. `rules/press.mjs` `press_action` sends it to the one rule that answers it, which reads and writes the game record only through the setters of `state/`, draws its chance from `rules/dice.mjs`, and records what happened as events (`state/game.mjs` `game_emit`) and one message. A rule calls no sound, no effect and no drawing.
5. `main-fx.mjs` passes the press's events through the table in `data/effects.mjs`: what is seen goes to `render/fx.mjs`, what is heard to `sound/sound.mjs`, which only fills a queue that `platform/audio.mjs` plays.
6. `main.mjs` writes the game into the save record (`state/restore.mjs` `restore_write`) and stores its bytes (`store/save/codec.mjs` through `platform_store_set`) under one key.
7. The frame loop draws: `render/world.mjs` writes the world picture and `ui/screen.mjs` shows it and the bars through `lvgl/lv.mjs`.

The replay checks of `parity/` play the same path without the page: `rules/press.mjs` is the one entry, so a replay and the page press the same function.

## Where the save and the packs sit

- **The save.** The record is `store/save/record.mjs` (plain fields and fixed typed arrays, so it is a C struct in waiting); `store/save/codec.mjs` reads and writes its bytes and `store/save/migrate.mjs` moves an older version of the rewrite's own save up. The browser holds it under the key `STORE_KEY` of `main.mjs`. `state/restore.mjs` is the only writer of the game record at load. The converter in `convert/` turns the reference's save file into this record when the player opens one (`docs/differences.md` lists what it does not carry).
- **The art packs.** The 15 packs of `baked/pack/*.pack` are made from the pictures in `assets/` by `tools/art-pack.mjs`; `tools/art-pack.mjs --check` fails when a pack is not what its sources make, byte for byte (`docs/assets.md`). `main-load.mjs` fetches them and the `store/*art.mjs` readers cut them into the pictures the layers draw.
- **The land.** `baked/land/<version>/seeds/<seed>/` holds a seed's realm and its places (`places/<cell>.bin`, `docs/place-format-3.md`); the version in force is `SET_LAND_VERSION` of `data/sets.mjs`. The page fetches a place when a walk comes near it (`main-land.mjs` asks `store/land.mjs` which are wanted); `store/set.mjs` makes them into what the rules read. The land itself is made by `land/` and baked by `tools/`; the game only reads the result.
- **Words.** Every sentence the player reads is a table in `data/` (the `*words.mjs` files), never a literal in a rule.

## How the layers are kept honest

`tools/check-all.sh` runs the layer table (`check-imports`), import cycles and fan-in (`check-structure`), page reads (`check-browser`), sizes and complexity (`check-sizes`, `check-maint`), the RAM budget, rules without tests and line coverage. What each measures and its floor are in `docs/maintainability.md`; the names rule is `docs/names.md`.
